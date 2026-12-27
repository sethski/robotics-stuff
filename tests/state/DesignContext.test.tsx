// @vitest-environment jsdom
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyDesign, createStarterDesign } from '../../src/design/createDesign';
import { savedDesign, seedLegacy } from '../storage';
import { loadWorkspace, LEGACY_KEY as STORAGE_KEY, RECOVERY_KEY } from '../../src/state/workspace';
import { DesignProvider, useDesign, type DesignApi } from '../../src/state/DesignContext';

let root: Root;
let api: DesignApi;

function Probe() {
  api = useDesign();
  return null;
}

function mount() {
  root = createRoot(document.createElement('div'));
  act(() => root.render(<StrictMode><DesignProvider><Probe /></DesignProvider></StrictMode>));
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('DesignProvider', () => {
  it('starts with a placed robot and respects a saved empty workspace on the next visit', () => {
    mount();
    expect(api.design.parts).toHaveLength(9);
    expect(api.design.parts.filter((p) => !p.placement).map((p) => p.partId)).toEqual(['chassis-2wd']);
    expect(api.canUndo).toBe(false);
    act(() => api.clearDesign());
    act(() => root.unmount());
    mount();
    expect(api.design).toEqual(createEmptyDesign());
    act(() => api.loadStarter());
    expect(api.design.parts.filter((p) => p.placement)).toHaveLength(8);
    expect(savedDesign()).toEqual(api.design);
    act(() => api.undo());
    expect(savedDesign()).toEqual(createEmptyDesign());
  });

  it('persists manual placement on the deck without an explicit save', () => {
    seedLegacy(createEmptyDesign());
    mount();
    act(() => {
      api.addFromPalette('chassis-2wd');
      api.addFromPalette('battery-pack');
    });
    const [host, battery] = api.design.parts;
    act(() => api.placeGrid(battery.instanceId, host.instanceId, 'deck', 10, 10, 0));
    expect(savedDesign()?.parts[1].placement).toEqual({
      kind: 'grid', hostInstanceId: host.instanceId, surfaceId: 'deck', col: 10, row: 10, rotationSteps: 0,
    });
  });

  it('places and wires the latest selection, and persists undo and redo across batched edits', () => {
    seedLegacy(createEmptyDesign());
    mount();
    act(() => {
      api.addFromPalette('chassis-2wd');
      api.addFromPalette('dc-motor');
      api.autoPlace();
    });
    const mounted = api.design;
    expect(mounted.parts[1].placement).toMatchObject({ kind: 'grid', col: 0, row: 0 });
    expect(mounted.parts[1].pinMap.pwm).toBe('D3');
    act(() => api.undo());
    expect(savedDesign()?.parts[1].placement).toBeNull();
    expect(api.canRedo).toBe(true);
    act(() => api.redo());
    expect(savedDesign()).toEqual(mounted);
    act(() => {
      api.rotateSelected(-1);
      api.nudge(1, 0);
    });
    expect(api.design.parts[1].placement).toMatchObject({ col: 1, rotationSteps: 3 });
    act(() => api.undo());
    act(() => api.select(null));
    expect(api.canRedo).toBe(true);
    act(() => api.addFromPalette('wheel-65'));
    expect(api.canRedo).toBe(false);
    act(() => api.autoPlace());
    expect(api.design.parts.at(-1)?.placement).toMatchObject({ kind: 'snap' });
    act(() => api.removeSelected());
    expect(api.design.parts).toHaveLength(2);
    expect(api.design.selectedInstanceId).toBeNull();
  });

  it('returns attachments to the tray on chassis removal, with a single undo to restore them', () => {
    mount();
    const chassis = api.design.parts.find((p) => p.partId === 'chassis-2wd')!;
    act(() => api.select(chassis.instanceId));
    const original = api.design;
    act(() => api.removeSelected());
    expect(api.design.parts).toHaveLength(8);
    expect(api.design.parts.every((p) => p.placement === null)).toBe(true);
    expect(savedDesign()).toEqual(api.design);
    act(() => api.undo());
    expect(api.design).toEqual(original);
    expect(api.canUndo).toBe(false);
  });

  it('reports rejected operations without touching the robot, history or stored design', () => {
    mount();
    const original = api.design;
    const sensor = original.parts.find((p) => p.partId === 'hc-sr04')!;
    const chassis = original.parts.find((p) => p.partId === 'chassis-2wd')!;
    act(() => api.placeGrid(sensor.instanceId, chassis.instanceId, 'deck', -1, 0, 0));
    expect(api.error).toMatch(/deck/);
    act(() => api.clearError());
    expect(api.error).toBeNull();
    act(() => api.addFromPalette('chassis-2wd'));
    expect(api.error).toMatch(/chassis/);
    act(() => api.replaceDesign({ ...original, parts: [sensor, sensor] }));
    expect(api.error).toMatch(/unique/);
    expect(api.design).toEqual(original);
    expect(api.canUndo).toBe(false);
    expect(savedDesign()).toBeNull();
  });

  it('validates replacements, restores loaded IDs and avoids retaining mutable input references', () => {
    mount();
    const incoming = createStarterDesign();
    incoming.parts[0].instanceId = 'chassis-2wd_zzzz';
    act(() => api.replaceDesign(incoming));
    incoming.parts.length = 0;
    expect(api.design.parts).toHaveLength(9);
    act(() => api.addFromPalette('dc-motor'));
    expect(parseInt(api.design.selectedInstanceId!.split('_')[1], 36)).toBeGreaterThan(parseInt('zzzz', 36));
    expect(savedDesign()).toEqual(api.design);
  });

  it('leaves unreadable data untouched until the user saves a change', () => {
    localStorage.setItem(STORAGE_KEY, '{}');
    mount();
    expect(api.error).toMatch(/invalid/);
    expect(api.design.parts).toHaveLength(9);
    act(() => api.load());
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{}');
    expect(localStorage.getItem(RECOVERY_KEY)).toBeNull();
    act(() => api.save());
    expect(localStorage.getItem(RECOVERY_KEY)).toBe('{}');
    expect(api.error).toBeNull();
    expect(savedDesign()).toEqual(api.design);
  });

  it('recovers invalid data before the first edit and retries a failed recovery without overwriting it', () => {
    localStorage.setItem(STORAGE_KEY, 'bad data');
    mount();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw new Error('full'); });
    act(() => api.clearDesign());
    expect(api.error).toMatch(/save/);
    expect(localStorage.getItem(STORAGE_KEY)).toBe('bad data');
    act(() => api.addFromPalette('chassis-2wd'));
    expect(savedDesign()).toEqual(api.design);
    expect(localStorage.getItem(RECOVERY_KEY)).toBe('bad data');
    act(() => api.addFromPalette('dc-motor'));
    expect(localStorage.getItem(RECOVERY_KEY)).toBe('bad data');
  });

  it('does not carry undo or redo into a different project, even with the same design', () => {
    mount();
    act(() => {
      api.clearDesign();
      api.loadStarter();
      api.undo();
    });
    expect(api.canUndo && api.canRedo).toBe(true);
    act(() => { expect(api.openProject(createEmptyDesign())).toBe(true); });
    expect(api.canUndo || api.canRedo).toBe(false);
    act(() => { api.undo(); api.redo(); });
    expect(api.design).toEqual(createEmptyDesign());
    expect(savedDesign()).toEqual(api.design);

    const imported = createStarterDesign();
    act(() => { expect(api.openProject(imported)).toBe(true); });
    expect(savedDesign()).toEqual(imported);
    act(() => api.replaceDesign(createEmptyDesign()));
    expect(api.canUndo).toBe(true);
    act(() => api.undo());
    expect(api.design).toEqual(imported);
    expect(api.canUndo).toBe(false);
  });

  it('rejects an invalid project without losing the active project or its history', () => {
    mount();
    act(() => api.clearDesign());
    act(() => {
      expect(api.openProject({ ...createEmptyDesign(), selectedInstanceId: 'gone' })).toBe(false);
    });
    expect(api.error).toMatch(/missing/);
    expect(api.canUndo).toBe(true);
    expect(savedDesign()).toEqual(createEmptyDesign());
  });

  it('keeps edits and undo available when browser storage fails', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    const writes = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    mount();
    expect(api.error).toMatch(/storage/i);
    act(() => api.clearDesign());
    expect(api.design).toEqual(createEmptyDesign());
    expect(api.error).toMatch(/save/);
    expect(writes).toHaveBeenCalledOnce();
    expect(api.unsaved).toBe(true);
    act(() => api.clearError());
    expect(api.error).toBeNull();
    expect(api.unsaved).toBe(true);
    act(() => api.load());
    expect(api.unsaved).toBe(true);
    act(() => api.undo());
    expect(api.design.parts).toHaveLength(9);
    expect(api.unsaved).toBe(true);
    vi.restoreAllMocks();
    act(() => api.save());
    expect(api.unsaved).toBe(false);
    expect(api.error).toBeNull();
    expect(savedDesign()).toEqual(api.design);
  });

  it('marks edits saved after restoring the stored design even if writes remain blocked', () => {
    seedLegacy(createEmptyDesign());
    mount();
    expect(api.unsaved).toBe(false);
    const writes = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    act(() => api.loadStarter());
    expect(api.unsaved).toBe(true);
    act(() => api.load());
    expect(api.design).toEqual(createEmptyDesign());
    expect(api.unsaved).toBe(false);
    expect(writes).toHaveBeenCalledOnce();
    act(() => api.undo());
    expect(api.unsaved).toBe(true);
    writes.mockRestore();
    act(() => api.addFromPalette('wheel-65'));
    expect(api.unsaved).toBe(false);
    expect(savedDesign()).toEqual(api.design);
  });

  it('leaves a wheel in the tray if there is no chassis or no free mount', () => {
    seedLegacy(createEmptyDesign());
    mount();
    act(() => {
      api.addFromPalette('wheel-65');
      api.autoPlace();
    });
    expect(api.error).toMatch(/chassis/);
    expect(api.design.parts[0].placement).toBeNull();
    act(() => {
      api.addFromPalette('chassis-2wd');
      for (let i = 0; i < 5; i++) {
        api.addFromPalette('wheel-65');
        api.autoPlace();
      }
    });
    expect(api.error).toMatch(/occupied/);
    expect(api.design.parts.filter((p) => p.placement)).toHaveLength(4);
    expect(api.design.parts.at(-1)?.placement).toBeNull();
  });

  it('reports exhausted pins without discarding the new part or duplicating a signal', () => {
    seedLegacy(createEmptyDesign());
    mount();
    act(() => {
      api.addFromPalette('chassis-2wd');
      api.addFromPalette('uno-r3');
      api.autoPlace();
      for (let i = 0; i < 4; i++) {
        api.addFromPalette('ir-line-pair');
        api.autoPlace();
      }
    });
    expect(api.error).toMatch(/unassigned/);
    const sensor = api.design.parts.at(-1)!;
    expect(sensor.placement?.kind).toBe('grid');
    expect(sensor.pinMap.left).toBeUndefined();
    expect(sensor.pinMap.vcc).toBe('5V');
    act(() => api.reassignPin('left', 'A0'));
    expect(api.error).toMatch(/already in use/);
    expect(savedDesign()).toEqual(api.design);
  });

  it('loads a saved edit without adding repeated loads to undo history', () => {
    mount();
    const original = api.design;
    seedLegacy(createEmptyDesign());
    act(() => {
      api.load();
      api.load();
    });
    expect(api.design).toEqual(createEmptyDesign());
    act(() => api.undo());
    expect(api.design).toEqual(original);
  });
});

it('commits the robot, sketch and course together across failed project replacements', () => {
  mount();
  const sketch = { name: 'Original', source: 'void setup() {} void loop() {}' };
  const scenario = { custom: true, saved: { cells: [{x:1,y:2}, {x:5,y:2}], walls: [] }, fault: 'left' as const };
  act(() => api.openProject(api.design, sketch, scenario));
  const previous = loadWorkspace()!;
  const writes = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Storage full', 'QuotaExceededError');
  });
  const replacement = { name: 'New student', source: null };
  act(() => api.openProject(createEmptyDesign(), replacement));
  expect(writes).toHaveBeenCalledOnce();
  expect(api.unsaved).toBe(true);
  expect(loadWorkspace()).toEqual(previous);
  expect(api.sketch.name).toBe(replacement.name);
  writes.mockRestore();
  act(() => api.addFromPalette('chassis-2wd'));
  expect(api.unsaved).toBe(false);
  expect(loadWorkspace()).toEqual({ design: api.design, sketch: replacement,
    selection: { custom: false, saved: scenario.saved } });
});
