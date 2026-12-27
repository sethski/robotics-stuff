import * as THREE from 'three';
import { UNO_HEADERS, UNO_HEIGHT, UNO_PITCH, UNO_WIDTH } from '../geometry/unoLayout';

// Two boards share one generated texture and one shader. The surrounding
// margin keeps mipmapped traces away from neighbouring circuitry.
const BOARDS = {
  uno: { x: 10, y: 10, w: 1004, h: 690, width: UNO_WIDTH, height: UNO_HEIGHT },
  sonar: { x: 10, y: 720, w: 630, h: 280, width: 45, height: 20 },
};

export function mapBoard(geometry: THREE.BufferGeometry, id: keyof typeof BOARDS) {
  const { x, y, w, h } = BOARDS[id];
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox!;
  const size = bounds.getSize(new THREE.Vector3());
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    if (normal.getZ(i) < 0.99) {
      uv.setXY(i, 0.9, 0.1);
      continue;
    }
    const u = (position.getX(i) - bounds.min.x) / size.x;
    const v = (position.getY(i) - bounds.min.y) / size.y;
    uv.setXY(i, (x + u * w) / 1024, 1 - (y + (1 - v) * h) / 1024);
  }
  return geometry;
}

function printBoard(c: CanvasRenderingContext2D, id: keyof typeof BOARDS) {
  const { x, y, w, h, width, height } = BOARDS[id];
  c.save();
  c.translate(x, y);
  c.scale(w / width, h / height);
  c.beginPath();
  c.rect(0, 0, width, height);
  c.clip();
  c.fillStyle = id === 'uno' ? '#007792' : '#06629d';
  c.fillRect(0, 0, width, height);
  c.strokeStyle = '#4badd166';
  c.lineWidth = 0.17;
  for (let i = 0; i < 42; i++) {
    const start = (i * 2.54) % width;
    const end = i % 2 ? height * 0.56 : height * 0.42;
    const direction = i % 3 ? 1 : -1;
    c.beginPath();
    c.moveTo(start, i % 2 ? height : 0);
    c.lineTo(start, end + direction * 8);
    c.lineTo(start + 6, end + direction * 2);
    c.lineTo(start + 6, end);
    c.stroke();
    c.fillStyle = '#155773';
    c.fillRect(start + 5.7, end - 0.3, 0.6, 0.6);
  }

  c.strokeStyle = '#b9ebf0';
  c.fillStyle = '#efffff';
  c.lineWidth = 0.21;
  c.textAlign = 'center';
  if (id === 'uno') {
    c.strokeRect(27.4, 31.1, 37.8, 11.6);
    c.strokeRect(15.9, 14.6, 8, 8);
    c.strokeRect(1, 8.5, 10, 13.3);
    c.font = 'bold 1.42px monospace';
    for (const { start, labels, top } of UNO_HEADERS) {
      labels.forEach((pin, i) => {
        c.save();
        c.translate(start + i * UNO_PITCH, top ? 6.7 : height - 6.5);
        c.rotate(-Math.PI / 2);
        const label = pin.replace(/^D/, '');
        const pwm = ['D3', 'D5', 'D6', 'D9', 'D10', 'D11'].includes(pin);
        c.fillText(pwm ? '~' + label : label, 0, 0.5);
        c.restore();
      });
    }
    c.save();
    c.translate(44.5, 20.6);
    c.rotate(Math.PI);
    c.lineWidth = 0.45;
    c.beginPath();
    c.roundRect(-10, -4, 20, 8, 1.6);
    c.stroke();
    c.font = 'bold 5.2px sans-serif';
    c.fillText('UNO', 0, 1.8);
    c.font = 'bold 1.4px monospace';
    c.fillText('R3    •    16 MHz', 0, -5.5);
    c.restore();
    c.font = 'bold 1.45px monospace';
    c.fillText('DIGITAL   PWM ~', 47.5, 10.5);
    c.fillText('POWER', 36.8, 44.6);
    c.fillText('ANALOG IN', 57, 44.6);
    c.fillText('TX', 25.1, 17.3);
    c.fillText('RX', 25.1, 19.5);
    c.fillText('ON', 61.9, 17.3);
  } else {
    c.font = 'bold 1.7px monospace';
    c.fillText('HC-SR04', width / 2, 3.3);
    c.fillText('T', 5.1, 18.4);
    c.fillText('R', width - 5.1, 18.4);
    c.font = 'bold 1.02px monospace';
    for (const [i, pin] of ['Vcc', 'Trig', 'Echo', 'Gnd'].entries()) {
      c.save();
      c.translate(width / 2 + (i - 1.5) * 2.54, 15.2);
      c.rotate(-Math.PI / 2);
      c.fillText(pin, 0, 0.35);
      c.restore();
    }
  }
  c.restore();
}

let atlas: THREE.CanvasTexture | undefined;

export function silkscreen() {
  if (typeof CanvasRenderingContext2D === 'undefined') return null;
  if (atlas) return atlas;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  if (!c) return null;
  c.fillStyle = '#006998';
  c.fillRect(0, 0, 1024, 1024);
  printBoard(c, 'uno');
  printBoard(c, 'sonar');
  atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  return atlas;
}
