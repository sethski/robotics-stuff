import { describe, expect, it } from 'vitest';
import { orbitQuality } from '../../src/scene/quality';

describe('on-demand orbit resolution', () => {
  it('reduces motion resolution one step per slow window and retains the learned tier', () => {
    const quality = orbitQuality();
    quality.start();
    const tick = (seconds: number) => {
      quality.change();
      return quality.frame(seconds);
    };
    expect(tick(8)).toBe(1);
    for (let i = 1; i < 15; i++) expect(tick(8 + i / 20)).toBe(1);
    expect(tick(8.75)).toBe(0.8);
    for (let i = 1; i < 15; i++) expect(tick(8.75 + i / 20)).toBe(0.8);
    expect(tick(9.5)).toBe(0.6);
    quality.end();
    expect(tick(25)).toBeUndefined();
    quality.start();
    for (let i = 0; i < 100; i++) expect(tick(40 + i / 60)).toBe(0.6);
  });

  it('ignores idle frames, pauses, isolated clicks and healthy drags', () => {
    const quality = orbitQuality();
    for (let i = 1; i <= 8; i++) {
      quality.start();
      expect(quality.frame(i * 50)).toBeUndefined();
      for (let k = 0; k < 5; k++) {
        quality.change();
        expect(quality.frame(i * 50 + k / 10)).toBe(1);
      }
      for (let k = 0; k < 60; k++) {
        quality.change();
        expect(quality.frame(i * 50 + 40 + k / 60)).toBe(1);
      }
      quality.end();
    }
  });
});
