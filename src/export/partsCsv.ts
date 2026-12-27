import { isSceneVisible } from '../design/balance';
import type { RobotDesign } from '../design/types';
import { PART_REGISTRY } from '../parts/registry';

const references = new Map([
  ['dc-motor', 'https://www.adafruit.com/product/3777'],
  ['battery-pack', 'https://www.adafruit.com/product/3858'],
  ['wheel-65', 'https://www.sparkfun.com/wheel-65mm-rubber-tire-pair.html'],
  ['uno-r3', 'https://store.arduino.cc/products/arduino-uno-rev3'],
  ['hc-sr04', 'https://www.adafruit.com/product/3942'],
  ['ir-line-pair', 'https://www.pololu.com/category/123/pololu-qtr-reflectance-sensors'],
]);

const notes = new Map([
  ['dc-motor', 'Example TT motor. The virtual motor is shorter. Check dimensions before buying. Choose motors and wheels with compatible shafts and hubs. Match driver ratings to motor voltage and stall current.'],
  ['wheel-65', 'Check the wheel hub against the gearmotor shaft.'],
  ['ir-line-pair', 'Example sensor family. Choose two analog reflectance channels and confirm their supply voltage and pinout.'],
  ['battery-pack', 'Confirm the pack voltage and current against the devices it powers.'],
]);

interface PartGroup {
  partId: string;
  label: string;
  parameters: string;
  unitMass: number | undefined;
  quantity: number;
  installed: number;
}

function csvCell(value: string | number): string {
  if (typeof value === 'number') return String(value);
  const protectedText = /^[\t\r\n]|^\s*[=+\-@]/u.test(value) ? "'" + value : value;
  return /[",\r\n]/u.test(protectedText) ? `"${protectedText.replaceAll('"', '""')}"` : protectedText;
}

function massColumn(unitMass: number | undefined, quantity = 1): string | number {
  if (unitMass === undefined) return '';
  return Number((unitMass * quantity * 1000).toFixed(3));
}

/** Catalog parts grouped by model geometry, followed by recommended motor hardware. */
export function partsCsv(design: RobotDesign): string {
  const groups = new Map<string, PartGroup>();
  let hasMotor = false;

  for (const part of design.parts) {
    const def = Object.hasOwn(PART_REGISTRY, part.partId) ? PART_REGISTRY[part.partId] : undefined;
    const defaults = def?.defaultParams as Record<string, number> | undefined;
    const model = { ...defaults, ...part.params };
    const parameters = JSON.stringify(model, Object.keys(model).sort());
    const key = JSON.stringify([part.partId, parameters]);
    const group = groups.get(key) ?? {
      partId: part.partId,
      label: def?.label ?? part.partId,
      parameters,
      unitMass: def?.massKg,
      quantity: 0,
      installed: 0,
    };
    group.quantity += 1;
    group.installed += Number(isSceneVisible(part));
    groups.set(key, group);
    hasMotor ||= part.partId === 'dc-motor';
  }

  const rows: (string | number)[][] = [[
    'Part ID', 'Part', 'Quantity', 'Installed', 'Unplaced', 'Modeled unit mass (g)',
    'Modeled total mass (g)', 'Modeled installed mass (g)', 'Model parameters (m)', 'Reference', 'Notes',
  ]];
  for (const group of groups.values()) {
    rows.push([
      group.partId, group.label, group.quantity, group.installed,
      group.quantity - group.installed, massColumn(group.unitMass),
      massColumn(group.unitMass, group.quantity), massColumn(group.unitMass, group.installed),
      group.parameters, references.get(group.partId) ?? '', notes.get(group.partId) ?? '',
    ]);
  }

  if (hasMotor) {
    rows.push([
      'motor-driver', 'Motor driver', '', '', '', '', '', '', '',
      'https://www.pololu.com/product/2130',
      'Example dual-channel driver. Use one channel per motor and size it for motor voltage and stall current. Use a suitable external motor supply.',
    ]);
  }

  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
