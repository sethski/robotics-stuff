import { describe, expect, it } from 'vitest';
import { fitZoom, homePose } from '../../src/scene/camera';

describe('viewport camera', () => {
  it('looks from the front and right of the chassis, above the deck', () => {
    const { position, target } = homePose('perspective');
    expect(position.x).toBeGreaterThan(0);
    expect(position.y).toBeGreaterThan(target.y);
    expect(position.z).toBeGreaterThan(0);
  });

  it('keeps the robot center and orbit radius across the three engineering views', () => {
    const home = homePose('perspective');
    for (const [view, axis] of [['top', 'y'], ['front', 'x'], ['side', 'z']] as const) {
      const { position, target } = homePose(view);
      expect(target).toEqual(home.target);
      expect(position.sub(target)[axis]).toBeCloseTo(home.position.distanceTo(home.target));
    }
  });

  it('fits the short dimension while retaining the requested zoom multiplier', () => {
    expect(fitZoom(1200, 600, 1.5)).toBe(1.5);
    expect(fitZoom(600, 1200, 1.5)).toBe(0.75);
  });
});
