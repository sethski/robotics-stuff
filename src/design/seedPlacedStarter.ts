import { createStarterDesign } from './createDesign';
import { placeOnGrid, placeOnSnap } from './placement';
import { autoAssignPins } from './pins';
import type { RobotDesign } from './types';

/** Places the starter BOM into a known-good layout and auto-assigns pins. */
export function seedPlacedStarter(): RobotDesign {
  let d = createStarterDesign();
  const byId = (partId: string, index = 0) =>
    d.parts.filter((p) => p.partId === partId)[index].instanceId;
  const chassisId = byId('chassis-2wd');
  // chassis stays null placement at origin
  d = placeOnSnap(d, byId('wheel-65', 0), chassisId, 'wheel-rl', 'shaft');
  d = placeOnSnap(d, byId('wheel-65', 1), chassisId, 'wheel-rr', 'shaft');
  // Motors sit directly inboard of their respective axles. Sensors look
  // down local -Y, so one quarter turn aims them along the nose (+X).
  d = placeOnGrid(d, byId('dc-motor', 0), chassisId, 'deck', 13, 29, 0);
  d = placeOnGrid(d, byId('dc-motor', 1), chassisId, 'deck', 13, 0, 2);
  d = placeOnGrid(d, byId('uno-r3'), chassisId, 'deck', 16, 8, 2);
  d = placeOnGrid(d, byId('ir-line-pair'), chassisId, 'deck', 56, 10, 1);
  d = placeOnGrid(d, byId('hc-sr04'), chassisId, 'deck', 48, 9, 1);
  d = placeOnGrid(d, byId('battery-pack'), chassisId, 'deck', 0, 7, 1);
  for (const p of d.parts) d = autoAssignPins(d, p.instanceId);
  return { ...d, selectedInstanceId: null };
}

/** The original demo placed its sensors sideways. Upgrade only its unchanged
 * mount and pin pattern, preserving instance IDs and the user's selection. */
export function upgradeDemo(design: RobotDesign): RobotDesign {
  const original = [null, '0,0', '27,0', '37,0', 'wheel-rl', 'wheel-rr', '27,8', '0,21', '27,13'];
  if (design.parts.length !== original.length) return design;
  const matches = design.parts.every(({ placement: p }, i) => {
    if (p?.kind === 'grid') return !p.rotationSteps && original[i] === [p.col, p.row].join(',');
    return original[i] === (p?.hostSnapId ?? null);
  });
  if (!matches) return design;
  const starter = seedPlacedStarter();
  if (!design.parts.every(({ partId, pinMap, params }, i) => {
    const expected = starter.parts[i];
    return expected.partId === partId && !Object.keys(params).length
      && Object.keys(pinMap).length === Object.keys(expected.pinMap).length
      && Object.entries(pinMap).every(([pin, name]) => expected.pinMap[pin] === name);
  })) return design;

  const parts = design.parts.map((part, i) => {
    const placement = starter.parts[i].placement;
    return placement ? { ...part, placement: { ...placement, hostInstanceId: design.parts[0].instanceId } } : part;
  });
  return { ...design, parts };
}
