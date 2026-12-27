import * as THREE from 'three';

// Two boards share one generated texture and one shader. The surrounding
// margin keeps mipmapped traces away from neighbouring circuitry.
const BOARDS = {
  uno: { x: 10, y: 10, w: 1004, h: 690, width: 68.6, height: 53.3 },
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
  c.fillStyle = id === 'uno' ? '#007eab' : '#06629d';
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
    c.strokeRect(24, 6.8, 38, 12);
    c.strokeRect(20, 25, 12, 12);
    c.strokeRect(2, 11, 16, 14);
    c.font = 'bold 1.4px monospace';
    for (let i = 0; i < 18; i++) {
      c.fillText(String(i), 62 - 2.54 * i, 5.7);
    }
    c.save();
    c.translate(46, 31);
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
    c.fillText('POWER', 29, 46.7);
    c.fillText('ANALOG IN', 55, 46.7);
    c.fillText('TX  RX', 20, 18);
  } else {
    c.font = 'bold 1.7px monospace';
    c.fillText('HC-SR04', width / 2, 3.3);
    c.font = 'bold 1.1px monospace';
    c.fillText('TRIG ECHO', width / 2, 17.8);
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
