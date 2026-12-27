import {
  BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, SphereGeometry,
  TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { worldMatrix } from '../design/transforms';
import type { BoardPinId, PlacedPart, RobotDesign } from '../design/types';
import { visibleParts } from './interaction';

const mm = (x: number, y: number, z: number) => new Vector3(x, y, z).multiplyScalar(0.001);

// Match the two eight-socket strips on each side of the procedural Uno.
// D0 starts at the right edge. A0…A5 occupy the last six analog sockets.
function header(board: PlacedPart, pin: BoardPinId) {
  const analog = pin.startsWith('A');
  const n = Number(pin.slice(1));
  const index = analog ? 10 + n : 15 - n;
  const x = (index < 8 ? -15.5 : 6.5) + (index % 8) * 2.54;
  const y = (board.params.boardHeight ?? 0.0533) * 500 - 2.5;
  const z = 14 + (board.params.boardThickness ?? 0.0016) * 1000;
  return mm(x, analog ? -y : y, z);
}

type Terminal = { at: Vector3; color: number; rise: number };

// Part-local signal terminals only. PWM stops at a floating driver marker,
// intentionally clear of the motor contacts. No simulated power wiring.
const terminals: Record<string, Record<string, Terminal>> = {
  'hc-sr04': {
    trig: { at: mm(-1.27, 3.45, 7), color: 0xff681b, rise: 37 },
    echo: { at: mm(1.27, 3.45, 7), color: 0xffba16, rise: 41 },
  },
  'ir-line-pair': {
    left: { at: mm(1.27, -4.5, 6.5), color: 0x05cfad, rise: 48 },
    right: { at: mm(-1.27, -4.5, 6.5), color: 0x108dff, rise: 44 },
  },
  'dc-motor': {
    pwm: { at: mm(0, 0, 30), color: 0xad64ff, rise: 46 },
  },
};

export function signalRoutes(design: RobotDesign) {
  const parts = visibleParts(design);
  const board = parts.find((p) => p.partId === 'uno-r3');
  if (!board) return [];
  const uno = worldMatrix(design, board.instanceId);
  return parts.flatMap((part) => {
    const ports = terminals[part.partId];
    if (!ports) return [];
    const transform = worldMatrix(design, part.instanceId);
    return Object.entries(ports).flatMap(([id, terminal]) => {
      const pin = part.pinMap[id];
      if (!pin || pin === 'GND' || pin === '5V') return [];
      const start = header(board, pin).applyMatrix4(uno);
      const end = terminal.at.clone().applyMatrix4(transform);
      const crest = start.clone().lerp(end, 0.5);
      crest.z = start.z + (terminal.rise - 16) / 1000;
      const approach = terminal.at.clone();
      if (part.partId === 'hc-sr04') approach.y += 0.006;
      approach.z += part.partId === 'ir-line-pair' ? 0.028 : 0.009;
      const curve = new CatmullRomCurve3([
        start, start.clone().add(mm(0, 0, 8)), crest, approach.applyMatrix4(transform), end,
      ]);
      return [{ pin, curve, color: terminal.color, driver: id === 'pwm' }];
    });
  });
}

/** Bake the whole overlay into one draw call when the connections change. */
export function signalGeometry(design: RobotDesign) {
  const pieces: BufferGeometry[] = [];
  function add(geometry: BufferGeometry, tint: number) {
    const colors = new Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3);
    const color = new Color(tint);
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, color.r, color.g, color.b);
    geometry.setAttribute('color', colors);
    pieces.push(geometry);
  }
  for (const { curve, color, driver } of signalRoutes(design)) {
    add(new TubeGeometry(curve, 36, 0.0008, 7), color);
    const end = curve.getPoint(1);
    if (driver) add(new TorusGeometry(0.004, 0.00085, 6, 24).translate(end.x, end.y, end.z), color);
    add(new SphereGeometry(0.0012, 8, 6).translate(end.x, end.y, end.z), color);
  }
  return pieces.length ? mergeGeometries(pieces) : null;
}
