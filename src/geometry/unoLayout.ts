// Rev3e PCB dimensions in mm. Component centres are measured from the lower
// left corner with the USB socket facing left. See docs/references/hardware.md.
export const UNO_WIDTH = 68.58;
export const UNO_HEIGHT = 53.34;
export const UNO_PITCH = 2.54;

export const UNO_HEADERS = [
  { start: 18.796, top: true, labels: ['SCL', 'SDA', 'REF', 'GND', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8'] },
  { start: 45.72, top: true, labels: ['D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'] },
  { start: 27.94, top: false, labels: ['', 'IOREF', 'RST', '3V3', '5V', 'GND', 'GND', 'VIN'] },
  { start: 50.8, top: false, labels: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'] },
];

export function socketPosition(pin: string, w: number, h: number) {
  for (const { start, labels, top } of UNO_HEADERS) {
    const index = labels.indexOf(pin);
    if (index >= 0) {
      return {
        x: start + index * UNO_PITCH - w / 2,
        y: (top ? 1 : -1) * (h / 2 - UNO_PITCH),
      };
    }
  }
  throw new Error(`Unknown Uno header pin: ${pin}`);
}
