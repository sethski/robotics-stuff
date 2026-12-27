import { useFrame } from '@react-three/fiber';
import type { RefObject } from 'react';
import { Vector3 } from 'three';

const axes = [
  { label: 'X', color: '#d94844', vector: new Vector3(1, 0, 0) },
  { label: 'Y', color: '#138a62', vector: new Vector3(0, 0, -1) },
  { label: 'Z', color: '#356ebc', vector: new Vector3(0, 1, 0) },
];

/** Reuse the on-demand frame instead of a second scene or animation loop. */
export function Compass({ target }: { target: RefObject<HTMLCanvasElement | null> }) {
  useFrame(({ camera }) => {
    const ctx = target.current?.getContext('2d');
    if (!ctx) return;
    const inverse = camera.quaternion.clone().invert();
    ctx.setTransform(2, 0, 0, 2, 88, 88);
    ctx.clearRect(-44, -44, 88, 88);
    ctx.lineCap = 'round';
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const projected = axes.map((axis) => ({
      ...axis,
      dir: axis.vector.clone().applyQuaternion(inverse),
    }));
    projected.sort((a, b) => a.dir.z - b.dir.z);
    for (const { dir, label, color } of projected) {
      const x = dir.x * 33,
        y = -dir.y * 33;
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(label, x, y + 0.5);
    }
  });
  return null;
}
