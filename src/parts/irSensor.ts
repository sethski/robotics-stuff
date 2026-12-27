import { assembly, box, disc, mm, plate } from '../geometry/machining';
import type { PartDef, PartPiece } from './types';

export const LEFT_EYE = [0.010, -0.011, 0] as const;
export const RIGHT_EYE = [-0.010, -0.011, 0] as const;

export interface IrSensorParams {
  boardWidth: number;
  boardHeight: number;
  boardThickness: number;
}

export const irSensor: PartDef<IrSensorParams> = {
  id: 'ir-line-pair',
  label: 'IR Line Sensor Pair',
  defaultParams: {
    boardWidth: 0.04,
    boardHeight: 0.012,
    boardThickness: 0.0015,
  },
  massKg: 0.006,
  codeable: false,
  footprint: { cols: 16, rows: 5 },
  snaps: [{ id: 'mount', type: 'deck-mount', position: [0, 0, 0], normal: [0, 0, 1] }],
  pins: [
    { id: 'left', kind: 'analog' },
    { id: 'right', kind: 'analog' },
    { id: 'vcc', kind: 'power' },
    { id: 'gnd', kind: 'ground' },
  ],
  build(params, ctx): PartPiece[] {
    const { pieces, add } = assembly();
    const w = mm(params.boardWidth);
    const h = mm(params.boardHeight);
    const t = mm(params.boardThickness);
    add('board', 'plastic', plate(w, h, t, 1.4), 0, -5, t / 2, 0x006387);
    for (const eye of [LEFT_EYE, RIGHT_EYE]) {
      const x = mm(eye[0]);
      const y = mm(eye[1]);
      add('detector', 'plastic', plate(8, 3.4, 18, 0.6), x, y, -6, 0x181e22);
      // At the default axle height these faces ride 5 mm above the ground.
      add('emitter', 'metal', box(2.6, 2.6, 1.5), x - 1.7, y, -15.75, 0x9fa3ba);
      add('receiver', 'metal', box(2.6, 2.6, 1.5), x + 1.7, y, -15.75, 0x37334a);
      add('chip', 'plastic', box(6, 4, 2), x, -4, t + 1, 0x19202a);
      add('indicator', 'accent', disc(1.4, 2, ctx.segments), x, y, 3.7);
      if (ctx.detail === 'high') {
        for (const offset of [-2, 0, 2]) {
          add('contact', 'metal', box(0.8, 5, 1.2), x + offset, -4, t + 0.4);
        }
        add('post', 'metal', disc(1.5, 1, 6), x * 1.65, -5, t + 0.5);
      }
    }
    add('plug', 'plastic', box(10.5, 4, 3.5), 0, -4.5, t + 1.75, 0x161821);
    for (const x of [-3.81, -1.27, 1.27, 3.81]) {
      add('pin', 'metal', box(0.8, 0.8, 3), x, -4.5, t + 4.7, 0xffbf56);
    }
    return pieces;
  },
};
