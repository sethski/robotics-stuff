import { CubicBezierCurve3, TubeGeometry, Vector3 } from 'three';
import { assembly, box, disc, mm, plate } from '../geometry/machining';
import type { PartDef, PartPiece } from './types';

export interface BatteryParams {
  width: number;
  height: number;
  depth: number;
}

export const battery: PartDef<BatteryParams> = {
  id: 'battery-pack',
  label: 'AA Battery Pack',
  defaultParams: { width: 0.058, height: 0.032, depth: 0.015 },
  massKg: 0.1,
  codeable: false,
  footprint: { cols: 23, rows: 13 },
  snaps: [{ id: 'mount', type: 'deck-mount', position: [0, 0, 0], normal: [0, 0, 1] }],
  pins: [],
  build(params, ctx): PartPiece[] {
    const { pieces, add } = assembly();
    const l = mm(params.width);
    const w = mm(params.height);
    const h = mm(params.depth);
    const r = Math.min(w / 4 - 1.2, (h - 1) / 2);
    const high = ctx.detail === 'high';
    const sides = high ? 20 : 8;

    add('holder', 'plastic', plate(l, w, 2, 2), 0, 0, 1, 0x15171b);
    for (const sign of [-1, 1]) {
      add('contact', 'plastic', plate(2, w, h, 0.8), sign * (l / 2 - 1), 0, h / 2, 0x20222b);
      add('rail', 'plastic', box(l - 4, 1.6, h * 0.68), 0, sign * (w / 2 - 0.8), h * 0.34, 0x20222b);

      const y = (w / 4 - 0.45) * sign;
      const z = 2 + r;
      const cell = (radius: number, length: number) => disc(radius, length, sides).rotateY(Math.PI / 2);
      add('cell', 'plastic', cell(r, l - 6), 0, y, z, 0x242937);
      add('anode', 'metal', cell(r + 0.1, l * 0.23), (l * 0.385 - 3) * sign, y, z, 0xd88147);
      if (high) {
        add('terminal', 'metal', cell(3, 1.6), sign * (l / 2 - 2.5), y, z);
        add('ring', 'metal', cell(r + 0.12, 0.9), (l * 0.27 - 3) * sign, y, z);
        add('end', 'metal', cell(r + 0.1, 1.4), sign * (3.7 - l / 2), y, z, 0x535c65);
        add('plus', 'plastic', box(3, 0.7, 0.2), sign * (l * 0.385 - 3), y, z + r + 0.18);
        add('plus', 'plastic', box(0.7, 3, 0.2), sign * (l * 0.385 - 3), y, z + r + 0.19);
        add('minus', 'plastic', box(3, 0.7, 0.2), sign * (6 - l / 2), y, z + r + 0.1);
      }
    }
    add('strap', 'plastic', plate(6, w, h + 1.2, 0.6, high ? 0.4 : 0), -4, 0, h / 2 + 0.4, 0x101218);
    if (high) {
      // The two leads leave the holder through a two-pin plug on the strap.
      add('connector', 'plastic', box(6, 7, 4), -4, -9, h + 3, 0x181a1f);
      for (const sign of [-1, 1]) {
        const lead = new CubicBezierCurve3(
          new Vector3(-l / 2 + 1, sign * w / 5, h - 1),
          new Vector3(-l / 2 + 1, sign * w / 5, h + 11),
          new Vector3(-16, -9 + 3 * sign, h + 3),
          new Vector3(-6, -9 + 1.5 * sign, h + 3),
        );
        add('lead', 'plastic', new TubeGeometry(lead, 12, 0.81, 6), 0, 0, 0,
          sign > 0 ? 0xe02d19 : 0x121318);
      }
    }
    return pieces;
  },
};
