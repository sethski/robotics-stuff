import { Box3, Vector3 } from 'three';
import { worldMatrix, worldPosition, worldQuaternion } from '../../src/design/transforms';
import { buildPart } from '../../src/geometry/buildPart';
import { getPart } from '../../src/parts/registry';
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
it('keeps the assembled deck components clear of one another at both detail levels', () => {
  const d = seedPlacedStarter();
  const deck = d.parts.filter(p => p.placement?.kind === 'grid');
  for (const detail of ['high', 'low'] as const) {
    const bounds = deck.map(part => {
      const box = new Box3();
      const { pieces } = buildPart(getPart(part.partId), undefined, detail);
      for (const { geometry } of pieces) {
        geometry.computeBoundingBox();
        box.union(geometry.boundingBox!);
        expect(geometry.attributes.color.count).toEqual(geometry.attributes.position.count);
      }
      return box.applyMatrix4(worldMatrix(d, part.instanceId));
    });
    bounds.forEach((box, i) => {
      for (let j = i + 1; j < bounds.length; j++) {
        const pair = [deck[i].partId, deck[j].partId].join(' and ');
        expect(box.intersectsBox(bounds[j]), pair).toBe(false);
      }
    });
  }
});
