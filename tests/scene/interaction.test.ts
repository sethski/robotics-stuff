import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { getPart } from '../../src/parts/registry';
import { centeredCell, isTap } from '../../src/scene/interaction';

describe('viewport interaction', () => {
  it('distinguishes taps from orbit and pan gestures', () => {
    expect(isTap({ button: 0, delta: 2 })).toBe(true);
    expect(isTap({ button: 0, delta: 10 })).toBe(false);
    expect(isTap({ button: 2, delta: 0 })).toBe(false);
  });

  it('centers the footprint on the target and clamps to the usable deck', () => {
    const deck = getPart('chassis-2wd').surfaces![0];
    const part = { cols: 7, rows: 5 };
    const point = new Vector3(...deck.origin);
    expect(centeredCell(point, deck, part)).toEqual({ col: 0, row: 0 });
    point.x += 10 * deck.pitch;
    point.y += 9 * deck.pitch;
    expect(centeredCell(point, deck, part)).toEqual({ col: 7, row: 7 });
    point.x = point.y = 1;
    expect(centeredCell(point, deck, part)).toEqual({ col: deck.cols - 7, row: deck.rows - 5 });
  });
});
