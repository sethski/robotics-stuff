import * as THREE from 'three';
import { assembly, box, disc, mm, plate, turned } from '../geometry/machining';
import { mapBoard } from '../materials/silkscreen';
import type { PartDef, PartPiece } from './types';

export const ULTRASONIC_TIP = [0, -0.009, 0.020] as const;

export interface UltrasonicParams {
  boardWidth: number;
  boardHeight: number;
  boardThickness: number;
  transducerRadius: number;
  holeRadius: number;
}

export const ultrasonic: PartDef<UltrasonicParams> = {
  id: 'hc-sr04',
  label: 'Ultrasonic Distance Sensor',
  defaultParams: {
    boardWidth: 0.045,
    boardHeight: 0.020,
    boardThickness: 0.0015,
    transducerRadius: 0.008,
    holeRadius: 0.001,
  },
  massKg: 0.0085,
  codeable: false,
  footprint: { cols: 18, rows: 8 },
  snaps: [{ id: 'mount', type: 'deck-mount', position: [0, 0, 0], normal: [0, 0, 1] }],
  pins: [
    { id: 'vcc', kind: 'power' },
    { id: 'trig', kind: 'digital' },
    { id: 'echo', kind: 'digital' },
    { id: 'gnd', kind: 'ground' },
  ],
  build(params, ctx): PartPiece[] {
    const { pieces, add } = assembly();
    const w = mm(params.boardWidth);
    const h = mm(params.boardHeight);
    const t = mm(params.boardThickness);
    const r = Math.min(mm(params.transducerRadius), w * 0.205);
    const high = ctx.detail === 'high';
    const sides = high ? 32 : 12;
    const tip = mm(ULTRASONIC_TIP[1]);
    const z = mm(ULTRASONIC_TIP[2]);

    const board = mapBoard(plate(w, h, t, 1.8, high ? 0.2 : 0), 'sonar');
    add('board', 'pcb', board.rotateX(Math.PI / 2), 0, 4, z);
    add('base', 'plastic', plate(w - 6, 12, 2, 2), 0, 2, 1, 0x171c24);
    for (const sign of [-1, 1]) {
      const x = w * 0.255 * sign;
      add('post', 'plastic', box(4, 5, z - h / 2), x, 4, (z - h / 2) / 2, 0x171c24);
      const can = turned([
        [r * 0.92, tip - 4 + t / 2], [r, tip - 3 + t / 2], [r, -0.7],
        [r - 0.65, 0], [r * 0.78, 0], [r * 0.74, -0.7], [r * 0.74, -1.3],
      ], sides).rotateX(Math.PI / 2);
      add('transducer', 'metal', can, x, tip, z);
      const diaphragm = new THREE.CircleGeometry(r * 0.75, sides).rotateX(Math.PI / 2);
      add('grille', 'mesh', diaphragm, x, tip + 1.1, z);

      if (high) {
        const collar = turned([[r, -1.2], [r + 0.32, -1], [r + 0.32, -0.2], [r, 0]], 20);
        add('lip', 'metal', collar.rotateX(Math.PI / 2), x, tip + 0.8, z, 0xc6ced6);
        for (let i = -8; i <= 8; i++) {
          const offset = i * r * 0.085;
          const chord = 2 * Math.sqrt((r * 0.74) ** 2 - offset ** 2);
          for (const angle of [-Math.PI / 4, Math.PI / 4]) {
            const strand = new THREE.PlaneGeometry(chord, 0.15).translate(0, offset, 0)
              .rotateZ(angle).rotateX(Math.PI / 2);
            add('strand', 'metal', strand, x, tip + 1, z, 0x8a9199);
          }
        }
        for (const edge of [-1, 1]) {
          const mountX = sign * (w / 2 - 2.2);
          const mountZ = z + edge * (h / 2 - 2.2);
          add('mount', 'metal', disc(mm(params.holeRadius) + 0.48, t + 0.4, 8)
            .rotateX(Math.PI / 2), mountX, 4, mountZ, 0xe8b147);
          add('socket', 'plastic', disc(mm(params.holeRadius), t + 0.5, 8)
            .rotateX(Math.PI / 2), mountX, 4, mountZ, 0x11131b);
        }
      }
    }
    if (high) {
      add('connector', 'plastic', box(11, 4, 4), 0, 4, 1.8, 0x171c24);
      for (const x of [-3.81, -1.27, 1.27, 3.81]) {
        add('pin', 'metal', box(0.85, 0.85, 9), x, 3.45, 7.6, 0xffb43a);
        add('solder', 'metal', disc(0.85, 0.9, 8).rotateX(Math.PI / 2), x, 3, z - h / 2 + 1.8);
      }
      add('crystal', 'metal', plate(7, 4, 2, 1.4, 0.35).rotateX(Math.PI / 2), 0, 5.6, z + 5);
      add('controller', 'plastic', box(10, 2, 4), 0, 5.6, z, 0x171c24);
    }
    return pieces;
  },
};
