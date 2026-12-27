import { ExtrudeGeometry, Shape, Vector2 } from 'three';
import { UNO_HEADERS, UNO_HEIGHT, UNO_PITCH, UNO_WIDTH } from '../geometry/unoLayout';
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
    boardWidth: UNO_WIDTH / 1000,
    boardHeight: UNO_HEIGHT / 1000,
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

    // The stepped right edge leaves room for the off-axis mounting screws.
    const outline = new Shape([
      [1, 0], [w - 3.54, 0], [w - 2.54, 1], [w - 2.54, 2.54], [w, 5.08],
      [w, h - 15.5], [w - 2.54, h - 13], [w - 2.54, h - 1.52], [w - 4.06, h],
      [1, h], [0, h - 1], [0, 1],
    ].map(([x, y]) => new Vector2(x, y)));
    const board = new ExtrudeGeometry(outline, { depth: t, bevelEnabled: false });
    // Model the remaining components in the PCB drawing's lower-left frame.
    const place: typeof add = (name, material, geometry, x = 0, y = 0, z = 0, tint) =>
      add(name, material, geometry, x - w / 2, y - h / 2, z, tint);
    place('board', 'pcb', mapBoard(board, 'uno'), 0, 0, 6);
    for (const [x, y] of [[15.24, h - 2.54], [13.97, 2.54], [w - 2.54, 35.56], [w - 2.54, 7.62]]) {
      place('standoff', 'metal', disc(2.25, 6, 6), x, y, 3, brass);
      if (high) {
        place('screw', 'metal', disc(1.9, 1, 8), x, y, top + 0.5);
        place('socket', 'plastic', disc(0.9, 0.25, 6), x, y, top + 1, black);
      }
    }

    const usb = plate(12, 11, 16.5, 1.8, high ? 0.45 : 0).rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
    place('usb', 'metal', usb, 1.5, 38.1, top + 5.5);
    place('socket', 'plastic', plate(10.2, 9, 0.4, 1.6).rotateX(Math.PI / 2)
      .rotateZ(Math.PI / 2), -6.85, 38.1, top + 5.5, 0x0c1018);
    place('insert', 'plastic', box(0.5, 5.5, 3.8), -7.15, 38.1, top + 5.5, 0xb5c5ce);
    place('power', 'plastic', box(13, 9, 8), 5.5, 8.38, top + 4, black);
    place('jack', 'plastic', disc(4.5, 11, ctx.segments).rotateY(Math.PI / 2), 3.5, 8.38, top + 6, black);

    // ATmega328P in a DIP socket, with a separate ATmega16U2 USB bridge.
    place('mcu', 'plastic', plate(35, 8, 4.8, 0.7, high ? 0.48 : 0), 46.355, 16.383, top + 3, black);
    place('interface', 'plastic', plate(6, 6, 2, 0.4), 19.94, 34.67, top + 1.4, black);
    for (const { top: digital, start, labels } of UNO_HEADERS) {
      const y = digital ? h - UNO_PITCH : UNO_PITCH;
      const length = labels.length * UNO_PITCH;
      place('header', 'plastic', plate(length, 2.8, 8, 0.4), start + (length - UNO_PITCH) / 2, y, top + 4, black);
      if (!high) continue;
      for (let i = 0; i < labels.length; i++) {
        const x = start + UNO_PITCH * i;
        place('contact', 'metal', box(1.68, 1.68, 0.28), x, y, top + 8.05, brass);
        place('opening', 'plastic', box(1.15, 1.15, 0.25), x, y, top + 8.12, 0x070a0f);
      }
    }
    if (high) {
      for (const sign of [-1, 1]) {
        place('retainer', 'plastic', box(2.6, 1.5, 0.3), 1.5, 38.1 + 2.4 * sign, top + 11, black);
        for (let i = 0; i < 14; i++) {
          place('pin', 'metal', box(1, 2.6, 2.8), 46.355 + (i - 6.5) * UNO_PITCH, 16.383 + 4.1 * sign, top + 1.4);
        }
        for (let i = 0; i < 8; i++) {
          const lead = box(0.38, 7.2, 0.9).translate((i - 3.5) * 0.69, 0, 0);
          place('lead', 'metal', lead.rotateZ(sign === 1 ? 0 : Math.PI / 2), 19.94, 34.67, top + 0.45);
        }
      }
      place('key', 'metal', disc(1, 0.24), 31, 16.383, top + 5.4, 0x69717d);
      place('jack-rim', 'metal', disc(3.6, 0.6).rotateY(Math.PI / 2), -2.2, 8.38, top + 6);
      place('jack-hole', 'plastic', disc(2.9, 0.45).rotateY(Math.PI / 2), -2.5, 8.38, top + 6, 0x07080d);
      place('jack-pin', 'metal', disc(0.9, 0.4).rotateY(Math.PI / 2), -2.8, 8.38, top + 6);
      for (const x of [18.415, 25.527]) {
        place('capacitor', 'metal', disc(3, 7, 16), x, 9.144, top + 3.5);
        place('insulator', 'plastic', disc(3.1, 1.6), x, 9.144, top + 0.8, black);
        place('vent', 'plastic', box(4, 0.38, 0.2), x, 9.144, top + 7, 0x424e5d);
      }
      for (let i = 0; i < 6; i++) {
        const a = UNO_PITCH * (i % 2 - 0.5);
        const b = UNO_PITCH * (Math.floor(i / 2) - 1);
        for (const [x, y] of [[64.897 + a, 27.94 + b], [18.288 + b, 46.228 + a]]) {
          place('icsp', 'plastic', box(2.5, 2.5, 2.5), x, y, top + 1.25, black);
          place('icsp-pin', 'metal', box(0.78, 0.78, 5), x, y, top + 4.9, brass);
        }
      }
      place('button', 'metal', box(6, 6, 2.5), 6.35, 49.4, top + 1.25);
      place('reset', 'accent', disc(2.1, 2), 6.35, 49.4, top + 3.4);
      place('crystal', 'metal', plate(9, 3.8, 2, 1.7, 0.3), 18.92, 26.16, top + 1.2);
      place('regulator', 'plastic', box(5.3, 6.6, 2), 7.75, 17.4, top + 1, black);
      for (const [x, y, tint] of [
        [27.94, 42.16, 0xff9828], [27.94, 36.58, 0xff9828], [27.94, 34.29, 0xff9828],
        [58.42, 36.58, 0x60e94c], [18.42, 15.37], [25.53, 15.37], [41.27, 22.73],
        [27.94, 31.5], [16, 29.59], [22.23, 29.59], [58.42, 33.78], [19.05, 20.32],
      ]) {
        place('pad', 'metal', box(2.8, 1.6, 0.6), x, y, top + 0.3);
        place('component', 'plastic', box(1.7, 1.7, 1), x, y, top + 0.65, tint ?? black);
      }
    }
    return pieces;
  },
};
