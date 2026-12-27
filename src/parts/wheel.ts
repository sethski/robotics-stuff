import { Matrix4 } from 'three';
import { assembly, box, disc, mm, turned } from '../geometry/machining';
import type { PartDef, PartPiece } from './types';

export interface WheelParams {
  radius: number;
  width: number;
  hubRadius: number;
}

export const wheel: PartDef<WheelParams> = {
  id: 'wheel-65',
  label: '65mm Wheel',
  defaultParams: { radius: 0.0325, width: 0.026, hubRadius: 0.010 },
  massKg: 0.033,
  codeable: false,
  footprint: { cols: 0, rows: 0 },
  snaps: [{ id: 'shaft', type: 'wheel-shaft', position: [0, 0, 0], normal: [0, 0, 1] }],
  pins: [],
  build(params, ctx): PartPiece[] {
    const { add, rotatingGroups } = assembly();
    const r = mm(params.radius);
    const w = mm(params.width) / 2;
    const rim = r * 0.67;
    const hub = Math.min(mm(params.hubRadius) * 0.77, rim * 0.6);
    const high = ctx.detail === 'high';
    const sides = high ? 20 : 12;
    const crown = high ? r - 1.7 : r;
    add('tyre', 'rubber', turned([
      [rim, -w], [crown, -w + 1.7], [crown, w - 1.7], [rim, w], [rim, -w],
    ], sides));

    if (high) {
      for (let i = 0; i < 24; i++) {
        const lug = box(3, r * 0.165, 2 * w - 3);
        // Raked, alternating lugs leave a deep break in the silhouette.
        lug.applyMatrix4(new Matrix4().makeShear(0, 0, 0, 0, 0, i % 2 === 0 ? 0.11 : -0.11));
        lug.translate(r - 1.75, 0, 0).rotateZ(i * Math.PI / 12);
        add('lug', 'rubber', lug, 0, 0, 0, 0xeeeeee);
      }
    }

    const yellow = 0xffa600;
    add('rim', 'plastic', turned([
      [rim - 3, -w + 1], [rim + 0.4, -w + 1], [rim + 0.2, w + 0.45],
      [rim - 3, w + 0.45],
    ], sides), 0, 0, 0, yellow);
    // Darker moulding inside the rim keeps the spoke gaps readable when lit from above.
    add('barrel', 'plastic', turned([
      [rim - 3, w + 0.45], [rim - 3, -w + 1],
    ], sides), 0, 0, 0, 0x8e520b);
    for (let i = 0; i < 5; i++) {
      const spoke = box(rim - hub, 4.5, 2 * w - 6)
        .translate((rim + hub) / 2 - 1, 0, 0).rotateZ(i * 2 * Math.PI / 5);
      add('spoke', 'plastic', spoke, 0, 0, 0, yellow);
    }
    add('hub', 'plastic', disc(hub, w * 2, high ? 16 : 8), 0, 0, 0, yellow);
    add('hex', 'metal', disc(hub * 0.6, 2, 6), 0, 0, w + 0.8);
    add('axle', 'metal', disc(hub * 0.31, 0.4, 6), 0, 0, w + 1.9, 0x3a4046);
    return rotatingGroups();
  },
};
