import { CircleGeometry, SphereGeometry } from 'three';
import { assembly, box, disc, mm, plate } from '../geometry/machining';
import type { MountSurface, PartDef, PartPiece } from './types';

export interface ChassisParams {
  length: number;
  width: number;
  thickness: number;
  pitch: number;
}

const DEFAULTS: ChassisParams = {
  length: 0.16,
  width: 0.10,
  thickness: 0.003,
  pitch: 0.00254,
};

export const AXLE_HEIGHT = 0.014;

function mountGrid(params: ChassisParams): MountSurface {
  const cols = Math.floor((params.length - 0.004) / params.pitch);
  const rows = Math.floor((params.width - 0.004) / params.pitch);
  return {
    id: 'deck',
    origin: [-(cols - 1) * params.pitch / 2, -(rows - 1) * params.pitch / 2, params.thickness],
    normal: [0, 0, 1],
    uAxis: [1, 0, 0],
    pitch: params.pitch,
    cols,
    rows,
  };
}

export const chassis: PartDef<ChassisParams> = {
  id: 'chassis-2wd',
  label: '2WD Chassis Plate',
  defaultParams: DEFAULTS,
  massKg: 0.085,
  codeable: false,
  footprint: { cols: 0, rows: 0 },
  snaps: [
    // +X is forward, +Y is left. Wheel centres clear the edge of the deck.
    { id: 'wheel-fl', type: 'wheel-shaft', position: [0.042, 0.065, AXLE_HEIGHT], normal: [0, 1, 0] },
    { id: 'wheel-fr', type: 'wheel-shaft', position: [0.042, -0.065, AXLE_HEIGHT], normal: [0, -1, 0] },
    { id: 'wheel-rl', type: 'wheel-shaft', position: [-0.03175, 0.065, AXLE_HEIGHT], normal: [0, 1, 0] },
    { id: 'wheel-rr', type: 'wheel-shaft', position: [-0.03175, -0.065, AXLE_HEIGHT], normal: [0, -1, 0] },
  ],
  pins: [],
  surfaces: [mountGrid(DEFAULTS)],
  build(params, ctx): PartPiece[] {
    const { pieces, add } = assembly();
    const l = mm(params.length);
    const w = mm(params.width);
    const h = mm(params.thickness);
    const high = ctx.detail === 'high';
    const corner = Math.min(10, w * 0.1);
    add('deck', 'metal', plate(l, w, h, corner, high ? 0.55 : 0), 0, 0, h / 2, 0x485364);
    add('skirt', 'plastic', plate(l - 3, w - 3, 3.5, corner), 0, 0, -1.75, 0x191e27);
    add('base', 'metal', plate(l - 6, w - 6, 1, corner), 0, 0, -4, 0x7f8b94);

    // Free rolling front ball supports the nose at the same ground plane as the wheels.
    const caster = l * 0.32;
    add('race', 'metal', disc(9, 4), caster, 0, -6, 0x718091);
    add('caster', 'metal', new SphereGeometry(7, high ? 10 : 6, 5), caster, 0, -11.5);

    if (high) {
      for (const side of [-1, 1]) {
        const rail = side * (w / 2 - 9);
        for (const x of [-l / 2 + 10, l * 0.018, l / 2 - 10]) {
          add('screw', 'metal', disc(2.6, 1, 6), x, rail, h + 0.5);
          add('socket', 'plastic', new CircleGeometry(1.3, 6), x, rail, h + 1.05, 0x15191e);
        }
        for (let i = 0; i < 6; i++) {
          const slot = box(l * 0.021, w * 0.118, 0.16).rotateZ(-0.35 * side);
          add('slot', 'plastic', slot, l * (0.092 + i * 0.044), rail + 1.2 * -side, h, 0x0d131b);
        }
      }
    }
    return pieces;
  },
};
