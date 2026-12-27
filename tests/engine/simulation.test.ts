import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createStarterDesign } from '../../src/design/createDesign';
import { nudgeGrid } from '../../src/design/placement';
import { autoAssignPins, reassignPin } from '../../src/design/pins';
import { seedPlacedStarter } from '../../src/design/seedPlacedStarter';
import { createSimulation, readiness, robotPins, starterSketch, STEP_MS } from '../../src/engine/simulation';
import { simulationCourse } from '../../src/engine/simulationCourse';
import { makeTrack, STARTER_TRACK } from '../../src/race/track';

const design = seedPlacedStarter();
const straight = makeTrack({ cells: [{ x: 2, y: 4 }, { x: 12, y: 4 }], walls: [] });
const fullPower = `void setup() { pinMode(3, OUTPUT); pinMode(5, OUTPUT); }
void loop() { analogWrite(3, 255); analogWrite(5, 255); }`;

function run(sim: ReturnType<typeof createSimulation>) {
  for (let i = 0; i < 6000 && sim.frame.status === 'running'; i++) sim.step();
  return sim.frame;
}

describe('build and wiring checks', () => {
  it('requires placed hardware and compatible signal, power and ground pins', () => {
    expect(readiness(design)).toEqual([]);
    expect(readiness(createStarterDesign()).length).toBeGreaterThan(0);
    for (const fault of [{ pwm: 'A0' }, { pwm: 'D5' }, { gnd: undefined }]) {
      const broken = seedPlacedStarter();
      Object.assign(broken.parts.find(p => p.partId === 'dc-motor')!.pinMap, fault);
      expect(readiness(broken).length).toBeGreaterThan(0);
      expect(() => createSimulation(broken, fullPower, straight)).toThrow();
    }
  });

  it('keeps left and right motor channels on the same side after replacing a motor', () => {
    const edited = seedPlacedStarter();
    const [left] = edited.parts.splice(edited.parts.findIndex(p => p.partId === 'dc-motor'), 1);
    edited.parts.push({ ...left, instanceId: 'replacement', pinMap: {} });
    const replacement = autoAssignPins(edited, 'replacement');
    expect(robotPins(replacement)).toEqual(robotPins(design));
    expect(run(createSimulation(replacement, starterSketch(design), STARTER_TRACK)).status).toBe('finished');
  });

  it('requires both wheels to share an axle', () => {
    const broken = seedPlacedStarter();
    const wheel = broken.parts.find(p => p.partId === 'wheel-65')!;
    if (wheel.placement?.kind === 'snap') wheel.placement.hostSnapId = 'wheel-fl';
    expect(readiness(broken).join()).toMatch(/axle/i);
  });
});

describe('closed-loop line following', () => {
  it('completes the prebuilt course deterministically with actual PWM and IR feedback', () => {
    const source = starterSketch(design);
    const sim = createSimulation(design, source, STARTER_TRACK);
    const start = sim.frame;
    let leftTurn = false;
    let rightTurn = false;
    for (let i = 0; i < 6000 && sim.frame.status === 'running'; i++) {
      const { leftPWM, rightPWM } = sim.step();
      leftTurn ||= leftPWM < rightPWM;
      rightTurn ||= rightPWM < leftPWM;
    }
    expect(start.elapsedMs).toBe(0);
    expect(leftTurn && rightTurn).toBe(true);
    expect(sim.frame).toMatchObject({ status: 'finished', progress: 1, offTrack: 0, collisions: 0 });
    expect(run(createSimulation(design, source, STARTER_TRACK))).toEqual(sim.frame);
    const finished = sim.frame;
    expect(sim.step()).toBe(finished);
  });

  it('can follow a custom course with consecutive two-cell bends', () => {
    const track = makeTrack({
      cells: [{ x: 1, y: 2 }, { x: 3, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 4 }, { x: 5, y: 2 }],
      walls: [],
    });
    expect(run(createSimulation(design, starterSketch(design), track)).status).toBe('finished');
  });

  it('moves the sensing points with the board and supports builds without a sonar', () => {
    const ir = design.parts.find(p => p.partId === 'ir-line-pair')!;
    const shifted = nudgeGrid(design, ir.instanceId, 0, 4);
    shifted.parts = shifted.parts.filter(p => p.partId !== 'hc-sr04');
    const initial = createSimulation(design, fullPower, straight).frame;
    const frame = createSimulation(shifted, fullPower, straight).frame;
    expect(frame.leftIR).toBeLessThan(initial.leftIR);
    expect(frame.rightIR).toBeGreaterThan(initial.rightIR);
    expect(frame.distanceCm).toBe(0);
  });

  it('reads and writes through remapped pins, without changing existing source', () => {
    const motor = design.parts.find(p => p.partId === 'dc-motor')!;
    const ir = design.parts.find(p => p.partId === 'ir-line-pair')!;
    const changed = reassignPin(reassignPin(design, motor.instanceId, 'pwm', 'D10'), ir.instanceId, 'left', 'A4');
    const source = starterSketch(changed);
    expect(source).toContain('LEFT_MOTOR = 10');
    expect(source).toContain('LEFT_IR = A4');
    expect(run(createSimulation(changed, source, STARTER_TRACK)).status).toBe('finished');
    const oldCode = createSimulation(changed, starterSketch(design), STARTER_TRACK);
    expect(oldCode.step().leftPWM).toBe(0);
    expect(run(oldCode).status).toBe('failed');
  });
});

describe('race outcomes', () => {
  it('advances by fixed steps and times out without motor commands', () => {
    const sim = createSimulation(design, 'void setup() {} void loop() {}', straight);
    expect(sim.step().elapsedMs).toBe(STEP_MS);
    expect(run(sim)).toMatchObject({ x: 2.5, y: 4.5, progress: 0, status: 'failed', elapsedMs: 90000 });
  });

  it('keeps timing one line-loss event when the robot stalls outside the lane', () => {
    const code = `void setup() { analogWrite(3, 255); }
void loop() { if (millis() >= 380) analogWrite(3, 0); }`;
    const sim = createSimulation(design, code, straight);
    while (!sim.frame.offTrack && sim.frame.status === 'running') sim.step();
    const firstLost = sim.frame.elapsedMs;
    const result = run(sim);
    expect(result).toMatchObject({ status: 'failed', reason: 'Line lost', leftPWM: 0, offTrack: 1 });
    expect(result.elapsedMs - firstLost + STEP_MS).toBe(800);
  });

  it('credits a rejoin on the same straight after a brief excursion', () => {
    const detour = `void setup() { pinMode(3, OUTPUT); pinMode(5, OUTPUT); }
void loop() {
  int t = millis();
  analogWrite(3, 255);
  analogWrite(5, 255);
  if (t < 120) analogWrite(5, 0);
  else if (t >= 320 && t < 560) analogWrite(3, 0);
  else if (t >= 760 && t < 880) analogWrite(5, 0);
}`;
    const result = run(createSimulation(design, detour, straight));
    expect(result).toMatchObject({ status: 'finished', progress: 1, elapsedMs: 3920, offTrack: 1 });
  });

  it('credits an exact stop at the finish despite cumulative rounding', () => {
    const track = makeTrack({ cells: [{ x: 2, y: 4 }, { x: 9, y: 4 }], walls: [] });
    // At 0.7 m/s, the 1.75 m straight takes exactly 125 ticks.
    const code = `void setup() {}
void loop() {
  int speed = 255;
  if (millis() >= 2500) speed = 0;
  analogWrite(3, speed);
  analogWrite(5, speed);
}`;
    expect(run(createSimulation(design, code, track))).toMatchObject({ status: 'finished', elapsedMs: 2500 });
  });

  it('measures lateral clearance at the stripe even if a tick overshoots it', () => {
    function cross(offset: number) {
      const course = simulationCourse(straight);
      // Drift sideways over the first cell then cross with 0.02 cells of overshoot.
      let progress = 0;
      for (let i = 1; i <= 167; i++) {
        progress = course.progress(new Vector3(2.5 + i * 0.06, 4.5 + offset * Math.min(1, i / 16), 0));
      }
      return progress;
    }
    expect(cross(0.3499)).toBe(1);
    expect(cross(0.3501)).toBeLessThan(1);
  });

  it('cannot shortcut the finish by driving straight across an earlier bend', () => {
    const course = makeTrack({
      cells: [{ x: 1, y: 2 }, { x: 5, y: 2 }, { x: 5, y: 6 }, { x: 10, y: 6 }, { x: 10, y: 2 }],
      walls: [],
    });
    const result = run(createSimulation(design, fullPower, course));
    expect(result.status).toBe('failed');
    expect(result.offTrack).toBe(1);
    expect(result.progress).toBeLessThan(0.5);
  });

  it('ignores a finish marker crossed on the first straight of a loop', () => {
    const course = makeTrack({
      cells: [{ x: 1, y: 2 }, { x: 12, y: 2 }, { x: 12, y: 6 }, { x: 4, y: 6 }, { x: 4, y: 2 }],
      walls: [],
    });
    const sim = createSimulation(design, fullPower, course);
    while (sim.frame.x < 5 && sim.frame.status === 'running') sim.step();
    expect(sim.frame.status).toBe('running');
    expect(sim.frame.progress).toBeLessThan(0.2);
  });

  it('catches a corner that touches the hull only between two consecutive ticks', () => {
    function skim(clearance: number) {
      // Drive diagonally past (5, 5). Both endpoints are outside the hull.
      const x = 5 - (clearance + 0.028) * Math.SQRT1_2;
      const y = 5 - (clearance - 0.028) * Math.SQRT1_2;
      const points = [{ x, y }, { x: x + 2, y: y - 2 }];
      return createSimulation(design, fullPower, {
        ...straight, points, walls: [{ x: 5, y: 5 }],
      }).step();
    }
    expect(skim(0.3595).collisions).toBe(1);
    expect(skim(0.3605).collisions).toBe(0);
  });

  it('measures the front wall on the echo pin and stops at the first collision', () => {
    const track = { ...straight, walls: [{ x: 6, y: 4 }, { x: 4, y: 3 }, { x: 9, y: 4 }] };
    const source = `void setup() { pinMode(2, OUTPUT); pinMode(4, INPUT); }
void loop() {
  digitalWrite(2, HIGH);
  delayMicroseconds(10);
  digitalWrite(2, LOW);
  Serial.println(pulseIn(4, HIGH));
  analogWrite(3, 255);
  analogWrite(5, 255);
}`;
    const sim = createSimulation(design, source, track);
    expect(sim.frame.distanceCm).toBeGreaterThan(75);
    expect(sim.frame.distanceCm).toBeLessThan(88);
    const distance = sim.frame.distanceCm;
    expect(Number(sim.step().serial.join('')) / 58).toBeCloseTo(distance, 0);
    const result = run(sim);
    expect(result).toMatchObject({ status: 'failed', collisions: 1 });
    expect(result.x).toBeLessThanOrEqual(6 - 0.36);
    expect(result.x).toBeGreaterThan(5.5);
    expect(result.distanceCm).toBeLessThan(10);
  });

  it('separates echo pulses from steady inputs and follows the mapped trigger', () => {
    const sonar = design.parts.find(p => p.partId === 'hc-sr04')!;
    const changed = reassignPin(reassignPin(design, sonar.instanceId, 'trig', 'D8'), sonar.instanceId, 'echo', 'D9');
    const code = `void setup() { pinMode(8, OUTPUT); pinMode(9, INPUT); }
void loop() {
  Serial.println(pulseIn(9, HIGH));
  Serial.println(pulseIn(A0, HIGH));
  digitalWrite(8, HIGH);
  delayMicroseconds(10);
  digitalWrite(8, LOW);
  Serial.println(pulseIn(9, HIGH));
  Serial.println(pulseIn(9, HIGH));
}`;
    const sim = createSimulation(changed, code, straight);
    const readings = sim.step().serial.join('').trim().split('\n').map(Number);
    expect(readings).toEqual([0, 0, sim.frame.distanceCm * 58, 0]);
  });

  it('fails at the outer border even when no wall cells are painted', () => {
    const track = { ...straight, points: [straight.points[0], { x: 21, y: 4.5 }] };
    expect(run(createSimulation(design, fullPower, track))).toMatchObject({ status: 'failed', collisions: 1 });
  });
});

describe('IR faults', () => {
  it.each(['left', 'right'] as const)('holds the %s input low during the entire test', (fault) => {
    const start = () => createSimulation(design, starterSketch(design), STARTER_TRACK, fault);
    const sim = start();
    const key = fault === 'left' ? 'leftIR' : 'rightIR';
    expect(sim.frame[key]).toBe(0);
    const first = sim.step();
    expect(first[key]).toBe(0);
    expect(first.leftPWM === first.rightPWM).toBe(false);
    const result = run(sim);
    expect(result[key]).toBe(0);
    expect(result.status).toBe('failed');
    expect(run(start())).toEqual(result);
    expect(run(createSimulation(design, starterSketch(design), STARTER_TRACK)).status).toBe('finished');
  });
});
