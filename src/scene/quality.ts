export type QualityTier = 'high' | 'medium' | 'low';

/** Minimum acceptable framerate from the PRD performance budget. */
export const FPS_FLOOR = 30;

const ORDER: QualityTier[] = ['high', 'medium', 'low'];

/**
 * Degrade one step when below the floor. Never upgrades automatically —
 * an upgrade would raise cost, drop the framerate, and oscillate.
 */
export function nextTier(current: QualityTier, fps: number): QualityTier {
  if (fps >= FPS_FLOOR) return current;
  const index = ORDER.indexOf(current);
  return ORDER[Math.min(index + 1, ORDER.length - 1)];
}

const motionScale = { high: 1, medium: 0.8, low: 0.6 };

/**
 * Measure only frames with actual camera motion. The first frame of a drag
 * and long gaps in a held gesture don't reflect rendering throughput.
 */
export function orbitQuality() {
  let tier: QualityTier = 'high';
  let active = false;
  let moved = false;
  let previous: number | undefined;
  let seconds = 0;
  let frames = 0;

  function reset() {
    moved = false;
    previous = undefined;
    seconds = 0;
    frames = 0;
  }

  return {
    start() {
      reset();
      active = true;
    },
    change() {
      moved = active;
    },
    end() {
      active = false;
      reset();
    },
    frame(time: number) {
      if (!moved) return;
      moved = false;
      const delta = previous === undefined ? 0 : time - previous;
      previous = time;
      if (delta > 0.2) {
        seconds = frames = 0;
      } else if (delta > 0) {
        seconds += delta;
        frames++;
      }
      if (seconds >= 0.75 && frames >= 8) {
        tier = nextTier(tier, Math.round(frames / seconds));
        seconds = frames = 0;
      }
      return motionScale[tier];
    },
  };
}
