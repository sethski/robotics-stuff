import { assembly, box, disc, mm, plate } from '../geometry/machining';
import { mapBoard } from '../materials/silkscreen';
import type { PartDef, PartPiece } from './types';

export interface UnoParams {
  boardWidth: number;
  boardHeight: number;
  boardThickness: number;
}

export const uno: PartDef<UnoParams> = {
  id: 'uno-r3',
  label: 'Arduino Uno R3',
  defaultParams: {
    boardWidth: 0.0686,
    boardHeight: 0.0533,
    boardThickness: 0.0016,
  },
  massKg: 0.025,
  codeable: true,
  // ~68.6×53.3mm at 2.54mm pitch
  footprint: { cols: 27, rows: 21 },
  snaps: [{ id: 'mount', type: 'deck-mount', position: [0, 0, 0], normal: [0, 0, 1] }],
  pins: [],
  build(params, ctx): PartPiece[] {
    const { pieces, add } = assembly();
    const w = mm(params.boardWidth);
    const h = mm(params.boardHeight);
    const t = mm(params.boardThickness);
    const high = ctx.detail === 'high';
    const top = 6 + t;
    const black = 0x181c22;
    const brass = 0xffbd43;
    const board = mapBoard(plate(w, h, t, 2.8, high ? 0.2 : 0), 'uno');
    add('board', 'pcb', board, 0, 0, 6 + t / 2);
    for (const x of [4 - w / 2, w / 2 - 4]) {
      for (const y of [-h / 2 + 5.5, h / 2 - 5.5]) {
        add('standoff', 'metal', disc(2.25, 6, 6), x, y, 3, brass);
        if (high) {
          add('screw', 'metal', disc(1.9, 1, 8), x, y, top + 0.5);
          add('socket', 'plastic', disc(0.9, 0.25, 6), x, y, top + 1, black);
        }
      }
    }

    // USB Type B receptacle and barrel jack face the board's short edge.
    const port = -w / 2;
    const usb = plate(12, 11, 14, 1.8, high ? 0.45 : 0).rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
    add('usb', 'metal', usb, port + 5.5, 9, top + 5.5);
    add('socket', 'plastic', plate(10.2, 9, 0.4, 1.6).rotateX(Math.PI / 2)
      .rotateZ(Math.PI / 2), port - 1.6, 9, top + 5.5, 0x0c1018);
    add('insert', 'plastic', box(0.5, 5.5, 3.8), port - 1.9, 9, top + 5.5, 0xb5c5ce);
    add('power', 'plastic', box(13, 9, 8), port + 5.5, -12, top + 4, black);
    add('jack', 'plastic', disc(4.5, 11, ctx.segments).rotateY(Math.PI / 2),
      port + 3.5, -12, top + 6, black);

    // Long black DIP package, pin strips and the USB interface controller.
    add('mcu', 'plastic', plate(35, 8, 4.8, 0.7, high ? 0.48 : 0), 9, 14, top + 3, black);
    add('interface', 'plastic', plate(8, 8, 2, 0.4).rotateZ(Math.PI / 4), -8, -4, top + 1.4, black);
    for (const y of [-h / 2 + 2.5, h / 2 - 2.5]) {
      for (const start of [-15.5, 6.5]) {
        add('header', 'plastic', plate(20.4, 3.2, 8, 0.4), start + 8.89, y, top + 4, black);
        if (!high) continue;
        for (let i = 0; i < 8; i++) {
          const x = start + 2.54 * i;
          add('contact', 'metal', box(1.68, 1.68, 0.28), x, y, top + 8.05, brass);
          add('opening', 'plastic', box(1.15, 1.15, 0.25), x, y, top + 8.12, 0x070a0f);
        }
      }
    }
    if (high) {
      for (const sign of [-1, 1]) {
        add('retainer', 'plastic', box(2.6, 1.5, 0.3), port + 5, 9 + 2.4 * sign, top + 11, black);
        for (let i = 0; i < 14; i++) {
          add('pin', 'metal', box(1, 2.6, 2.8), 9 + (i - 6.5) * 2.54, 14 + 4.1 * sign, top + 1.4);
        }
        for (let i = 0; i < 10; i++) {
          const lead = box(0.46, 10, 0.9).translate((i - 4.5) * 0.72, 0, 0)
            .rotateZ(Math.PI / 4 * sign);
          add('lead', 'metal', lead, -8, -4, top + 0.45);
        }
      }
      add('key', 'metal', disc(1, 0.24), -5.5, 14, top + 5.4, 0x69717d);
      add('jack-rim', 'metal', disc(3.6, 0.6).rotateY(Math.PI / 2), port - 2.2, -12, top + 6);
      add('jack-hole', 'plastic', disc(2.9, 0.45).rotateY(Math.PI / 2), port - 2.5, -12, top + 6, 0x07080d);
      add('jack-pin', 'metal', disc(0.9, 0.4).rotateY(Math.PI / 2), port - 2.8, -12, top + 6);
      for (const y of [-15.8, -8.6]) {
        add('capacitor', 'metal', disc(3, 7, 16), -17.5, y, top + 3.5);
        add('insulator', 'plastic', disc(3.1, 1.6), -17.5, y, top + 0.8, black);
        add('vent', 'plastic', box(4, 0.38, 0.2), -17.5, y, top + 7, 0x424e5d);
      }
      for (let i = 0; i < 6; i++) {
        const x = 25.8 + 2.54 * (i % 2);
        const y = (Math.floor(i / 2) - 1) * 2.54;
        add('icsp', 'plastic', box(2.5, 2.5, 2.5), x, y, top + 1.25, black);
        add('icsp-pin', 'metal', box(0.78, 0.78, 5), x, y, top + 4.9, brass);
      }
      add('button', 'metal', box(6, 6, 2.5), -20, 19, top + 1.25);
      add('reset', 'accent', disc(2.1, 2), -20, 19, top + 3.4);
      add('crystal', 'metal', plate(8.5, 3.8, 2, 1.7, 0.3), -14, 6, top + 1.2);
      for (let i = 0; i < 8; i++) {
        const x = i * 4.3 - 10;
        add('pad', 'metal', box(2.8, 1.6, 0.6), x, -16, top + 0.3);
        add('resistor', 'plastic', box(1.7, 1.7, 1), x, -16, top + 0.65, i < 2 ? 0xff9828 : black);
      }
    }
    return pieces;
  },
};
