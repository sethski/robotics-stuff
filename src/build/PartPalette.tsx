import { useRef, useState, type PointerEvent } from 'react';
import { Blocks, Check, Plus, Search, X, MousePointer2 } from 'lucide-react';
import { getPart } from '../parts/registry';
import { useDesign } from '../state/DesignContext';
import { PartArt } from './PartArt';
import { catalog } from './catalog';

function Tile({ id, added }: { id: string; added: () => void }) {
  const { addFromPalette, design, select } = useDesign();
  const start = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const [dragging, setDragging] = useState(false);
  const ghost = useRef<HTMLDivElement>(null);
  const chassis = id === 'chassis-2wd' && design.parts.find((p) => p.partId === id);
  function add() {
    if (chassis) select(chassis.instanceId);
    else addFromPalette(id);
    added();
  }
  function drag(e: PointerEvent<HTMLButtonElement>) {
    if (!start.current || !ghost.current) return;
    if (!dragged.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 6) {
      dragged.current = true;
      addFromPalette(id);
      setDragging(true);
    }
    if (dragged.current)
      ghost.current.style.transform = 'translate(' + (e.clientX - 42) + 'px,' + (e.clientY - 30) + 'px)';
  }
  function end(e: PointerEvent<HTMLButtonElement>) {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    if (!dragged.current) return;
    if (e.type === 'pointerup')
      window.dispatchEvent(
        new CustomEvent('robo-drop', { detail: { clientX: e.clientX, clientY: e.clientY } }),
      );
    added();
  }
  return (
    <div>
      <button
        className="part-tile"
        type="button"
        title={(chassis ? 'Select ' : 'Add ') + getPart(id).label}
        aria-label={(chassis ? 'Select ' : 'Add ') + catalog[id]}
        onClick={(e) => {
          if (!dragged.current || !e.detail) add();
        }}
        onPointerDown={(e) => {
          dragged.current = false;
          if (e.button !== 0 || chassis || e.pointerType === 'touch') return;
          start.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={drag}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <span className="part-plus">{chassis ? <Check size={13} /> : <Plus size={13} />}</span>
        <span className="part-art">
          <PartArt partId={id} />
        </span>
        {catalog[id]}
      </button>
      <div className="part-ghost" aria-hidden="true" hidden={!dragging} ref={ghost}>
        {dragging && <PartArt partId={id} />}
      </div>
    </div>
  );
}

export function PartPalette({ close }: { close: () => void }) {
  const [query, setQuery] = useState('');
  const matches = Object.keys(catalog).filter((id) =>
    [id, catalog[id], getPart(id).label].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <aside className="palette" aria-label="Parts library">
      <div className="panel-head">
        <Blocks size={18} />
        <h2>Parts library</h2>
        <button className="icon close-panel" aria-label="Close parts library" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <div className="part-search">
        <Search size={16} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search parts"
          aria-label="Search parts"
        />
        {query && (
          <button aria-label="Clear search" onClick={() => setQuery('')}>
            <X size={16} />
          </button>
        )}
      </div>
      <div className="part-scroll">
        <div className="part-grid">
          {matches.map((id) => (
            <Tile key={id} id={id} added={close} />
          ))}
        </div>
        {!matches.length && <p className="panel-hint">No parts match your search.</p>}
      </div>
      <div className="palette-foot">
        <MousePointer2 size={15} />
        <span>Click or drag to add parts</span>
      </div>
    </aside>
  );
}
