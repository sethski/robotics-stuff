/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyDesign, createStarterDesign, newInstanceId, syncInstanceIdCounter } from '../../src/design/createDesign';
import { loadDesign, mutateAndPersist, parseDesign, saveDesign, STORAGE_KEY } from '../../src/design/persist';
import { seedPlacedStarter } from '../../src/design/seedPlacedStarter';
import { placeOnGrid } from '../../src/design/placement';
import { getPart } from '../../src/parts/registry';
import type { PlacedPart } from '../../src/design/types';

beforeEach(() => {
  localStorage.clear();
});

describe('persist', () => {
  it('round-trips a design through localStorage', () => {
    const original = createStarterDesign();
    saveDesign(original);
    expect(localStorage.getItem(STORAGE_KEY)).toBeTruthy();
    expect(loadDesign()?.parts).toHaveLength(original.parts.length);
  });

  it('returns null when empty', () => {
    expect(loadDesign()).toBeNull();
  });

  it('mutateAndPersist writes each mutation to localStorage', () => {
    const chassisId = newInstanceId('c');
    const batId = newInstanceId('b');
    const parts: PlacedPart[] = [
      { instanceId: chassisId, partId: 'chassis-2wd', params: {}, placement: null, pinMap: {} },
      { instanceId: batId, partId: 'battery-pack', params: {}, placement: null, pinMap: {} },
    ];
    let design = { ...createEmptyDesign(), parts };
    design = mutateAndPersist(design, (d) => placeOnGrid(d, batId, chassisId, 'deck', 10, 10, 0));
    const loaded = loadDesign();
    expect(loaded?.parts.find((p) => p.instanceId === batId)?.placement).toEqual({
      kind: 'grid',
      hostInstanceId: chassisId,
      surfaceId: 'deck',
      col: 10,
      row: 10,
      rotationSteps: 0,
    });
  });
});

describe('syncInstanceIdCounter', () => {
  it('bumps nextId past loaded instance ids', () => {
    const design = {
      ...createEmptyDesign(),
      parts: [{ instanceId: 'motor_zz', partId: 'dc-motor', params: {}, placement: null, pinMap: {} }],
    };
    syncInstanceIdCounter(design);
    const next = newInstanceId('motor');
    expect(next).not.toBe('motor_zz');
    const n = parseInt(next.split('_')[1], 36);
    expect(n).toBeGreaterThan(parseInt('zz', 36));
  });
});

describe('design import', () => {
  it('accepts empty, staged and wired designs even when the host is listed last', () => {
    const placed = seedPlacedStarter();
    placed.parts.reverse();
    for (const d of [createEmptyDesign(), createStarterDesign(), placed]) {
      expect(parseDesign(JSON.stringify(d))).toEqual(d);
    }
  });

  it.each(['{', 'null', '[]', '{}', '{"version":2,"parts":[],"selectedInstanceId":null}'])(
    'rejects invalid documents and preserves the original stored bytes: %s',
    (text) => {
      expect(() => parseDesign(text)).toThrow();
      localStorage.setItem(STORAGE_KEY, text);
      const onError = vi.fn();
      expect(loadDesign(onError)).toBeNull();
      expect(onError).toHaveBeenCalledOnce();
      expect(localStorage.getItem(STORAGE_KEY)).toBe(text);
    },
  );

  it('rejects unknown types, invalid parameters, duplicate IDs and stale selections', () => {
    const d = createStarterDesign();
    const [chassis, board] = d.parts;
    const invalid = [
      { ...d, selectedInstanceId: 'gone' },
      { ...d, parts: [chassis, { ...chassis, instanceId: 'other' }] },
      { ...d, parts: [board, board] },
      ...[
        { instanceId: '' }, { partId: 'constructor' }, { partId: 'unknown' },
        { pinMap: [] }, { placement: false }, { params: null },
        { params: { boardWidth: -1 } }, { params: { bogus: 1 } },
      ].map((bad) => ({ ...d, parts: [{ ...board, ...bad }] })),
    ];
    for (const bad of invalid) expect(() => parseDesign(JSON.stringify(bad))).toThrow();
  });

  it('accepts the catalogue dimensions and rejects geometry that would detach mounted parts', () => {
    const d = seedPlacedStarter();
    const chassis = d.parts.find((p) => p.partId === 'chassis-2wd')!;
    chassis.params = getPart(chassis.partId).defaultParams;
    expect(parseDesign(JSON.stringify(d))).toEqual(d);
    chassis.params = { ...chassis.params, thickness: 0.04 };
    expect(() => parseDesign(JSON.stringify(d))).toThrow(/default dimensions/);
    chassis.params = { pitch: 0.00254 };
    expect(() => parseDesign(JSON.stringify(d))).toThrow(/default dimensions/);
  });

  it('accepts the original v1 deck and wheel layout when the chassis grid grows', () => {
    const d = createStarterDesign();
    const hostInstanceId = d.parts[0].instanceId;
    const grid = (col: number, row: number) => ({
      kind: 'grid' as const, hostInstanceId, surfaceId: 'deck', col, row, rotationSteps: 0,
    });
    const snap = (hostSnapId: string) => ({
      kind: 'snap' as const, hostInstanceId, hostSnapId, partSnapId: 'shaft',
    });
    const placements = [
      null, grid(0, 0), grid(27, 0), grid(37, 0), snap('wheel-rl'), snap('wheel-rr'),
      grid(27, 8), grid(0, 21), grid(27, 13),
    ];
    d.parts.forEach((part, index) => { part.placement = placements[index]; });
    d.selectedInstanceId = d.parts.at(-1)!.instanceId;
    saveDesign(d);
    expect(loadDesign()).toEqual(d);
  });

  it('rejects an overlapping deck, cyclic host, occupied shaft and bad pin assignments', () => {
    const d = seedPlacedStarter();
    const [a, b] = d.parts.filter((p) => p.partId === 'dc-motor');
    const [left, right] = d.parts.filter((p) => p.partId === 'wheel-65');
    function reject(target: PlacedPart, invalid: Partial<PlacedPart>) {
      const parts = d.parts.map((p) => p === target ? { ...p, ...invalid } : p);
      expect(() => parseDesign(JSON.stringify({ ...d, parts }))).toThrow();
    }
    reject(a, { placement: b.placement });
    reject(right, { placement: left.placement });
    reject(left, { placement: { kind: 'snap', hostInstanceId: left.instanceId,
      hostSnapId: 'shaft', partSnapId: 'shaft' } });
    reject(a, { pinMap: { pwm: b.pinMap.pwm } });
    reject(a, { pinMap: { pwm: 'D2' } });
    reject(a, { pinMap: { bogus: 'GND' } });
  });

  it('keeps allocating unique IDs after importing oversized base-36 suffixes', () => {
    const d = createStarterDesign();
    d.parts[0].instanceId = 'c_zzzzzzzzzzzzzzzzzz';
    syncInstanceIdCounter(d);
    expect(newInstanceId('c', d)).not.toBe(newInstanceId('c', d));
  });
});
