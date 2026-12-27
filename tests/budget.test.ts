import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { seedPlacedStarter } from '../src/design/seedPlacedStarter';
import { signalGeometry } from '../src/scene/signals';
import { buildPart } from '../src/geometry/buildPart';
import { battery } from '../src/parts/battery';
import { chassis } from '../src/parts/chassis';
import { irSensor } from '../src/parts/irSensor';
import { motor } from '../src/parts/motor';
import { ultrasonic } from '../src/parts/ultrasonic';
import { uno } from '../src/parts/uno';
import { wheel } from '../src/parts/wheel';

function referenceRobot() {
  const parts = [
    buildPart(chassis),
    buildPart(uno),
    buildPart(motor),
    buildPart(motor),
    buildPart(wheel),
    buildPart(wheel),
    buildPart(irSensor),
    buildPart(ultrasonic),
    buildPart(battery),
  ];
  const overlay = signalGeometry(seedPlacedStarter())!;
  const signals = (overlay.index?.count ?? overlay.attributes.position.count) / 3;
  overlay.dispose();
  return {
    triangleCount: signals + parts.reduce((sum, p) => sum + p.triangleCount, 0),
    drawCalls: 1 + parts.reduce((sum, p) => sum + p.drawCalls, 0),
  };
}

describe('performance budget', () => {
  it('keeps the reference robot with signal paths under 15000 triangles', () => {
    expect(referenceRobot().triangleCount).toBeLessThan(15_000);
  });

  it('keeps the reference robot with signal paths under 40 draw calls', () => {
    expect(referenceRobot().drawCalls).toBeLessThan(40);
  });
});

describe('zero asset bytes', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };

  it('does not depend on model loaders or CSG libraries', () => {
    for (const banned of ['three-bvh-csg', 'draco3d', 'meshoptimizer', '@google/model-viewer']) {
      expect(deps).not.toHaveProperty(banned);
    }
  });
});
