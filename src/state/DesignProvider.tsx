import { useMemo, useRef, useState, type ReactNode } from 'react';
import { createEmptyDesign, newInstanceId, syncInstanceIdCounter } from '../design/createDesign';
import { autoPlacePart, nudgeGrid, placeOnGrid, placeOnSnap } from '../design/placement';
import { autoAssignPins, reassignPin } from '../design/pins';
import { loadWorkspace, saveWorkspace, SAVE_ERROR, type Workspace } from './workspace';
import { initialSketch, readSketch } from '../shell/project';
import { loadCourse } from '../race/track';
import { MAX_PARTS, parseDesign } from '../design/persist';
import { seedPlacedStarter } from '../design/seedPlacedStarter';
import type { AppMode, PlacedPart, RobotDesign } from '../design/types';
import { getPart, PART_REGISTRY } from '../parts/registry';
import { DesignContext, type DesignApi } from './useDesign';

const HISTORY_LIMIT = 50;

interface Editor extends Workspace {
  past: RobotDesign[];
  future: RobotDesign[];
  unsaved: boolean;
  error: string | null;
}

function initialEditor(): Editor {
  let error: string | null = null;
  const saved = loadWorkspace((message) => { error = message; });
  if (saved) syncInstanceIdCounter(saved.design);
  const project = saved ?? { design: seedPlacedStarter(), sketch: readSketch(), selection: loadCourse() };
  return { ...project, past: [], future: [], unsaved: false, error };
}

function recordEdit(state: Editor, design: RobotDesign): Editor {
  if (design === state.design || JSON.stringify(design) === JSON.stringify(state.design)) return state;
  return { ...state, design, past: [...state.past, state.design].slice(-HISTORY_LIMIT), future: [] };
}

function selectedPart(design: RobotDesign): PlacedPart {
  const part = design.parts.find((p) => p.instanceId === design.selectedInstanceId);
  if (!part) throw new Error('Select a part first.');
  return part;
}

function addPart(design: RobotDesign, partId: string): RobotDesign {
  if (!Object.hasOwn(PART_REGISTRY, partId)) throw new Error('Unknown part.');
  if (partId === 'chassis-2wd' && design.parts.some((p) => p.partId === partId)) {
    throw new Error('This robot already has a chassis.');
  }
  if (design.parts.length >= MAX_PARTS) throw new Error(`Designs support up to ${MAX_PARTS} parts.`);
  const instanceId = newInstanceId(partId, design);
  const part = { instanceId, partId, params: {}, placement: null, pinMap: {} };
  return { ...design, parts: [...design.parts, part], selectedInstanceId: instanceId };
}

function removePart(design: RobotDesign): RobotDesign {
  const { instanceId } = selectedPart(design);
  // Return dependent parts to the tray when their chassis is removed.
  const parts = design.parts
    .filter((p) => p.instanceId !== instanceId)
    .map((p) => p.placement?.hostInstanceId === instanceId ? { ...p, placement: null } : p);
  return { ...design, parts, selectedInstanceId: null };
}

function rotatePart(design: RobotDesign, delta: number): RobotDesign {
  const { instanceId, placement } = selectedPart(design);
  if (placement?.kind !== 'grid') throw new Error('Only deck parts can rotate.');
  const { hostInstanceId, surfaceId, col, row, rotationSteps } = placement;
  const steps = ((rotationSteps + delta) % 4 + 4) % 4;
  return placeOnGrid(design, instanceId, hostInstanceId, surfaceId, col, row, steps);
}

export function DesignProvider({ children }: { children: ReactNode }) {
  const [editor, setEditor] = useState(initialEditor);
  const [mode, setMode] = useState<AppMode>('build');
  // Commands in one event (e.g. add, then place) need the latest snapshot even
  // before React renders. Keep storage writes out of replayable state updaters.
  const current = useRef(editor);

  const commands = useMemo(() => {
    function publish(next: Editor) {
      current.current = next;
      setEditor(next);
    }

    function report(error: string | null) {
      publish({ ...current.current, error });
    }

    function persist(next: Omit<Editor, 'unsaved'>) {
      const saved = saveWorkspace(next);
      publish({ ...next, unsaved: !saved, error: saved ? next.error : SAVE_ERROR });
    }

    function commit(mutate: (d: RobotDesign) => RobotDesign, wire = false) {
      const state = current.current;
      try {
        let next = mutate(state.design);
        let error = null;
        if (wire) {
          next = autoAssignPins(next, selectedPart(next).instanceId);
          const part = selectedPart(next);
          if (getPart(part.partId).pins.some((pin) => !part.pinMap[pin.id])) {
            error = 'Some pins remain unassigned. Free a compatible board pin and try again.';
          }
        }
        const edited = recordEdit(state, next);
        if (edited === state) return report(error);
        persist({ ...edited, error });
      } catch (cause) {
        report(cause instanceof Error ? cause.message : 'Could not edit the robot.');
      }
    }

    function select(instanceId: string | null) {
      const state = current.current;
      if (instanceId !== null && !state.design.parts.some((p) => p.instanceId === instanceId)) {
        return report('The selected part is missing.');
      }
      publish({ ...state, design: { ...state.design, selectedInstanceId: instanceId } });
    }

    function restore(next: RobotDesign) {
      syncInstanceIdCounter(next);
      return next;
    }

    return {
      setMode,
      select,
      addFromPalette: (partId) => commit((d) => addPart(d, partId)),
      placeSnap: (...args) => commit((d) => placeOnSnap(d, ...args), true),
      placeGrid: (...args) => commit((d) => placeOnGrid(d, ...args), true),
      autoPlace: () => commit((d) => autoPlacePart(d, selectedPart(d).instanceId), true),
      nudge: (col, row) => commit((d) => {
        const part = selectedPart(d);
        if (part.placement?.kind !== 'grid') throw new Error('Only deck parts can move by a cell.');
        return nudgeGrid(d, part.instanceId, col, row);
      }),
      rotateSelected: (delta) => commit((d) => rotatePart(d, delta)),
      reassignPin: (pin, board) => commit((d) => reassignPin(d, selectedPart(d).instanceId, pin, board)),
      autoAssign: () => commit((d) => d, true),
      removeSelected: () => commit(removePart),
      clearDesign: () => commit(createEmptyDesign),
      loadStarter: () => commit(seedPlacedStarter),
      replaceDesign: (next) => commit(() => restore(parseDesign(JSON.stringify(next)))),
      updateSketch: (sketch) => persist({ ...current.current, sketch, error: null }),
      changeScenario: (selection) => persist({ ...current.current, selection, error: null }),
      openProject: (next, sketch = initialSketch, scenario) => {
        try {
          const design = restore(parseDesign(JSON.stringify(next)));
          // Even identical robots can belong to different projects and sketches.
          const selection = { saved: current.current.selection.saved, custom: false, ...scenario };
          persist({ design, sketch, selection, past: [], future: [], error: null });
          return true;
        } catch (cause) {
          report(cause instanceof Error ? cause.message : 'Could not open the robot.');
          return false;
        }
      },
      save: () => persist({ ...current.current, error: null }),
      load: () => {
        let error = 'No robot has been saved yet.';
        const saved = loadWorkspace((message) => { error = message; });
        if (!saved) return report(error);
        publish({ ...recordEdit(current.current, restore(saved.design)), ...saved, unsaved: false, error: null });
      },
      enterCodeFromBoard: (id) => {
        select(id);
        setMode('code');
      },
      undo: () => {
        const { past, design, future } = current.current;
        const previous = past.at(-1);
        if (previous) {
          persist({ ...current.current, design: previous, past: past.slice(0, -1), future: [...future, design], error: null });
        }
      },
      redo: () => {
        const { past, design, future } = current.current;
        const next = future.at(-1);
        if (next) {
          persist({ ...current.current, design: next, past: [...past, design], future: future.slice(0, -1), error: null });
        }
      },
      clearError: () => report(null),
    } satisfies Omit<DesignApi, keyof Workspace | 'mode' | 'canUndo' | 'canRedo' | 'unsaved' | 'error'>;
  }, []);

  const value = useMemo<DesignApi>(() => ({
    ...commands,
    design: editor.design,
    sketch: editor.sketch,
    selection: editor.selection,
    mode,
    error: editor.error,
    unsaved: editor.unsaved,
    canUndo: editor.past.length > 0,
    canRedo: editor.future.length > 0,
  }), [commands, editor, mode]);

  return <DesignContext.Provider value={value}>{children}</DesignContext.Provider>;
}
