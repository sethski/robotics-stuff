import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Braces,
  ChevronLeft,
  ExternalLink,
  Layers,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import { isSceneVisible } from '../design/balance';
import { listSnapTargets } from '../design/placement';
import type { PlacedPart } from '../design/types';
import { getPart } from '../parts/registry';
import { useDesign } from '../state/DesignContext';
import { BalanceMeter } from './BalanceMeter';
import { partGuide, partName } from './catalog';
import { PartArt } from './PartArt';
import { WiringPanel } from './WiringPanel';

function Inspector({ part, close }: { part: PlacedPart; close: () => void }) {
  const {
    design,
    select,
    enterCodeFromBoard,
    removeSelected,
    placeSnap,
    nudge,
    rotateSelected,
    autoPlace,
  } = useDesign();
  const def = getPart(part.partId);
  const p = part.placement;
  const guide = partGuide[part.partId];
  const snaps = isSceneVisible(part) ? [] : listSnapTargets(design, part.instanceId);
  return (
    <>
      <div className="panel-head">
        <button className="back-btn" onClick={() => select(null)}>
          <ChevronLeft size={19} />
          Assembly
        </button>
        <button className="icon close-panel" aria-label="Close inspector" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <div className="inspector">
        <div className="detail-art">
          <PartArt partId={part.partId} />
        </div>
        <h3>{partName(part, design)}</h3>
        <p>
          {def.label} · {Math.round(def.massKg * 1000)} g
        </p>
        {!isSceneVisible(part) && (
          <div className="mount">
            <p>
              {snaps.length
                ? 'Choose a free wheel mount.'
                : 'Select a free area on the chassis or use Auto-place.'}
            </p>
            {snaps.map((t) => (
              <button
                className="action"
                key={t.hostSnapId}
                onClick={() => placeSnap(part.instanceId, t.hostInstanceId, t.hostSnapId, t.partSnapId)}
              >
                {t.hostSnapId.includes('-f') ? 'Front' : 'Rear'}{' '}
                {t.hostSnapId.endsWith('l') ? 'left' : 'right'}
              </button>
            ))}
            <button className="primary" onClick={autoPlace}>
              Auto-place
            </button>
          </div>
        )}
        {p?.kind === 'grid' && (
          <>
            <h4 className="eyebrow">
              Position{' '}
              <code>
                {p.col}, {p.row} · {p.rotationSteps * 90}°
              </code>
            </h4>
            <div className="nudge">
              <button className="action" aria-label="Nudge left" onClick={() => nudge(-1, 0)}>
                <ArrowLeft />
              </button>
              <button className="action" aria-label="Nudge up" onClick={() => nudge(0, 1)}>
                <ArrowUp />
              </button>
              <button className="action" aria-label="Nudge down" onClick={() => nudge(0, -1)}>
                <ArrowDown />
              </button>
              <button className="action" aria-label="Nudge right" onClick={() => nudge(1, 0)}>
                <ArrowRight />
              </button>
              <button
                className="action"
                aria-label="Rotate 90 degrees"
                onClick={() => rotateSelected(1)}
              >
                <RotateCw />
              </button>
            </div>
          </>
        )}
        {def.codeable && (
          <button className="primary" onClick={() => enterCodeFromBoard(part.instanceId)}>
            <Braces size={16} />
            Edit sketch
          </button>
        )}
        {isSceneVisible(part) && <WiringPanel part={part} />}
        <div className="part-guide">
          <p>{guide.text}</p>
          {guide.link && (
            <a href={guide.link} target="_blank" rel="noreferrer">
              {guide.label}<ExternalLink size={13} />
            </a>
          )}
        </div>
        <button className="remove action" onClick={removeSelected}>
          <Trash2 size={14} />
          Remove part
        </button>
      </div>
    </>
  );
}

export function Assembly({ close }: { close: () => void }) {
  const { design, select } = useDesign();
  const selected = design.parts.find((p) => p.instanceId === design.selectedInstanceId);
  const mounted = design.parts.filter(isSceneVisible);
  const loose = design.parts.filter((p) => !isSceneVisible(p));
  function row(p: PlacedPart) {
    return (
      <button key={p.instanceId} onClick={() => select(p.instanceId)} className="assembly-row">
        <span className="mini">
          <PartArt partId={p.partId} />
        </span>
        <span>{partName(p, design)}</span>
        <code>{Math.round(getPart(p.partId).massKg * 1000)} g</code>
      </button>
    );
  }
  return (
    <aside className="assembly" aria-label="Robot assembly">
      {selected ? (
        <Inspector part={selected} close={close} />
      ) : (
        <>
          <div className="panel-head">
            <Layers size={18} />
            <h2>Assembly</h2>
            <code>{mounted.length}</code>
            <button className="icon close-panel" aria-label="Close assembly" onClick={close}>
              <X size={18} />
            </button>
          </div>
          <div className="assembly-list">
            {loose.length > 0 && (
              <section>
                <h3 className="eyebrow">Unplaced · {loose.length}</h3>
                {loose.map(row)}
              </section>
            )}
            {mounted.length > 0 && (
              <>
                {loose.length > 0 && <h3 className="eyebrow">Mounted</h3>}
                {mounted.filter((p) => !p.placement).map(row)}
                <div className="tree">{mounted.filter((p) => p.placement).map(row)}</div>
              </>
            )}
            {!mounted.length && <p className="panel-hint">Add a chassis to start building.</p>}
          </div>
          <BalanceMeter />
        </>
      )}
    </aside>
  );
}
