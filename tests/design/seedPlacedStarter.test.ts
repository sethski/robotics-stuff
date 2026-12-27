import { describe, expect, it } from 'vitest';
import { seedPlacedStarter } from '../../src/design/seedPlacedStarter';

describe('seedPlacedStarter', () => {
  it('does not throw and places all BOM parts', () => {
    const d = seedPlacedStarter();
    expect(d.parts).toHaveLength(9);
    const unplaced = d.parts.filter((p) => p.placement === null);
    expect(unplaced).toHaveLength(1);
    expect(unplaced[0].partId).toBe('chassis-2wd');
  });

  it('assigns distinct PWM pins to both motors', () => {
    const d = seedPlacedStarter();
    const pwms = d.parts.filter((p) => p.partId === 'dc-motor').map((p) => p.pinMap.pwm);
    expect(pwms).toHaveLength(2);
    expect(pwms[0]).not.toBe(pwms[1]);
  });
});

import { Vector3 } from 'three';
import { worldPosition, worldQuaternion } from '../../src/design/transforms';

it('pairs outward facing motors and wheels on the rear axle and aims the sensors forward', () => {
  const d = seedPlacedStarter();
  expect(d.selectedInstanceId).toBeNull();
  const byId = (id: string) => d.parts.filter((part) => part.partId === id);
  byId('wheel-65').forEach((wheel, i) => {
    const motor = byId('dc-motor')[i];
    const hub = worldPosition(d, wheel.instanceId);
    const shaft = worldPosition(d, motor.instanceId);
    const direction = new Vector3(0, 1, 0).applyQuaternion(worldQuaternion(d, motor.instanceId));
    expect(hub.x).toBeCloseTo(shaft.x, 6);
    expect(hub.x).toBeLessThan(0);
    expect(Math.sign(hub.y)).toBe(i === 0 ? 1 : -1);
    expect(direction.y).toBeCloseTo(Math.sign(hub.y));
  });
  for (const sensor of [...byId('hc-sr04'), ...byId('ir-line-pair')]) {
    const forward = new Vector3(0, -1, 0).applyQuaternion(worldQuaternion(d, sensor.instanceId));
    expect(forward.x).toBeCloseTo(1);
    expect(worldPosition(d, sensor.instanceId).x).toBeGreaterThan(0.05);
  }
});
