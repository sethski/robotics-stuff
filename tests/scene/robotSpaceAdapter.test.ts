import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  ROBOT_RIDE_HEIGHT_M,
  ROBOT_SPACE_TO_WORLD_QUATERNION,
} from '../../src/scene/robotSpaceAdapter';
import { wheel } from '../../src/parts/wheel';
import { chassis } from '../../src/parts/chassis';

describe('robotSpaceAdapter', () => {
  it('maps part-space +Z onto world +Y', () => {
    const partUp = new THREE.Vector3(0, 0, 1).applyQuaternion(ROBOT_SPACE_TO_WORLD_QUATERNION);
    expect(partUp.distanceTo(new THREE.Vector3(0, 1, 0))).toBeLessThan(1e-6);
  });

  it('grounds every tyre at its snap elevation', () => {
    for (const snap of chassis.snaps.filter(s => s.type === 'wheel-shaft')) {
      expect(ROBOT_RIDE_HEIGHT_M + snap.position[2]).toBeCloseTo(wheel.defaultParams.radius);
    }
  });
});
