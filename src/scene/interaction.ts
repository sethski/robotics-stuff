import { Vector3 } from 'three';
import { isSceneVisible } from '../design/balance';
import { worldPosition, worldQuaternion } from '../design/transforms';
import type { PlacedPart, RobotDesign } from '../design/types';
import { getPart } from '../parts/registry';
import type { Footprint, MountSurface } from '../parts/types';

export function visibleParts(design: RobotDesign): PlacedPart[] {
  return design.parts.filter(isSceneVisible);
}

export function hostSnapWorldPosition(
  design: RobotDesign,
  hostInstanceId: string,
  hostSnapId: string,
): Vector3 {
  const host = design.parts.find((p) => p.instanceId === hostInstanceId);
  if (!host) return new Vector3();
  const snap = getPart(host.partId).snaps.find((s) => s.id === hostSnapId);
  if (!snap) return new Vector3();
  const local = new Vector3(...snap.position);
  return local
    .applyQuaternion(worldQuaternion(design, hostInstanceId))
    .add(worldPosition(design, hostInstanceId));
}

export function isTap({ delta, button }: { delta: number; button: number }) {
  return button === 0 && delta <= 4;
}

/** The pointer targets the center of the part. Placement stores its first cell. */
export function centeredCell(hit: Vector3, surface: MountSurface, footprint: Footprint) {
  const { origin, pitch, cols, rows } = surface;
  const col = Math.round((hit.x - origin[0]) / pitch - (footprint.cols - 1) / 2);
  const row = Math.round((hit.y - origin[1]) / pitch - (footprint.rows - 1) / 2);
  return {
    col: Math.max(0, Math.min(cols - footprint.cols, col)),
    row: Math.max(0, Math.min(rows - footprint.rows, row)),
  };
}

export function invalidDrop(reason: string) {
  window.dispatchEvent(new CustomEvent('robo-drop-error', { detail: reason }));
}
