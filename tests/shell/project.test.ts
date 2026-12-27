import { describe, it, expect } from 'vitest';
import { seedPlacedStarter } from '../../src/design/seedPlacedStarter';
import { parseProject } from '../../src/shell/project';
import { readiness } from '../../src/engine/simulationHardware';

describe('Robot projects', () => {
  it('preserves a custom sketch with the physical layout', () => {
    const design = seedPlacedStarter();
    const sketch = { name: 'Classroom robot', source: 'void setup() {}\nvoid loop() {}' };
    const project = parseProject(JSON.stringify({ format: 'roboarena-1', design, sketch }));
    expect(project).toEqual({ design, sketch });
    expect(readiness(project.design)).toEqual([]);
  });
  it('recognizes an incomplete legacy design and explains how to repair it', () => {
    const design = seedPlacedStarter();
    design.parts = design.parts.filter(
      (p) =>
        p.partId === 'chassis-2wd' ||
        (p.placement?.kind === 'snap' && p.placement.hostSnapId === 'wheel-rl'),
    );
    const loaded = parseProject(JSON.stringify(design));
    expect(loaded.sketch.source).toBeNull();
    expect(readiness(loaded.design).join(' ')).toMatch(/two wheels/i);
  });
  it('rejects a bad sketch or a missing design', () => {
    for (const data of [
      { format: 'roboarena-1', sketch: { name: 'test', source: [] }, design: seedPlacedStarter() },
      { version: 1 },
    ]) {
      expect(() => parseProject(JSON.stringify(data))).toThrow();
    }
  });
});
