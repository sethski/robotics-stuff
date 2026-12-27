import { assembly, box, disc, mm, plate } from '../geometry/machining';
import type { PartDef, PartPiece } from './types';

export interface MotorParams {
  bodyRadius: number;
  bodyLength: number;
  shaftRadius: number;
  shaftLength: number;
}

/**
 * Deck-mounted gearmotor. Mechanical shaft→wheel coupling stays on the chassis
 * wheel-shaft snaps for MVP; this part exists so Build can assign PWM pins.
 */
export const motor: PartDef<MotorParams> = {
  id: 'dc-motor',
  label: 'DC Gearmotor',
  defaultParams: {
    bodyRadius: 0.012,
    bodyLength: 0.025,
    shaftRadius: 0.0015,
    shaftLength: 0.01,
  },
  massKg: 0.04,
  codeable: false,
  footprint: { cols: 10, rows: 8 },
  snaps: [{ id: 'mount', type: 'deck-mount', position: [0, 0, 0], normal: [0, 0, 1] }],
  pins: [
    { id: 'pwm', kind: 'pwm' },
    { id: 'vcc', kind: 'power' },
    { id: 'gnd', kind: 'ground' },
  ],
  build(params, ctx): PartPiece[] {
    const { pieces, add } = assembly();
    const length = mm(params.bodyLength);
    const r = mm(params.bodyRadius);
    const shaft = mm(params.shaftLength);
    const high = ctx.detail === 'high';
    const z = r - 1;
    const yellow = 0xffb900;

    add('gearbox', 'plastic', plate(length * 0.7, 19, 2 * z, 2, high ? 1 : 0),
      length * 0.15, 0, z, yellow);
    add('motor', 'metal', disc(r * 0.72, length * 0.25, ctx.segments).rotateY(Math.PI / 2),
      length * -0.32, 0, z);
    add('shaft', 'plastic', disc(mm(params.shaftRadius) * 1.65, shaft, 10).rotateX(-Math.PI / 2),
      0, 9.5 + shaft / 2, z, 0xf1ede2);

    if (high) {
      const end = -length * 0.395;
      add('backplate', 'metal', disc(r * 0.56, 0.5, 20).rotateY(Math.PI / 2),
        end, 0, z, 0x5d656d);
      add('bushing', 'metal', disc(3.2, 1.4).rotateY(Math.PI / 2), end - 0.4, 0, z, 0xc8b183);
      add('spindle', 'metal', disc(1.6, 1.5).rotateY(Math.PI / 2), end - 0.7, 0, z);
      for (let i = 0; i < 8; i++) {
        const vent = box(0.25, 1.3, 2.4).translate(0, 5.1, 0).rotateX(i * Math.PI / 4);
        add('vent', 'plastic', vent, end - 0.29, 0, z, 0x1a2028);
      }
      add('cover', 'plastic', plate(length * 0.62, 17, 1.1, 2), length * 0.15, 0, z * 2, 0xffcd20);
      add('seam', 'plastic', plate(length * 0.705, 19.1, 0.5, 2), length * 0.15, 0, 5, 0xb96908);
      add('bearing', 'metal', disc(5, 1.5).rotateX(Math.PI / 2), 0, 10, z, 0x666b72);
      for (const side of [-1, 1]) {
        add('bolt', 'metal', disc(1.55, 0.8, 6), 7, side * 5.6, z * 2 + 0.7);
        add('lug', 'metal', box(2.3, 1.4, 5), -length * 0.39, side * 4, z * 1.72, 0xffbb55);
      }
      for (const x of [0, 2.4, 4.8]) {
        add('rib', 'plastic', box(1, 10, 1), x, 0, z * 2 + 0.9, yellow);
      }
    }
    return pieces;
  },
};
