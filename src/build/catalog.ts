import type { PlacedPart, RobotDesign } from '../design/types';

import { hardware } from '../engine/simulationHardware';

export const catalog: Record<string, string> = {
  'uno-r3': 'Arduino Uno',
  'chassis-2wd': '2WD Chassis',
  'dc-motor': 'DC Motor',
  'wheel-65': '65 mm Wheel',
  'hc-sr04': 'Ultrasonic',
  'ir-line-pair': 'IR Sensor',
  'battery-pack': 'Battery Pack',
};

export function partName(part: PlacedPart, design: RobotDesign) {
  const label = catalog[part.partId];
  if (part.partId === 'wheel-65' && part.placement?.kind === 'snap') {
    const mount = part.placement.hostSnapId;
    return (mount.endsWith('l') ? 'Left' : 'Right') + ' Wheel';
  }
  const same = design.parts.filter((p) => p.partId === part.partId);
  if (part.partId === 'dc-motor' && part.placement) {
    const channel = hardware(design).motors.indexOf(part);
    if (channel >= 0 && channel < 2) return (channel === 0 ? 'Left' : 'Right') + ' Motor';
  }
  return same.length > 1 ? label + ' ' + (same.indexOf(part) + 1) : label;
}

export const partGuide: Record<string, { text: string; link?: string; label?: string }> = {
  'uno-r3': {
    text: 'Use D3, D5, D6, D9, D10 or D11 for motor PWM. A0–A5 read analog sensors. D0 and D1 are reserved for Serial.',
    label: 'Uno R3 pinout (PDF)',
    link: 'https://docs.arduino.cc/resources/pinouts/A000066-full-pinout.pdf',
  },
  'dc-motor': {
    text: 'Purple rings mark the virtual motor drivers. A real DC motor needs a suitable driver and motor supply. Never power it from an I/O pin.',
    label: 'How a dual driver works',
    link: 'https://www.pololu.com/product/2130',
  },
  'ir-line-pair': {
    text: 'Each eye reads 0–1023. Higher values mean darker surfaces. Put both eyes near the front edge, facing the floor.',
    label: 'Pololu reflectance guide',
    link: 'https://www.pololu.com/docs/0J13/all',
  },
  'hc-sr04': {
    text: 'Point both transducers toward the obstacle. After a trigger pulse, divide the HIGH echo time in microseconds by 58 for centimetres. Race shows the simulated range even without a trigger.',
    label: 'HC-SR04 data sheet (PDF)',
    link: 'https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf',
  },
  'chassis-2wd': {
    text: 'Mount the wheels on the same axle. Deck positions are 2.54 mm apart. The balance meter estimates how close the mass is to the centre of the deck.',
  },
  'wheel-65': {
    text: 'The two wheels steer together. To turn left, drive the right wheel faster. Both wheels move forward in this simulation.',
  },
  'battery-pack': {
    text: 'This pack adds weight and enables the simulation. Battery drain, current limits and voltage regulation are outside the model.',
  },
};
