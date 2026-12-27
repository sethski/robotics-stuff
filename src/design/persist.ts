import { getPart, PART_REGISTRY } from '../parts/registry';
import { canPlaceGrid, canPlaceSnap } from './placement';
import { reassignPin } from './pins';
import type { RobotDesign } from './types';

export const STORAGE_KEY = 'roboarena.design.v1';
export const RECOVERY_KEY = `${STORAGE_KEY}.recovery`;
export const MAX_PARTS = 512;
export const SAVE_ERROR = 'Could not save to this browser. Export your design to keep your changes.';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function checkFields(value: unknown, keys: string[]): asserts value is Record<string, unknown> {
  if (!isRecord(value) || Object.keys(value).length !== keys.length ||
      !keys.every((key) => Object.hasOwn(value, key))) {
    throw new Error('Missing or unexpected fields in the robot design.');
  }
}

/** Check the entire graph before handing it to the renderer, including forward references. */
export function parseDesign(text: string): RobotDesign {
  if (text.length > 1024 * 1024) throw new Error('Design JSON is too large.');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Invalid JSON. Choose a RoboArena design file.');
  }
  checkFields(data, ['version', 'parts', 'selectedInstanceId']);
  if (data.version !== 1 || !Array.isArray(data.parts)) {
    throw new Error('Expected a version 1 RoboArena design.');
  }
  if (data.parts.length > MAX_PARTS) throw new Error(`Designs support up to ${MAX_PARTS} parts.`);
  const ids = new Set<string>();
  let hasChassis = false;
  for (const part of data.parts) {
    checkFields(part, ['instanceId', 'partId', 'params', 'placement', 'pinMap']);
    const { instanceId, partId, params, pinMap, placement } = part;
    if (typeof instanceId !== 'string' || !/^[a-z0-9_-]{1,128}$/i.test(instanceId) || ids.has(instanceId)) {
      throw new Error('Every part needs a unique instance ID.');
    }
    ids.add(instanceId);
    if (typeof partId !== 'string' || !Object.hasOwn(PART_REGISTRY, partId)) {
      throw new Error('Unknown part in the design.');
    }
    if (partId === 'chassis-2wd') {
      if (hasChassis || placement !== null) throw new Error('Only one root chassis is allowed.');
      hasChassis = true;
    }
    if (!isRecord(params) || !isRecord(pinMap)) throw new Error('Invalid parameters or wiring.');
    // Surface extents, footprints and simulator dimensions use the fixed catalogue.
    const defaults = getPart(partId).defaultParams;
    const keys = Object.keys(params);
    if (keys.length && (keys.length !== Object.keys(defaults).length ||
        keys.some((key) => !Object.hasOwn(defaults, key) || defaults[key] !== params[key]))) {
      throw new Error('Custom part dimensions are unsupported. Use the default dimensions.');
    }
    if (placement !== null) {
      if (!isRecord(placement)) throw new Error('Invalid part placement.');
      if (placement.kind === 'grid') {
        checkFields(placement, ['kind', 'hostInstanceId', 'surfaceId', 'col', 'row', 'rotationSteps']);
      } else if (placement.kind === 'snap') {
        checkFields(placement, ['kind', 'hostInstanceId', 'hostSnapId', 'partSnapId']);
      } else {
        throw new Error('Unknown part placement.');
      }
    }
  }
  const selected = data.selectedInstanceId;
  if (selected !== null && (typeof selected !== 'string' || !ids.has(selected))) {
    throw new Error('The selected part is missing.');
  }

  const design = data as unknown as RobotDesign;
  for (const { instanceId, placement: p, pinMap } of design.parts) {
    if (p?.kind === 'grid' &&
        !canPlaceGrid(design, instanceId, p.hostInstanceId, p.surfaceId, p.col, p.row, p.rotationSteps)) {
      throw new Error('Invalid or overlapping grid placement.');
    }
    if (p?.kind === 'snap' &&
        !canPlaceSnap(design, instanceId, p.hostInstanceId, p.hostSnapId, p.partSnapId)) {
      throw new Error('Invalid or occupied snap mount.');
    }
    for (const [pin, boardPin] of Object.entries(pinMap)) {
      reassignPin(design, instanceId, pin, boardPin);
    }
  }
  return design;
}

// Only create a recovery copy when a write would replace an unreadable save.
// If storage rejects the backup, keep the original and report a failed save.
let unreadableSave: string | null = null;

export function saveDesign(design: RobotDesign): boolean {
  try {
    const storage = globalThis.localStorage;
    if (unreadableSave !== null && storage.getItem(STORAGE_KEY) === unreadableSave) {
      storage.setItem(RECOVERY_KEY, unreadableSave);
    }
    storage.setItem(STORAGE_KEY, JSON.stringify(design));
    unreadableSave = null;
    return true;
  } catch {
    return false;
  }
}

export function loadDesign(onError?: (message: string) => void): RobotDesign | null {
  let raw: string | null;
  try {
    raw = globalThis.localStorage.getItem(STORAGE_KEY);
  } catch {
    onError?.('Browser storage is unavailable. Export your design to keep your changes.');
    return null;
  }
  unreadableSave = null;
  if (raw === null) return null;
  try {
    return parseDesign(raw);
  } catch {
    unreadableSave = raw;
    onError?.('The saved robot is invalid. Its original data will be kept for recovery.');
    return null;
  }
}

/** Keep edits in memory if the browser has disabled storage or run out of space. */
export function mutateAndPersist(
  design: RobotDesign,
  mutate: (d: RobotDesign) => RobotDesign,
  onError?: (message: string) => void,
): RobotDesign {
  const next = mutate(design);
  if (!saveDesign(next)) onError?.(SAVE_ERROR);
  return next;
}
