import type { RobotDesign } from '../design/types';
import { robotPins } from '../engine/simulationHardware';

const SIGNALS = [
  { key: 'leftMotor', label: 'Left motor PWM', name: 'LEFT_MOTOR' },
  { key: 'rightMotor', label: 'Right motor PWM', name: 'RIGHT_MOTOR' },
  { key: 'leftIR', label: 'Left line sensor', name: 'LEFT_IR' },
  { key: 'rightIR', label: 'Right line sensor', name: 'RIGHT_IR' },
  { key: 'trig', label: 'Ultrasonic trigger', name: 'TRIG' },
  { key: 'echo', label: 'Ultrasonic echo', name: 'ECHO' },
] as const;

export function wiringSignals(design: RobotDesign) {
  const pins = robotPins(design);

  return SIGNALS.flatMap((signal) => {
    const pin = pins[signal.key];
    if (!pin || pin === '5V' || pin === 'GND') return [];
    return [{ ...signal, pin, value: pin.startsWith('D') ? pin.slice(1) : pin }];
  });
}

export type WiringSignal = ReturnType<typeof wiringSignals>[number];
