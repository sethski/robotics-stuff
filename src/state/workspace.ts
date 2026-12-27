import { upgradeDemo } from '../design/seedPlacedStarter';
import { parseDesign } from '../design/persist';
import type { RobotDesign } from '../design/types';
import { loadCourse, parseSelection, type TrackSelection } from '../race/track';
import { isSketch, readSketch, type Sketch } from '../shell/project';

export interface Workspace {
  design: RobotDesign;
  sketch: Sketch;
  selection: TrackSelection;
}

export const LEGACY_KEY = 'roboarena.design.v1';
export const STORAGE_KEY = 'roboarena.project.v1';
export const RECOVERY_KEY = LEGACY_KEY + '.recovery';
export const SAVE_ERROR = 'Could not save to this browser. Export your project to keep your changes.';

let unreadableSave: { key: string; raw: string } | undefined;

export function recoveryCopy(): string | null {
  try {
    return unreadableSave?.raw ?? localStorage.getItem(RECOVERY_KEY);
  } catch {
    return null;
  }
}

// Web Storage guarantees atomicity for a single key. A quota error can never
// leave a new chassis paired with the previous sketch or scenario.
export function saveWorkspace({ design, sketch, selection }: Workspace): boolean {
  try {
    if (unreadableSave && localStorage.getItem(unreadableSave.key) === unreadableSave.raw) {
      localStorage.setItem(RECOVERY_KEY, unreadableSave.raw);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ design, sketch, selection }));
    unreadableSave = undefined;
    return true;
  } catch {
    return false;
  }
}

export function loadWorkspace(onError?: (message: string) => void): Workspace | null {
  unreadableSave = undefined;
  let key = STORAGE_KEY;
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
    if (raw === null) {
      key = LEGACY_KEY;
      raw = localStorage.getItem(key);
    }
  } catch {
    onError?.('Browser storage is unavailable. Export your project to keep your changes.');
    return null;
  }
  if (raw === null) return null;
  try {
    if (key === LEGACY_KEY) {
      const sketch = readSketch();
      const legacy = parseDesign(raw);
      const design = sketch.source === null ? upgradeDemo(legacy) : legacy;
      if (design !== legacy) onError?.('Updated the original starter layout for line following.');
      return { design, sketch, selection: loadCourse() };
    }
    const { design, sketch, selection } = JSON.parse(raw);
    if (!isSketch(sketch)) throw new Error('Invalid sketch.');
    return { design: parseDesign(JSON.stringify(design)), sketch, selection: parseSelection(selection) };
  } catch {
    unreadableSave = { raw, key };
    onError?.('The saved project is invalid. Download the recovery copy from the project menu.');
    return null;
  }
}
