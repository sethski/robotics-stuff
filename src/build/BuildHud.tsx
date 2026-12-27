import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Blocks,
  Box,
  Cable,
  ChevronDown,
  CircleAlert,
  Focus,
  Grid2X2,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  Mouse,
  Move,
  Plus,
  Redo2,
  Undo2,
  X,
} from 'lucide-react';
import { useDesign } from '../state/DesignContext';
import { readiness } from '../engine/simulationHardware';
import { isSceneVisible } from '../design/balance';
import { PartPalette } from './PartPalette';
import { Assembly } from './Assembly';
import { Compass } from '../scene/Compass';
import { Viewport } from '../scene/Viewport';
import type { CameraView } from '../scene/camera';
import { partName } from './catalog';
import './build.css';

function Tool({
  label,
  children,
  click,
  disabled,
  active,
}: {
  label: string;
  children: ReactNode;
  click: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={click}
    >
      {children}
    </button>
  );
}

function Stage({ expand, wide }: { expand: () => void; wide: boolean }) {
  const { design, loadStarter, undo, redo, canUndo, canRedo, autoPlace, removeSelected, select } =
    useDesign();
  const [view, setView] = useState<CameraView>('perspective');
  const compass = useRef<HTMLCanvasElement>(null);
  const [signals, setSignals] = useState(true);
  const [grid, setGrid] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [reset, setReset] = useState(0);
  const current = design.parts.find((p) => p.instanceId === design.selectedInstanceId);
  const unplaced = current && !isSceneVisible(current);
  function fit(next: CameraView) {
    setView(next);
    setZoom(1);
    setReset((n) => n + 1);
  }
  return (
    <div className="stage">
      <Viewport view={view} resetKey={reset} grid={grid} zoom={zoom} signals={signals}>
        <Compass target={compass} />
      </Viewport>
      <canvas
        className="compass"
        width={176}
        height={176}
        ref={compass}
        aria-label="Robot orientation axes"
      />
      <div className="stage-upper">
        <div className="tools">
          <Tool label="Undo" disabled={!canUndo} click={undo}>
            <Undo2 />
          </Tool>
          <Tool label="Redo" disabled={!canRedo} click={redo}>
            <Redo2 />
          </Tool>
        </div>
        <div className="tools">
          <label className="view-option">
            <Box size={16} />
            <select
              aria-label="Camera view"
              value={view}
              onChange={(e) => fit(e.target.value as CameraView)}
            >
              <option value="perspective">Perspective</option>
              <option value="front">Front</option>
              <option value="top">Top</option>
              <option value="side">Side</option>
            </select>
            <ChevronDown size={14} />
          </label>
          <i />
          <Tool label="Show grid" active={grid} click={() => setGrid(!grid)}>
            <Grid2X2 />
          </Tool>
          <Tool label={wide ? 'Exit focus mode' : 'Focus mode'} active={wide} click={expand}>
            {wide ? <Minimize2 /> : <Maximize2 />}
          </Tool>
        </div>
      </div>
      {!design.parts.some(isSceneVisible) && (
        <div className="starter">
          <h2>Start with a chassis</h2>
          <p>Choose one from the parts library or explore a complete line follower.</p>
          <button className="action" onClick={loadStarter}>
            Load starter robot
          </button>
        </div>
      )}
      {unplaced && (
        <div className="tools place-part">
          <strong>Place {partName(current, design)}</strong>
          <button onClick={autoPlace}>Auto-place</button>
          <Tool label="Cancel placement" click={removeSelected}>
            <X />
          </Tool>
        </div>
      )}
      {current && !unplaced && wide && (
        <div className="tools place-part">
          <button onClick={expand}>Inspect {partName(current, design)}</button>
          <Tool label="Deselect" click={() => select(null)}>
            <X />
          </Tool>
        </div>
      )}
      <div className="stage-lower">
        <button
          className="signal-toggle"
          onClick={() => setSignals(!signals)}
          aria-pressed={signals}
          aria-label="Show virtual signal paths"
          title="Virtual signals only. Purple rings mark simulated motor drivers. Power and ground are hidden."
        >
          <Cable size={16} />
          <span>Signals</span>
          <i />
        </button>
        <div className="tools">
          <Tool
            label="Zoom out"
            disabled={zoom <= 0.55}
            click={() => setZoom(Math.max(0.55, zoom / 1.2))}
          >
            <Minus />
          </Tool>
          <Tool
            label="Zoom in"
            disabled={zoom >= 2.75}
            click={() => setZoom(Math.min(2.75, zoom * 1.2))}
          >
            <Plus />
          </Tool>
          <i />
          <Tool label="Reset camera" click={() => fit('perspective')}>
            <Focus />
          </Tool>
        </div>
      </div>
    </div>
  );
}

export function BuildHud() {
  const { design, select, undo, redo, nudge, removeSelected, setMode } = useDesign();
  const [wide, setWide] = useState(false);
  const [panel, setPanel] = useState<'parts' | 'assembly' | null>(null);
  const selected = design.parts.find((p) => p.instanceId === design.selectedInstanceId);
  const issues = readiness(design);
  const [showIssues, setShowIssues] = useState(false);
  const close = () => setPanel(null);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        document.querySelector('dialog[open]') ||
        (e.target as HTMLElement).closest('input,textarea,select,[contenteditable]')
      )
        return;
      if (e.key === 'Escape') {
        setPanel(null);
        setWide(false);
        setShowIssues(false);
        select(null);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
      if (!selected) return;
      if (e.key === 'Delete') removeSelected();
      if (selected.placement?.kind !== 'grid') return;
      const moves: Record<string, [number, number]> = {
        ArrowUp: [0, 1],
        ArrowDown: [0, -1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
      };
      if (moves[e.key]) {
        e.preventDefault();
        nudge(...moves[e.key]);
      }
    }
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [selected, select, undo, redo, removeSelected, nudge]);

  return (
    <div className={'builder' + (wide ? ' wide' : '')} data-panel={panel}>
      <div className="workbench">
        {panel && <button className="panel-backdrop" aria-label="Close panel" onClick={close} />}
        <PartPalette close={close} />
        <Stage wide={wide} expand={() => setWide(!wide)} />
        <Assembly close={close} />
      </div>
      {!wide && (
        <div className="mobile-bar">
          <button onClick={() => setPanel('parts')}>
            <Blocks size={17} />
            Parts
          </button>
          <button onClick={() => setPanel('assembly')}>
            <Layers size={17} />
            {selected ? 'Inspect' : 'Assembly'}
          </button>
        </div>
      )}
      <div className="build-status">
        {!issues.length ? (
          <span className="status-good">Robot ready</span>
        ) : (
          <button onClick={() => setShowIssues(!showIssues)} aria-expanded={showIssues}>
            <CircleAlert />
            {issues.length} build {issues.length === 1 ? 'issue' : 'issues'}
          </button>
        )}
        <span className="mouse-hints">
          <Mouse />
          Drag to orbit <b>·</b> Scroll to zoom <b>·</b> <Move />
          Right-drag to pan
        </span>
        <span>{design.parts.filter(isSceneVisible).length} mounted</span>
        {issues.length > 0 && showIssues && (
          <div className="issue-popover">
            <h3>Before you run</h3>
            {issues.map((message, index) => (
              <p key={index}>{message}</p>
            ))}
            <button
              className="action"
              onClick={() => {
                setMode('race');
                setShowIssues(false);
              }}
            >
              View race checks
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
