import { describe, expect, it } from 'vitest';
import { reassignPin } from '../../src/design/pins';
import { seedPlacedStarter } from '../../src/design/seedPlacedStarter';
import { worldMatrix } from '../../src/design/transforms';
import { signalGeometry, signalRoutes } from '../../src/scene/signals';

describe('virtual signal overlay', () => {
  it('combines only mapped signal pins and marks both virtual motor drivers', () => {
    const design = seedPlacedStarter();
    const paths = signalRoutes(design);
    expect(paths.map((p) => p.pin).sort()).toEqual(['A0', 'A1', 'D2', 'D3', 'D4', 'D5']);
    expect(paths.filter((p) => p.driver).map((p) => p.pin)).toEqual(['D3', 'D5']);
    const mesh = signalGeometry(design)!;
    expect(mesh.groups).toHaveLength(0);
    expect(mesh.attributes.color.count).toBe(mesh.attributes.position.count);
    mesh.dispose();
  });

  it('tracks a reassignment across the digital header gap without moving the sensor end', () => {
    const design = seedPlacedStarter();
    const sonar = design.parts.find((p) => p.partId === 'hc-sr04')!;
    const before = signalRoutes(design).find((p) => p.pin === 'D2')!;
    const updated = reassignPin(design, sonar.instanceId, 'trig', 'D13');
    const after = signalRoutes(updated).find((p) => p.pin === 'D13')!;
    expect(after.curve.getPoint(1).distanceTo(before.curve.getPoint(1))).toBeLessThan(1e-9);
    const board = design.parts.find((p) => p.partId === 'uno-r3')!;
    const local = worldMatrix(design, board.instanceId).invert();
    expect(after.curve.getPoint(0).applyMatrix4(local).x).toBeCloseTo(-0.005334, 6);
    expect(before.curve.getPoint(0).applyMatrix4(local).x).toBeCloseTo(0.02413, 6);
    const analog = signalRoutes(design).find(p => p.pin === 'A0')!;
    const socket = analog.curve.getPoint(0).applyMatrix4(local);
    expect(socket.x).toBeCloseTo(0.01651, 6);
    expect(socket.y).toBeCloseTo(-0.02413, 6);
  });

  it('removes routes if either end is unplugged or missing', () => {
    const design = seedPlacedStarter();
    design.parts.find((p) => p.partId === 'hc-sr04')!.pinMap = {};
    design.parts.find((p) => p.partId === 'ir-line-pair')!.placement = null;
    expect(signalRoutes(design)).toHaveLength(2);
    design.parts.find((p) => p.partId === 'uno-r3')!.placement = null;
    expect(signalGeometry(design)).toBeNull();
  });
});
