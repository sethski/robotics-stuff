import type { Sketch } from '../shell/project';
import type { TrackSelection } from '../race/track';
import { createContext, useContext } from 'react';
import type { AppMode, BoardPinId, RobotDesign } from '../design/types';

export interface DesignApi {
  design: RobotDesign;
  sketch: Sketch;
  selection: TrackSelection;
  updateSketch: (sketch: Sketch) => void;
  changeScenario: (selection: TrackSelection) => void;
  mode: AppMode;
  setMode: (m: AppMode) => void;
  select: (instanceId: string | null) => void;
  addFromPalette: (partId: string) => void;
  placeSnap: (
    instanceId: string,
    hostInstanceId: string,
    hostSnapId: string,
    partSnapId: string,
  ) => void;
  placeGrid: (
    instanceId: string,
    hostInstanceId: string,
    surfaceId: string,
    col: number,
    row: number,
    rotationSteps: number,
  ) => void;
  nudge: (dCol: number, dRow: number) => void;
  rotateSelected: (deltaSteps: number) => void;
  reassignPin: (partPinId: string, boardPin: BoardPinId) => void;
  autoAssign: () => void;
  autoPlace: () => void;
  save: () => void;
  load: () => void;
  enterCodeFromBoard: (instanceId: string) => void;
  loadStarter: () => void;
  removeSelected: () => void;
  clearDesign: () => void;
  replaceDesign: (next: RobotDesign) => void;
  /** Start fresh history. Returns false if validation rejected the design. */
  openProject: (next: RobotDesign, sketch?: Sketch, scenario?: TrackSelection) => boolean;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  unsaved: boolean;
  error: string | null;
  clearError: () => void;
}

export const DesignContext = createContext<DesignApi | null>(null);

export function useDesign(): DesignApi {
  const ctx = useContext(DesignContext);
  if (!ctx) throw new Error('useDesign must be used within DesignProvider');
  return ctx;
}
