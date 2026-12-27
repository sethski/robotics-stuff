import { useEffect, useRef, useState } from 'react';
import {
  Activity, CircleAlert, Download, Flag, Gauge, Pause, Pencil, Play, RotateCcw,
  Route, StepForward, Terminal, Timer, Trophy,
} from 'lucide-react';
import { download } from '../shell/project';
import { Scope } from './Scope';
import { useDesign } from '../state/DesignContext';
import { CELL_CM, STEP_MS, type SensorFault } from '../engine/simulation';
import { Circuit } from './Circuit';
import { TrackEditor } from './TrackEditor';
import type { Scenario } from './useScenario';
import { makeTrack, STARTER_COURSE, STARTER_TRACK, type Track } from './track';
import type { Sample } from './trace';
import { usePlayback } from './usePlayback';
import './race.css';

type Props = { source: string; autoRun: boolean };

function Signal({ label, value, max }: { label: string; value?: number; max: number }) {
  return (
    <div className="race-signal">
      {label}
      <div className="race-bar"><i style={{ width: `${100 * (value ?? 0) / max}%` }} /></div>
      <span>{value === undefined ? '—' : Math.round(value)}</span>
    </div>
  );
}

function elapsed(ms: number) {
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return `${pad(ms / 60000)}:${pad(ms / 1000 % 60)}.${pad(ms / 10 % 100)}`;
}

function Monitor({ playback, frame, tick }: {
  playback: ReturnType<typeof usePlayback>;
  frame?: Sample;
  tick?: number;
}) {
  const { serial, trace, finished, running, failed, issue } = playback;
  const reviewing = tick !== undefined;
  const log = useRef<HTMLPreElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [serial]);
  const status = issue ? 'Not ready' : failed ? 'Failed' : finished ? 'Finished'
    : running ? 'Running' : playback.frame?.elapsedMs ? 'Paused' : 'Ready';
  const progress = Math.floor(100 * (frame?.progress ?? 0));
  return (
    <aside className="race-sidebar" aria-label="Race data">
      <section className="race-section">
        <h2>
          <Timer size={17} />{reviewing ? 'Review time' : finished || failed ? 'Race result' : 'Race timer'}
          <span role="status" className={issue || failed ? 'race-alert' : ''}>{status}</span>
        </h2>
        <div className="race-clock" data-review={reviewing}>{elapsed(frame?.elapsedMs ?? 0)}</div>
        <div className="race-progress"><Flag size={14} />Course progress <span>{progress}%</span></div>
        <div className="race-bar"><i style={{ width: `${progress}%` }} /></div>
        <div className="race-stats">
          <span>Collisions <b>{frame?.collisions ?? 0}</b></span>
          <span>Off track <b>{frame?.offTrack ?? 0}</b></span>
        </div>
      </section>
      <section className="race-section">
        <div className="race-telemetry">
          <h2><Activity size={17} />Telemetry</h2>
          <button aria-label="Export trace CSV" title={running ? 'Pause to export the run' : 'Export trace CSV'}
            disabled={running || !trace?.length}
            onClick={() => trace && download('race-trace.csv', trace.csv(), 'text/csv;charset=utf-8')}>
            <Download />Trace CSV
          </button>
        </div>
        <Scope trace={trace} frame={frame} tick={tick} />
        <Signal label="Left PWM" value={frame?.leftPWM} max={255} />
        <Signal label="Right PWM" value={frame?.rightPWM} max={255} />
        <div className="race-range">Ultrasonic <span>{frame?.distanceCm ? `${Math.round(frame.distanceCm)} cm` : '—'}</span></div>
      </section>
      <section className="race-section race-serial">
        <h2><Terminal size={17} />{reviewing ? 'Serial monitor · Latest' : 'Serial monitor'}</h2>
        <pre tabIndex={0} ref={log} aria-label="Serial output">{serial || <span>Waiting for serial output…</span>}</pre>
      </section>
    </aside>
  );
}

interface SessionProps extends Props {
  track: Track;
  hasSaved: boolean;
  pick: (custom: boolean) => void;
  edit: () => void;
  fault: SensorFault;
  setFault: (next: SensorFault) => void;
}

function Session({ source, autoRun, track, hasSaved, pick, edit, fault, setFault }: SessionProps) {
  const { design, setMode } = useDesign();
  const playback = usePlayback(design, source, track, autoRun, fault);
  const { running, issue, build, failed, finished, reason, frame, speed, setSpeed, step, restart, toggle } = playback;
  // Review never mutates the simulator. Resume continues at the latest tick.
  const [initial] = useState(frame);
  const [tick, setTick] = useState<number>();
  const latest = playback.trace?.length ?? 0;
  const reviewing = tick !== undefined;
  const view = reviewing ? (tick === 0 ? initial : playback.trace?.atTick(tick)) : frame;
  const done = failed || finished;
  const hint = fault !== 'none' ? 'Clear the sensor fault to compare runs.'
    : reason === 'Wall collision' ? 'Check the turn or move the wall.'
    : reason === 'Line lost' ? 'Check sensor placement or lower SPEED.'
    : reason === 'Time limit reached' ? 'Check both motor outputs and pin assignments.' : '';

  function seek(next: number) {
    setTick(next < latest ? next : undefined);
  }

  function live(action: () => void) {
    setTick(undefined);
    action();
  }

  const action = done ? 'Race again' : running ? 'Pause' : frame?.elapsedMs ? 'Resume' : 'Start race';
  return (
    <section className="race-lab" aria-label="Race">
      <div className="race-workspace">
        <div className="race-toolbar">
          <Route size={18} />
          <select aria-label="Track" value={track.name} disabled={running} onChange={e => pick(e.target.value !== STARTER_TRACK.name)}>
            <option>{STARTER_TRACK.name}</option>
            {hasSaved && <option>Custom track</option>}
          </select>
          <span className="race-scale">{CELL_CM} cm / cell</span>
          <select className="race-end race-fault" aria-label="Sensor fault" value={fault}
            title="Hold one infrared input at zero for the entire race" disabled={running}
            data-fault={fault !== 'none'} onChange={e => setFault(e.target.value as SensorFault)}>
            <option value="none">No faults</option>
            <option value="left">Left IR stuck</option>
            <option value="right">Right IR stuck</option>
          </select>
          <button disabled={running} aria-label="Edit track" className="edit-course" onClick={edit}><Pencil /><span>Edit track</span></button>
        </div>
        <Circuit track={track} pose={view} />
        {(issue || failed) && (
          <div className="race-notice" role="alert">
            <CircleAlert size={18} />
            <span><strong>{issue ? 'Not ready' : 'Race failed'}</strong> {issue || reason}
              {failed && hint && <small>{hint}</small>}
            </span>
            <button onClick={() => setMode(build ? 'build' : 'code')}>{build ? 'Open Build' : 'Open Code'}</button>
          </div>
        )}
        {finished && (
          <div className="race-notice race-success" role="status">
            <Trophy size={18} />Finished in {elapsed(frame?.elapsedMs ?? 0)}
          </div>
        )}
        {!running && latest > 0 && (
          <div className="race-history" data-review={reviewing}>
            <span>{elapsed(view?.elapsedMs ?? 0)} / {elapsed(frame?.elapsedMs ?? 0)}</span>
            <input type="range" aria-label="Run history" min="0" max={latest} step="1"
              aria-valuetext={`${view?.elapsedMs} milliseconds of ${frame?.elapsedMs} milliseconds`}
              value={tick ?? latest} onChange={event => seek(event.target.valueAsNumber)} />
            <button disabled={!reviewing} title="Return to latest tick" onClick={() => seek(latest)}>Latest</button>
          </div>
        )}
        <div className="race-toolbar race-controls">
          <button className="race-primary" onClick={() => live(done ? restart : toggle)} disabled={!!issue}>
            {running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}{action}
          </button>
          <button onClick={() => live(restart)} title="Restart" aria-label="Restart" disabled={!!issue}><RotateCcw /></button>
          <button onClick={() => reviewing ? seek(tick + 1) : step()} title={`Step ${STEP_MS} ms`}
            aria-label="Step" disabled={running || (done && !reviewing) || !!issue}>
            <StepForward /><span>Step</span>
          </button>
          <Gauge className="race-end" size={17} />
          <select aria-label="Playback speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
            {[1, 2, 4].map(n => <option key={n} value={n}>{n}×</option>)}
          </select>
        </div>
      </div>
      <Monitor playback={playback} frame={view} tick={tick} />
    </section>
  );
}

export function Race({ source, autoRun, scenario }: Props & { scenario: Scenario }) {
  const { design } = useDesign();
  const { selection, change } = scenario;
  const [editing, setEditing] = useState(false);
  const [start, setStart] = useState(autoRun);
  const { custom, saved, fault = 'none' } = selection;
  const course = custom && saved ? saved : STARTER_COURSE;

  function pick(custom: boolean, next = saved) {
    if (!next) return;
    change({ saved: next, custom, fault });
    setStart(false);
    setEditing(false);
  }

  if (editing) {
    return <TrackEditor course={course} save={next => pick(true, next)} cancel={() => setEditing(false)} />;
  }
  return (
    <Session key={JSON.stringify([design.parts, source, custom, fault])}
      source={source} autoRun={start} fault={fault}
      setFault={next => { setStart(false); change({ ...selection, fault: next }); }} track={custom ? makeTrack(course) : STARTER_TRACK}
      hasSaved={!!saved} pick={pick} edit={() => { setStart(false); setEditing(true); }} />
  );
}
