import { describe, expect, it } from 'vitest';
import { createEmptyDesign, createStarterDesign, newInstanceId } from '../../src/design/createDesign';
import {
  autoPlacePart,
  canPlaceGrid,
  listSnapTargets,
  canPlaceSnap,
  placeOnGrid,
  placeOnSnap,
  occupiedCells,
} from '../../src/design/placement';
import type { PlacedPart, RobotDesign } from '../../src/design/types';

function designOf(parts: PlacedPart[]): RobotDesign {
  return { ...createEmptyDesign(), parts };
}

describe('placement', () => {
  it('snaps a wheel onto a free chassis shaft', () => {
    const chassisId = newInstanceId('c');
    const wheelId = newInstanceId('w');
    let d = designOf([
      { instanceId: chassisId, partId: 'chassis-2wd', params: {}, placement: null, pinMap: {} },
      { instanceId: wheelId, partId: 'wheel-65', params: {}, placement: null, pinMap: {} },
    ]);
    d = placeOnSnap(d, wheelId, chassisId, 'wheel-fl', 'shaft');
    const wheel = d.parts.find((p) => p.instanceId === wheelId)!;
    expect(wheel.placement).toEqual({
      kind: 'snap',
      hostInstanceId: chassisId,
      hostSnapId: 'wheel-fl',
      partSnapId: 'shaft',
    });
  });

  it('rejects overlapping grid footprints', () => {
    const chassisId = newInstanceId('c');
    const a = newInstanceId('a');
    const b = newInstanceId('b');
    let d = designOf([
      { instanceId: chassisId, partId: 'chassis-2wd', params: {}, placement: null, pinMap: {} },
      { instanceId: a, partId: 'hc-sr04', params: {}, placement: null, pinMap: {} },
      { instanceId: b, partId: 'hc-sr04', params: {}, placement: null, pinMap: {} },
    ]);
    d = placeOnGrid(d, a, chassisId, 'deck', 0, 0, 0);
    expect(canPlaceGrid(d, b, chassisId, 'deck', 0, 0, 0)).toBe(false);
    expect(canPlaceGrid(d, b, chassisId, 'deck', 20, 0, 0)).toBe(true);
  });

  it('tracks occupied cells for a placed sensor', () => {
    const chassisId = newInstanceId('c');
    const sensorId = newInstanceId('s');
    let d = designOf([
      { instanceId: chassisId, partId: 'chassis-2wd', params: {}, placement: null, pinMap: {} },
      { instanceId: sensorId, partId: 'hc-sr04', params: {}, placement: null, pinMap: {} },
    ]);
    d = placeOnGrid(d, sensorId, chassisId, 'deck', 2, 3, 0);
    const cells = occupiedCells(d, chassisId, 'deck');
    expect(cells.has('2,3')).toBe(true);
  });

  it('rejects wheel-to-wheel snap when host wheel is unplaced', () => {
    const chassisId = newInstanceId('c');
    const hostWheelId = newInstanceId('w1');
    const guestWheelId = newInstanceId('w2');
    const d = designOf([
      { instanceId: chassisId, partId: 'chassis-2wd', params: {}, placement: null, pinMap: {} },
      { instanceId: hostWheelId, partId: 'wheel-65', params: {}, placement: null, pinMap: {} },
      { instanceId: guestWheelId, partId: 'wheel-65', params: {}, placement: null, pinMap: {} },
    ]);
    expect(canPlaceSnap(d, guestWheelId, hostWheelId, 'shaft', 'shaft')).toBe(false);
  });

  it('uses rotated footprint for 90-degree grid occupancy', () => {
    const chassisId = newInstanceId('c');
    const sensorId = newInstanceId('s');
    const blockerId = newInstanceId('b');
    let d = designOf([
      { instanceId: chassisId, partId: 'chassis-2wd', params: {}, placement: null, pinMap: {} },
      { instanceId: sensorId, partId: 'hc-sr04', params: {}, placement: null, pinMap: {} },
      { instanceId: blockerId, partId: 'ir-line-pair', params: {}, placement: null, pinMap: {} },
    ]);
    d = placeOnGrid(d, sensorId, chassisId, 'deck', 0, 0, 1);
    expect(canPlaceGrid(d, blockerId, chassisId, 'deck', 0, 15, 0)).toBe(false);
    expect(canPlaceGrid(d, blockerId, chassisId, 'deck', 16, 0, 0)).toBe(true);
  });
});

describe('placement safeguards', () => {
  it('only offers compatible chassis mounts, never self, unknown or guest snaps', () => {
    const d = createStarterDesign();
    const [a, b] = d.parts.filter((p) => p.partId === 'wheel-65');
    const host = d.parts[0].instanceId;
    const placed = autoPlacePart(d, a.instanceId);
    expect(canPlaceSnap(placed, b.instanceId, a.instanceId, 'shaft', 'shaft')).toBe(false);
    expect(canPlaceSnap(placed, a.instanceId, a.instanceId, 'shaft', 'shaft')).toBe(false);
    expect(canPlaceSnap(placed, a.instanceId, host, 'missing', 'shaft')).toBe(false);
    expect(listSnapTargets(placed, b.instanceId)).toHaveLength(3);
    expect(listSnapTargets(placed, host)).toEqual([]);
    const both = autoPlacePart(placed, b.instanceId);
    expect(both.parts.find((p) => p.instanceId === b.instanceId)?.placement)
      .toMatchObject({ hostInstanceId: host, hostSnapId: 'wheel-fr' });
  });

  it('rejects non-cell coordinates, bad rotations and missing surfaces without throwing', () => {
    const d = createStarterDesign();
    const [host, board] = d.parts;
    for (const [col, row, steps] of [[NaN, 0, 0], [0, 1.5, 0], [0, 0, -1], [0, 0, 4]]) {
      expect(canPlaceGrid(d, board.instanceId, host.instanceId, 'deck', col, row, steps)).toBe(false);
    }
    expect(canPlaceGrid(d, board.instanceId, host.instanceId, 'missing', 0, 0, 0)).toBe(false);
  });

  it('fills an open deck slot next to a blocker without overlapping', () => {
    const d = createStarterDesign();
    const [, board, motor] = d.parts;
    const placed = autoPlacePart(autoPlacePart(d, board.instanceId), motor.instanceId);
    expect(placed.parts[2].placement).toMatchObject({ kind: 'grid', col: 27, row: 0 });
  });
});
