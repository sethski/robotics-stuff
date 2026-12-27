import { useCallback, useEffect, useState } from 'react';
import type { RobotDesign } from '../design/types';
import { STEP_MS, createSimulation, readiness, type SensorFault } from '../engine/simulation';
import { RunTrace } from './trace';
import type { Track } from './track';

function describe(error: unknown) {
  if (!(error instanceof Error)) return 'The sketch could not run.';
  return 'line' in error ? `Line ${error.line} · ${error.message}` : error.message;
}

function prepare(design: RobotDesign, source: string, track: Track, fault: SensorFault) {
  const issues = readiness(design);
  if (issues.length) return { issue: issues.join(' '), build: true };
  try {
    return { sim: createSimulation(design, source, track, fault), trace: new RunTrace() };
  } catch (error) {
    return { issue: describe(error), build: false };
  }
}

export function usePlayback(design: RobotDesign, source: string, track: Track, autoRun: boolean, fault: SensorFault = 'none') {
  const [{ sim, trace, issue, build }, setSession] = useState(() => prepare(design, source, track, fault));
  const [frame, setFrame] = useState(sim?.frame);
  const [running, setRunning] = useState(!!sim && autoRun);
  const [speed, setSpeed] = useState(1);
  const [serial, setSerial] = useState('');
  const [error, setError] = useState('');

  function restart() {
    const session = prepare(design, source, track, fault);
    setSession(session);
    setFrame(session.sim?.frame);
    setSerial('');
    setError('');
    setRunning(!!session.sim);
  }

  const advance = useCallback((ticks: number) => {
    if (!sim || sim.frame.status !== 'running') return;
    let output = '';
    try {
      for (let i = 0; i < ticks; i++) {
        const next = sim.step();
        trace.record(next);
        if (next.serial.length) output = (output + next.serial.join('')).slice(-4096);
        if (next.status !== 'running') {
          setRunning(false);
          break;
        }
      }
    } catch (error) {
      setRunning(false);
      setError(describe(error));
    }
    setFrame(sim.frame);
    if (output) setSerial(previous => (previous + output).slice(-4096));
  }, [sim, trace]);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let remaining = 0;
    let raf = requestAnimationFrame(draw);
    function draw(now: number) {
      // Follow a slow display down to 2 fps. At 4× this bounds a batch at
      // 100 fixed ticks. Suspended tabs never accumulate simulation time.
      if (!document.hidden) remaining += Math.min(500, Math.max(now - last, 0)) * speed;
      last = now;
      const ticks = Math.floor(remaining / STEP_MS);
      if (ticks) {
        remaining -= ticks * STEP_MS;
        advance(ticks);
      }
      raf = requestAnimationFrame(draw);
    }
    function resetClock() {
      last = performance.now();
    }
    document.addEventListener('visibilitychange', resetClock);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', resetClock);
    };
  }, [running, speed, advance]);

  const failed = !!error || frame?.status === 'failed';
  const finished = frame?.status === 'finished';
  return {
    frame, trace, running, serial, speed, setSpeed, restart, build, issue,
    failed, finished, reason: error || frame?.reason,
    step: () => advance(1),
    toggle: () => setRunning(!running),
  };
}
