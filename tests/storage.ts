import type { RobotDesign } from '../src/design/types';
import { loadWorkspace, LEGACY_KEY } from '../src/state/workspace';

export function seedLegacy(design: RobotDesign) {
  localStorage.setItem(LEGACY_KEY, JSON.stringify(design));
}

export function savedDesign(onError?: (message: string) => void) {
  return loadWorkspace(onError)?.design ?? null;
}
