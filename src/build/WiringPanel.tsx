import { Cable } from 'lucide-react';
import { useDesign } from '../state/DesignContext';
import { getPart } from '../parts/registry';
import type { BoardPinId, PlacedPart } from '../design/types';
import { validBoardPinsFor } from './wiringModel';
import { partName } from './catalog';

export function WiringPanel({ part }: { part: PlacedPart }) {
  const { design, reassignPin, autoAssign, select } = useDesign();
  const def = getPart(part.partId);
  if (def.codeable) {
    const connected = design.parts.filter((p) => p.placement && getPart(p.partId).pins.length);
    return (
      <section className="wiring">
        <h3 className="eyebrow">Connected components</h3>
        {!connected.length && <p className="panel-hint">Mount a motor or sensor to assign pins.</p>}
        {connected.map((p) => (
          <button key={p.instanceId} onClick={() => select(p.instanceId)}>
            {partName(p, design)}{' '}
            <code>
              {Object.values(p.pinMap)
                .filter((pin) => !['GND', '5V'].includes(pin))
                .join(' ')}
            </code>
          </button>
        ))}
      </section>
    );
  }
  if (!def.pins.length) return null;
  return (
    <section className="wiring">
      <h3 className="eyebrow">
        <Cable size={15} /> Wiring
      </h3>
      {def.pins.map((pin) => (
        <label key={pin.id}>
          <span>{pin.id.toUpperCase()}</span>
          <select
            aria-label={pin.id + ' pin'}
            value={part.pinMap[pin.id] ?? ''}
            onChange={(e) => reassignPin(pin.id, e.target.value as BoardPinId)}
          >
            <option value="" disabled>
              Unassigned
            </option>
            {validBoardPinsFor(pin.kind, design, part.instanceId, pin.id).map((id) => (
              <option key={id}>{id}</option>
            ))}
          </select>
        </label>
      ))}
      {def.pins.some((p) => !part.pinMap[p.id]) && (
        <button className="action" onClick={autoAssign}>
          Auto-assign pins
        </button>
      )}
    </section>
  );
}
