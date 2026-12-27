import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { createEmptyDesign, createStarterDesign } from '../../src/design/createDesign';
import { reassignPin, UNO_PINS } from '../../src/design/pins';
import { seedPlacedStarter } from '../../src/design/seedPlacedStarter';
import { partsCsv, wiringSvg } from '../../src/export/files';

function parseSvg(svg: string): Document {
  const { document } = new JSDOM(svg, { contentType: 'image/svg+xml' }).window;
  return document;
}

describe('wiringSvg', () => {
  it('lists every Uno header pin and every part pin assignment on the starter', () => {
    const design = seedPlacedStarter();
    const svg = parseSvg(wiringSvg(design));
    expect(svg.documentElement.localName).toBe('svg');
    expect([...svg.querySelectorAll('[data-header-pin]')].map((pin) =>
      pin.getAttribute('data-header-pin'),
    )).toEqual(UNO_PINS.map((pin) => pin.id));

    for (const part of design.parts) {
      for (const [name, mappedPin] of Object.entries(part.pinMap)) {
        const terminal = svg.querySelector(
          `[data-instance="${part.instanceId}"] [data-part-pin="${name}"]`,
        );
        expect(terminal?.getAttribute('data-board-pin')).toBe(mappedPin);
        expect(terminal?.getAttribute('data-wiring')).toBe(
          part.partId === 'dc-motor' ? 'virtual' : 'signal',
        );
      }
    }

    expect(svg.documentElement.textContent).toContain('Use a motor driver');
    expect(svg.documentElement.textContent).toContain('external motor supply');
    expect(svg.documentElement.textContent).toContain('Battery pack');
  });

  it('uses a reassigned board pin in the terminal and the routed connection', () => {
    const design = seedPlacedStarter();
    const motor = design.parts.find((part) => part.partId === 'dc-motor')!;
    const svg = parseSvg(wiringSvg(reassignPin(design, motor.instanceId, 'pwm', 'D11')));
    expect(svg.querySelector(
      `[data-instance="${motor.instanceId}"] [data-part-pin="pwm"]`,
    )?.getAttribute('data-board-pin')).toBe('D11');
    expect(svg.querySelector(
      `path[data-from="D11"][data-to="${motor.instanceId}.pwm"]`,
    )).toBeTruthy();
    expect(svg.querySelector('path[data-from="D3"]')).toBeNull();
  });

  it('distinguishes missing hardware and unassigned pins', () => {
    const design = createStarterDesign();
    design.parts = design.parts.filter((part) => part.partId !== 'uno-r3');
    const sensor = design.parts.find((part) => part.partId === 'hc-sr04')!;
    sensor.pinMap.trig = 'D4';
    const svg = parseSvg(wiringSvg(design));
    expect(svg.documentElement.textContent).toContain('No Arduino Uno');
    expect(svg.documentElement.textContent).toContain('Unplaced');
    expect(svg.querySelector(
      `[data-instance="${sensor.instanceId}"] [data-part-pin="echo"]`,
    )?.textContent).toContain('Unassigned');
    expect(svg.querySelector(
      `[data-instance="${sensor.instanceId}"] [data-part-pin="trig"]`,
    )?.getAttribute('data-board-pin')).toBe('D4');
    expect(svg.querySelector('path[data-from="D4"]')).toBeNull();
  });

  it('gives an empty design a complete SVG with a useful message', () => {
    const svg = parseSvg(wiringSvg(createEmptyDesign()));
    expect(svg.documentElement.textContent).toContain('Add a motor or sensor in Build');
    expect(svg.querySelector('[data-part-pin]')).toBeNull();
  });

  it('retains invalid and conflicting assignments for diagnosis without drawing their traces', () => {
    const design = seedPlacedStarter();
    const motor = design.parts.find((part) => part.partId === 'dc-motor')!;
    const sensor = design.parts.find((part) => part.partId === 'hc-sr04')!;
    motor.pinMap.pwm = 'D10';
    sensor.pinMap.echo = 'D10';
    sensor.pinMap.vcc = 'D11';
    const svg = parseSvg(wiringSvg(design));

    expect(svg.querySelectorAll('[data-board-pin="D10"][data-wiring="conflict"]')).toHaveLength(2);
    expect(svg.querySelector('[data-board-pin="D11"][data-wiring="incompatible"]')?.textContent)
      .toContain('D11 · Invalid');
    expect(svg.querySelector('path[data-from="D10"], path[data-from="D11"]')).toBeNull();
  });

  it('escapes instance IDs in text, attributes and routed edges', () => {
    const design = seedPlacedStarter();
    const sensor = design.parts.find((part) => part.partId === 'hc-sr04')!;
    sensor.instanceId = `sensor<>&"'`;
    const svg = parseSvg(wiringSvg(design));
    expect([...svg.querySelectorAll('[data-instance]')].some((element) =>
      element.getAttribute('data-instance') === sensor.instanceId &&
      element.textContent?.includes(sensor.instanceId),
    )).toBe(true);
    expect([...svg.querySelectorAll('path[data-to]')].some((edge) =>
      edge.getAttribute('data-to') === `${sensor.instanceId}.trig`,
    )).toBe(true);
  });
});

describe('partsCsv', () => {
  it('groups identical parts, counts the chassis as installed and reports model mass', () => {
    const design = seedPlacedStarter();
    design.parts.find((part) => part.partId === 'wheel-65')!.placement = null;
    const csv = partsCsv(design);

    expect(csv).toContain('dc-motor,DC Gearmotor,2,2,0,40,80,80,');
    expect(csv).toContain('wheel-65,65mm Wheel,2,1,1,33,66,33,');
    expect(csv).toContain('chassis-2wd,2WD Chassis Plate,1,1,0,85,85,85,');
    expect(csv).toContain('https://store.arduino.cc/products/arduino-uno-rev3');
    expect(csv).toContain('https://www.adafruit.com/product/3942');
    expect(csv).toContain('Motor driver');
    expect(csv).toContain('stall current');
    expect(csv).toContain('external motor supply');
  });

  it('separates parts with distinct geometry and merges explicit defaults', () => {
    const design = createStarterDesign();
    const wheels = design.parts.filter((part) => part.partId === 'wheel-65');
    wheels[0].params.radius = 0.04;
    const csv = partsCsv(design);
    expect(csv.match(/^wheel-65,65mm Wheel,1,0,1,33,33,0,/gm)).toHaveLength(2);
    expect(csv).toContain('""radius"":0.04');
    wheels[0].params.radius = 0.0325;
    expect(partsCsv(design)).toContain('wheel-65,65mm Wheel,2,0,2,33,66,0,');
  });

  it('returns the column headers and no part rows for an empty design', () => {
    const csv = partsCsv(createEmptyDesign());
    expect(csv).toContain('Part ID,Part,Quantity,Installed,Unplaced,');
    expect(csv.trimEnd().split('\r\n')).toHaveLength(1);
  });

  it('quotes commas, double quotes and newlines and protects spreadsheet formulas', () => {
    const design = createEmptyDesign();
    design.parts.push({
      instanceId: '1',
      partId: '=1,"quoted"\nnext',
      params: {},
      placement: null,
      pinMap: {},
    });
    expect(partsCsv(design)).toContain(`"'=1,""quoted""\nnext"`);
  });
});
