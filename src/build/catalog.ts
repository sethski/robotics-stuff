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
