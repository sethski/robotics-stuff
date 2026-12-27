import { describe, it, expect } from 'vitest';
import { seedPlacedStarter } from '../../src/design/seedPlacedStarter';
import { parseProject, serializeProject, initialSketch } from '../../src/shell/project';
import { readiness, starterSketch } from '../../src/engine/simulationHardware';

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

it('round-trips the active race and fault with the exact starter program', () => {
  const design = seedPlacedStarter();
  const saved = {
    cells: [
      { x: 2, y: 2 },
      { x: 8, y: 2 },
    ],
    walls: [{ x: 4, y: 2 }],
  };
  const text = serializeProject(design, initialSketch, { saved, custom: true, fault: 'left' });
  expect(JSON.parse(text).sketch.source).toBe(starterSketch(design));
  expect(parseProject(text)).toEqual({
    design,
    sketch: initialSketch,
    scenario: { saved, custom: true, fault: 'left' },
  });
  const hidden = serializeProject(design, initialSketch, { saved, custom: false });
  expect(JSON.parse(hidden).scenario.course).toBeNull();
  const data = JSON.parse(text);
  for (const invalid of [
    { version: 2 },
    { fault: 'short' },
    { course: { ...saved, walls: saved.cells } },
  ]) {
    expect(() =>
      parseProject(JSON.stringify({ ...data, scenario: { ...data.scenario, ...invalid } })),
    ).toThrow();
  }
});
