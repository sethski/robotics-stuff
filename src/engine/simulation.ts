import { Vector3 } from 'three';
import { worldMatrix, worldPosition } from '../design/transforms';
import type { RobotDesign } from '../design/types';
import { LEFT_EYE, RIGHT_EYE } from '../parts/irSensor';
import { ULTRASONIC_TIP } from '../parts/ultrasonic';
import type { Track } from '../race/track';
import { compileSketch } from './runtime';
import { CELL_CM, MAX_DEVIATION, simulationCourse } from './simulationCourse';
import { hardware, pinNumber, readiness, robotPins } from './simulationHardware';

export { CELL_CM } from './simulationCourse';
export { readiness, robotPins, starterSketch } from './simulationHardware';

export const STEP_MS = 20;
const CELLS_PER_METRE = 100 / CELL_CM;
const FULL_STEP = 0.7 * CELLS_PER_METRE * STEP_MS / 1000; // full PWM = 0.7 m/s

export interface SimulationFrame {
  x: number;
  y: number;
  heading: number;
  elapsedMs: number;
  progress: number;
  leftIR: number;
  rightIR: number;
  distanceCm: number;
  leftPWM: number;
  rightPWM: number;
  collisions: number;
  offTrack: number;
  status: 'running' | 'finished' | 'failed';
  reason: string;
  serial: string[];
}

export type SensorFault = 'none' | 'left' | 'right';

export function createSimulation(design: RobotDesign, source: string, track: Track, fault: SensorFault = 'none') {
  const issues = readiness(design);
  if (issues.length) throw new Error(issues.join(' '));
  const board = compileSketch(source)();
  const course = simulationCourse(track);
  const pins = robotPins(design);
  const leftInput = pinNumber(pins.leftIR);
  const rightInput = pinNumber(pins.rightIR);
  const sonarPins = pins.trig && pins.echo
    ? { trigger: pinNumber(pins.trig), echo: pinNumber(pins.echo) }
    : undefined;
  const leftOutput = pinNumber(pins.leftMotor);
  const rightOutput = pinNumber(pins.rightMotor);
  const { wheels, sensors, sonars } = hardware(design);
  const [a, b] = wheels.map(w => worldPosition(design, w.instanceId));
  const wheelSpacing = Math.abs(a.y - b.y) * CELLS_PER_METRE;
  const axleOffset = a.x * CELLS_PER_METRE;
  const ir = worldMatrix(design, sensors[0].instanceId);
  const leftEye = new Vector3(...LEFT_EYE).applyMatrix4(ir);
  const rightEye = new Vector3(...RIGHT_EYE).applyMatrix4(ir);
  const sonar = sonars.length ? worldMatrix(design, sonars[0].instanceId) : null;
  const tip = sonar && new Vector3(...ULTRASONIC_TIP).applyMatrix4(sonar);
  const beam = sonar && new Vector3(0, -1, 0).transformDirection(sonar);

  const [start, next] = track.points;
  let center = new Vector3(start.x, start.y, 0);
  let heading = Math.atan2(next.y - start.y, next.x - start.x);
  let lostMs = 0;

  // Robot +Y is left. Track +Y points down and angles increase clockwise.
  function sensorPoint(local: Vector3) {
    const c = Math.cos(heading) * CELLS_PER_METRE;
    const s = Math.sin(heading) * CELLS_PER_METRE;
    return new Vector3(center.x + c * local.x + s * local.y, center.y + s * local.x - c * local.y, 0);
  }

  function sense() {
    return {
      leftIR: fault === 'left' ? 0 : course.ir(sensorPoint(leftEye)),
      rightIR: fault === 'right' ? 0 : course.ir(sensorPoint(rightEye)),
      distanceCm: tip && beam ? course.sonar(sensorPoint(tip), heading - Math.atan2(beam.y, beam.x)) : 0,
    };
  }

  let readings = sense();
  let frame: SimulationFrame = {
    x: start.x, y: start.y, heading, elapsedMs: 0, progress: 0, ...readings,
    leftPWM: 0, rightPWM: 0, collisions: 0, offTrack: 0,
    status: 'running', reason: '', serial: [],
  };

  function step(): SimulationFrame {
    if (frame.status !== 'running') return frame;
    const inputs = { [leftInput]: frame.leftIR, [rightInput]: frame.rightIR };
    const pulse = sonarPins && { ...sonarPins, durationUs: frame.distanceCm * 58 };
    const { outputs, serial } = board.step(STEP_MS, inputs, pulse);
    const leftPWM = outputs[leftOutput] ?? 0;
    const rightPWM = outputs[rightOutput] ?? 0;
    const left = leftPWM / 255 * FULL_STEP;
    const right = rightPWM / 255 * FULL_STEP;

    // Exact constant-speed differential-drive arc about the mounted axle.
    const turn = (left - right) / wheelSpacing;
    const mid = heading + turn / 2;
    const chord = (left + right) / 2 * (turn ? Math.sin(turn / 2) / (turn / 2) : 1);
    const target = new Vector3(
      center.x + chord * Math.cos(mid) + axleOffset * (Math.cos(heading) - Math.cos(heading + turn)),
      center.y + chord * Math.sin(mid) + axleOffset * (Math.sin(heading) - Math.sin(heading + turn)),
      0,
    );
    const hit = course.collides(center, target, turn);
    const moved = !hit && (left > 0 || right > 0);
    if (moved) {
      center = target;
      heading += turn;
      readings = sense();
    }

    const progress = moved ? course.progress(center) : frame.progress;
    const lost = moved ? progress < 1 && course.distanceToLine(center) > MAX_DEVIATION : lostMs > 0;
    const offTrack = frame.offTrack + Number(lost && !lostMs);
    lostMs = lost ? lostMs + STEP_MS : 0;
    const elapsedMs = frame.elapsedMs + STEP_MS;
    let reason = '';
    if (hit) reason = 'Wall collision';
    else if (lostMs >= 800) reason = 'Line lost';
    else if (elapsedMs >= 90_000 && progress < 1) reason = 'Time limit reached';
    frame = {
      x: center.x, y: center.y, heading, elapsedMs, progress, ...readings,
      leftPWM, rightPWM, collisions: Number(hit), offTrack, serial, reason,
      status: reason ? 'failed' : progress === 1 ? 'finished' : 'running',
    };
    return frame;
  }
  return { step, get frame() { return frame; } };
}
