import { Vector3 } from 'three';

const directions = {
  perspective: [0.85, 0.84, 1],
  // Tiny forward component keeps OrbitControls' azimuth stable at the pole.
  top: [0, 1, 0.00001],
  front: [1, 0, 0],
  side: [0, 0, 1],
} as const;

export type CameraView = keyof typeof directions;

export function homePose(view: CameraView) {
  const target = new Vector3(0, 0.033, 0);
  const position = new Vector3(...directions[view]).setLength(0.525).add(target);
  return { target, position };
}

/** Fit the workbench in portrait as well as landscape without changing orbit distance. */
export function fitZoom(width: number, height: number, zoom: number) {
  return Math.min(1, width / height) * zoom;
}
