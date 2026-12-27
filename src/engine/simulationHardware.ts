import { isBoardPinAvailable, UNO_PINS } from '../design/pins';
import { worldPosition } from '../design/transforms';
import type { BoardPinId, RobotDesign } from '../design/types';
import { getPart } from '../parts/registry';

export function hardware(design: RobotDesign) {
  const chassis = design.parts.find(p => p.partId === 'chassis-2wd');
  const mounted = (id: string) => design.parts.filter(p => p.partId === id && p.placement
    && p.placement.hostInstanceId === chassis?.instanceId);
  return {
    chassis,
    boards: mounted('uno-r3'),
    batteries: mounted('battery-pack'),
    // +Y is left. Drive polarity follows physical placement after replacement.
    motors: mounted('dc-motor').sort((a, b) =>
      worldPosition(design, b.instanceId).y - worldPosition(design, a.instanceId).y),
    wheels: mounted('wheel-65'),
    sensors: mounted('ir-line-pair'),
    sonars: mounted('hc-sr04'),
  };
}

export function readiness(design: RobotDesign): string[] {
  const { chassis, boards, batteries, motors, wheels, sensors, sonars } = hardware(design);
  if (!chassis) return ['Add a chassis in Build.'];
  const issues: string[] = [];
  if (boards.length !== 1) issues.push('Mount one Arduino Uno.');
  if (!batteries.length) issues.push('Mount a battery pack.');
  if (motors.length !== 2) issues.push('Mount two gearmotors.');
  if (sensors.length !== 1) issues.push('Mount one IR line sensor pair.');
  if (sonars.length > 1) issues.push('Use only one ultrasonic sensor.');

  const mounts = wheels.map(p => p.placement?.kind === 'snap' ? p.placement.hostSnapId : '');
  if (mounts.length !== 2 || !['f', 'r'].some(axle =>
    mounts.includes(`wheel-${axle}l`) && mounts.includes(`wheel-${axle}r`))) {
    issues.push('Snap two wheels onto the same axle.');
  }
  for (const part of [...motors, ...sensors, ...sonars]) {
    const { label, pins } = getPart(part.partId);
    for (const pin of pins) {
      const id = part.pinMap[pin.id];
      if (!UNO_PINS.some(p => p.id === id && p.kinds.includes(pin.kind))
        || !isBoardPinAvailable(design, id, part.instanceId, pin.id)) {
        issues.push(`Check ${label} ${pin.id} in Wiring.`);
      }
    }
  }
  return issues;
}

export function robotPins(design: RobotDesign) {
  const { motors, sensors, sonars } = hardware(design);
  return {
    leftMotor: motors[0]?.pinMap.pwm,
    rightMotor: motors[1]?.pinMap.pwm,
    leftIR: sensors[0]?.pinMap.left,
    rightIR: sensors[0]?.pinMap.right,
    trig: sonars[0]?.pinMap.trig,
    echo: sonars[0]?.pinMap.echo,
  };
}

export function pinNumber(pin: BoardPinId) {
  return Number(pin.slice(1)) + (pin.startsWith('A') ? 14 : 0);
}

export function starterSketch(design: RobotDesign): string {
  const pins = robotPins(design);
  return `// Connect each motor through a PWM motor driver.
const int LEFT_MOTOR = ${pinNumber(pins.leftMotor ?? 'D3')};
const int RIGHT_MOTOR = ${pinNumber(pins.rightMotor ?? 'D5')};
const int LEFT_IR = ${pins.leftIR ?? 'A0'};
const int RIGHT_IR = ${pins.rightIR ?? 'A1'};
const int SPEED = 180;

void setup() {
  pinMode(LEFT_MOTOR, OUTPUT);
  pinMode(RIGHT_MOTOR, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  // A darker surface gives a higher reading.
  int left = analogRead(LEFT_IR);
  int right = analogRead(RIGHT_IR);
  int steer = (right - left) / 6;

  // Slow the wheel on the darker side to turn toward the line.
  analogWrite(LEFT_MOTOR, constrain(SPEED + steer, 0, 255));
  analogWrite(RIGHT_MOTOR, constrain(SPEED - steer, 0, 255));
  if (millis() % 200 == 0) {
    Serial.print("Steering ");
    Serial.println(steer);
  }
}
`;
}
