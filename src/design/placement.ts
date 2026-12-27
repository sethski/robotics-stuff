import { getPart } from '../parts/registry';
import type { GridPlacement, PlacedPart, RobotDesign, SnapPlacement } from './types';

function rotatedFootprint(partId: string, rotationSteps: number): { cols: number; rows: number } {
  const fp = getPart(partId).footprint;
  if (rotationSteps % 2 === 1) return { cols: fp.rows, rows: fp.cols };
  return fp;
}

// The current catalogue exposes mounting sites only on the chassis. A guest's
// attachment point (e.g. a wheel shaft) cannot serve as another guest's host.
export function isValidSnapHost(part: PlacedPart): boolean {
  return part.partId === 'chassis-2wd' && part.placement === null;
}

export function occupiedCells(
  design: RobotDesign,
  hostInstanceId: string,
  surfaceId: string,
): Set<string> {
  const cells = new Set<string>();
  for (const part of design.parts) {
    const p = part.placement;
    if (!p || p.kind !== 'grid') continue;
    if (p.hostInstanceId !== hostInstanceId || p.surfaceId !== surfaceId) continue;
    const fp = rotatedFootprint(part.partId, p.rotationSteps);
    for (let c = 0; c < fp.cols; c += 1) {
      for (let r = 0; r < fp.rows; r += 1) {
        cells.add(`${p.col + c},${p.row + r}`);
      }
    }
  }
  return cells;
}

export function canPlaceGrid(
  design: RobotDesign,
  instanceId: string,
  hostInstanceId: string,
  surfaceId: string,
  col: number,
  row: number,
  rotationSteps: number,
): boolean {
  const part = design.parts.find((p) => p.instanceId === instanceId);
  const host = design.parts.find((p) => p.instanceId === hostInstanceId);
  if (!part || !host || part === host || !isValidSnapHost(host)) return false;
  if (![col, row, rotationSteps].every(Number.isInteger) || rotationSteps < 0 || rotationSteps > 3) {
    return false;
  }
  const fp = rotatedFootprint(part.partId, rotationSteps);
  const surface = getPart(host.partId).surfaces?.find((s) => s.id === surfaceId);
  if (!surface || fp.cols <= 0 || fp.rows <= 0) return false;
  if (col < 0 || row < 0 || col + fp.cols > surface.cols || row + fp.rows > surface.rows) {
    return false;
  }
  // Compare rectangles directly so a full-deck search doesn't rebuild a cell set per hole.
  return !design.parts.some((other) => {
    const p = other.placement;
    if (other === part || p?.kind !== 'grid') return false;
    if (p.hostInstanceId !== hostInstanceId || p.surfaceId !== surfaceId) return false;
    const otherSize = rotatedFootprint(other.partId, p.rotationSteps);
    return col < p.col + otherSize.cols && col + fp.cols > p.col &&
      row < p.row + otherSize.rows && row + fp.rows > p.row;
  });
}

export function placeOnGrid(
  design: RobotDesign,
  instanceId: string,
  hostInstanceId: string,
  surfaceId: string,
  col: number,
  row: number,
  rotationSteps: number,
): RobotDesign {
  if (!canPlaceGrid(design, instanceId, hostInstanceId, surfaceId, col, row, rotationSteps)) {
    throw new Error('Invalid grid placement. Choose open cells inside the deck.');
  }
  const placement: GridPlacement = {
    kind: 'grid',
    hostInstanceId,
    surfaceId,
    col,
    row,
    rotationSteps,
  };
  return {
    ...design,
    parts: design.parts.map((p) => (p.instanceId === instanceId ? { ...p, placement } : p)),
    selectedInstanceId: instanceId,
  };
}

export function canPlaceSnap(
  design: RobotDesign,
  instanceId: string,
  hostInstanceId: string,
  hostSnapId: string,
  partSnapId: string,
): boolean {
  const part = design.parts.find((p) => p.instanceId === instanceId);
  const host = design.parts.find((p) => p.instanceId === hostInstanceId);
  if (!part || !host || part === host || part.partId === 'chassis-2wd' || !isValidSnapHost(host)) {
    return false;
  }
  const a = getPart(part.partId).snaps.find((s) => s.id === partSnapId);
  const b = getPart(host.partId).snaps.find((s) => s.id === hostSnapId);
  if (!a || !b || a.type !== b.type) return false;
  const taken = design.parts.some(
    (p) =>
      p.instanceId !== instanceId &&
      p.placement?.kind === 'snap' &&
      p.placement.hostInstanceId === hostInstanceId &&
      p.placement.hostSnapId === hostSnapId,
  );
  return !taken;
}

export function placeOnSnap(
  design: RobotDesign,
  instanceId: string,
  hostInstanceId: string,
  hostSnapId: string,
  partSnapId: string,
): RobotDesign {
  if (!canPlaceSnap(design, instanceId, hostInstanceId, hostSnapId, partSnapId)) {
    throw new Error('Invalid snap placement. Choose a free wheel mount.');
  }
  const placement: SnapPlacement = {
    kind: 'snap',
    hostInstanceId,
    hostSnapId,
    partSnapId,
  };
  return {
    ...design,
    parts: design.parts.map((p) => (p.instanceId === instanceId ? { ...p, placement } : p)),
    selectedInstanceId: instanceId,
  };
}

export function nudgeGrid(
  design: RobotDesign,
  instanceId: string,
  dCol: number,
  dRow: number,
): RobotDesign {
  const part = design.parts.find((p) => p.instanceId === instanceId);
  if (!part || part.placement?.kind !== 'grid') return design;
  const { hostInstanceId, surfaceId, col, row, rotationSteps } = part.placement;
  return placeOnGrid(design, instanceId, hostInstanceId, surfaceId, col + dCol, row + dRow, rotationSteps);
}

export function listSnapTargets(
  design: RobotDesign,
  instanceId: string,
): Array<{ hostInstanceId: string; hostSnapId: string; partSnapId: string }> {
  const part = design.parts.find((p) => p.instanceId === instanceId);
  if (!part) return [];
  const partSnaps = getPart(part.partId).snaps;
  const out: Array<{ hostInstanceId: string; hostSnapId: string; partSnapId: string }> = [];
  for (const host of design.parts) {
    if (host.instanceId === instanceId || !isValidSnapHost(host)) continue;
    for (const hostSnap of getPart(host.partId).snaps) {
      for (const partSnap of partSnaps) {
        if (
          canPlaceSnap(design, instanceId, host.instanceId, hostSnap.id, partSnap.id)
        ) {
          out.push({
            hostInstanceId: host.instanceId,
            hostSnapId: hostSnap.id,
            partSnapId: partSnap.id,
          });
        }
      }
    }
  }
  return out;
}

/** Try a free mount, then scan rows unrotated. Retry with a quarter-turn if needed. */
export function autoPlacePart(design: RobotDesign, instanceId: string): RobotDesign {
  const part = design.parts.find((p) => p.instanceId === instanceId);
  if (!part) throw new Error('Select a part to place.');
  const host = design.parts.find(isValidSnapHost);
  if (!host) throw new Error('Add a chassis before placing parts.');
  if (part === host) return design;

  const snap = listSnapTargets(design, instanceId)[0];
  if (snap) {
    return placeOnSnap(design, instanceId, snap.hostInstanceId, snap.hostSnapId, snap.partSnapId);
  }
  const fp = getPart(part.partId).footprint;
  if (!fp.cols || !fp.rows) throw new Error('All wheel mounts are occupied.');
  for (const surface of getPart(host.partId).surfaces ?? []) {
    for (const steps of [0, 1]) {
      const { cols, rows } = rotatedFootprint(part.partId, steps);
      for (let row = 0; row <= surface.rows - rows; row += 1) {
        for (let col = 0; col <= surface.cols - cols; col += 1) {
          if (canPlaceGrid(design, instanceId, host.instanceId, surface.id, col, row, steps)) {
            return placeOnGrid(design, instanceId, host.instanceId, surface.id, col, row, steps);
          }
        }
      }
    }
  }
  throw new Error('No space on the deck. Move or remove another part.');
}
