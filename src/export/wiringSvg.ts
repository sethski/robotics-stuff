import { isSceneVisible } from '../design/balance';
import { UNO_PINS } from '../design/pins';
import type { RobotDesign } from '../design/types';
import { PART_REGISTRY } from '../parts/registry';
import type { PinKind } from '../parts/types';

const WIDTH = 840;
const LEFT = 40;
const RIGHT = 800;
const BOARD_EDGE = 286;
const PART_EDGE = 483;
const CARD_TOP = 184;
const BOARD_FIRST_PIN = 258;
const BOARD_ROW = 22;
const PART_ROW = 23;
const CARD_GAP = 13;
const INK = '#142c33';
const MUTED = '#496269';
const RULE = '#bbcbd0';
const TEAL = '#006d65';
const WASH = '#e9f4f2';
const VIRTUAL = '#735685';
const WARNING = '#835116';
const POWER = '#a63e2e';
const GROUND = '#33454b';

const XML_ENTITIES: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
};

function escapeXml(value: string): string {
  return value
    // XML 1.0 allows only tab, line feed and carriage return among ASCII control characters.
    // oxlint-disable-next-line no-control-regex
    .replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
    .replace(/[&<>"']/gu, (character) => XML_ENTITIES[character]);
}

function truncate(value: string, length: number): string {
  const characters = Array.from(value);
  return characters.length <= length ? value : characters.slice(0, length - 1).join('') + '…';
}

function text(x: number, y: number, value: string, className = '', attrs = ''): string {
  return `<text x="${x}" y="${y}" class="${className}" ${attrs}>${escapeXml(value)}</text>`;
}

function line(x1: number, y1: number, x2: number, y2: number, color = RULE): string {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}"/>`;
}

function terminal(x: number, y: number, color: string, used: boolean): string {
  return `<circle cx="${x}" cy="${y}" r="3.4" fill="${used ? color : '#fff'}" stroke="${color}"/>`;
}

function signalColor(pinId: string | undefined): string {
  if (pinId === '5V') return POWER;
  if (pinId === 'GND') return GROUND;
  return TEAL;
}

function isRail(boardPin: string): boolean {
  return boardPin === '5V' || boardPin === 'GND';
}

const headerPins = new Map(UNO_PINS.map((pin, index) => [pin.id, {
  ...pin,
  y: BOARD_FIRST_PIN + index * BOARD_ROW + (index >= 12 ? 6 : 0) + (index >= 18 ? 6 : 0),
}]));
const BOARD_BOTTOM = BOARD_FIRST_PIN + (UNO_PINS.length - 1) * BOARD_ROW + 32;

interface ComponentPin {
  id: string;
  kind?: PinKind;
  boardPin?: (typeof UNO_PINS)[number]['id'];
  y: number;
  status: 'signal' | 'virtual' | 'unassigned' | 'incompatible' | 'conflict';
}

interface Component {
  label: string;
  instanceId: string;
  installed: boolean;
  virtual: boolean;
  y: number;
  height: number;
  pins: ComponentPin[];
}

function componentLayout(design: RobotDesign): Component[] {
  const totals = new Map<string, number>();
  const ordinal = new Map<string, number>();
  const claims = new Map<string, number>();

  for (const part of design.parts) {
    totals.set(part.partId, (totals.get(part.partId) ?? 0) + 1);
    for (const boardId of Object.values(part.pinMap)) {
      claims.set(boardId, (claims.get(boardId) ?? 0) + 1);
    }
  }

  const components: Component[] = [];
  let y = CARD_TOP;
  for (const part of design.parts) {
    const def = Object.hasOwn(PART_REGISTRY, part.partId) ? PART_REGISTRY[part.partId] : undefined;
    const pinKinds = new Map<string, PinKind | undefined>(def?.pins.map((pin) => [pin.id, pin.kind]));
    for (const pinId of Object.keys(part.pinMap)) {
      if (!pinKinds.has(pinId)) pinKinds.set(pinId, undefined);
    }
    if (pinKinds.size === 0) continue;

    const nth = (ordinal.get(part.partId) ?? 0) + 1;
    ordinal.set(part.partId, nth);
    const label = (def?.label ?? part.partId) + ((totals.get(part.partId) ?? 0) > 1 ? ` ${nth}` : '');
    const virtual = part.partId === 'dc-motor';
    const pins: ComponentPin[] = [...pinKinds].map(([id, kind], index) => {
      const boardPin = part.pinMap[id];
      const board = headerPins.get(boardPin);
      let status: ComponentPin['status'] = virtual ? 'virtual' : 'signal';
      if (!boardPin) status = 'unassigned';
      else if (!kind || !board?.kinds.includes(kind)) status = 'incompatible';
      else if (!isRail(boardPin) && (claims.get(boardPin) ?? 0) > 1) status = 'conflict';

      return { id, kind, boardPin, y: y + 62 + PART_ROW * index, status };
    });
    const height = 59 + PART_ROW * pins.length;
    components.push({ label, instanceId: part.instanceId, installed: isSceneVisible(part), virtual, y, height, pins });
    y += height + CARD_GAP;
  }
  return components;
}

function componentCard(component: Component, showTrace: boolean): string {
  const { label, instanceId, installed, virtual, y, height, pins } = component;
  const rows = pins.map((pin, index) => {
    const { id, kind, boardPin, status, y } = pin;
    const valid = status === 'signal' || status === 'virtual';
    const color = valid ? (virtual ? VIRTUAL : signalColor(boardPin)) : RULE;
    const boardLabel = {
      signal: boardPin ?? '',
      virtual: boardPin ?? '',
      unassigned: 'Unassigned',
      incompatible: `${truncate(boardPin ?? '', 12)} · Invalid`,
      conflict: `${boardPin} · Conflict`,
    }[status];
    const stub = valid && showTrace && boardPin && isRail(boardPin)
      ? `<path d="M${PART_EDGE - 13} ${y}H${PART_EDGE}" fill="none" stroke="${color}" stroke-width="1.5" ${virtual ? 'stroke-dasharray="3 2"' : ''}/>`
      : '';
    return `
      <g data-part-pin="${escapeXml(id)}" data-board-pin="${escapeXml(boardPin ?? '')}" data-wiring="${status}">
        <title>${escapeXml(id)}</title>
        ${index ? line(PART_EDGE + 16, y - 12, RIGHT - 16, y - 12, '#e4edef') : ''}
        ${stub}
        ${terminal(PART_EDGE, y, color, valid && showTrace)}
        ${text(PART_EDGE + 17, y + 4, truncate(id, 14).toUpperCase(), 'mono pin-label')}
        ${text(PART_EDGE + 115, y + 4, kind ?? 'unknown', 'quiet')}
        ${text(RIGHT - 17, y + 4, boardLabel, valid ? 'mono pin-label' : 'quiet', 'text-anchor="end"')}
      </g>`;
  }).join('');

  return `
    <g data-instance="${escapeXml(instanceId)}">
      <title>${escapeXml(`${label} · ${instanceId}`)}</title>
      <rect x="${PART_EDGE}" y="${y}" width="${RIGHT - PART_EDGE}" height="${height}" rx="4" class="outline"/>
      <rect x="${PART_EDGE + 1}" y="${y + 1}" width="${RIGHT - PART_EDGE - 2}" height="43" rx="3" fill="${virtual ? '#f3eef5' : WASH}"/>
      ${line(PART_EDGE, y + 43, RIGHT, y + 43)}
      ${text(PART_EDGE + 16, y + 19, truncate(label, 30), 'card-title')}
      ${text(PART_EDGE + 16, y + 35, `${installed ? 'Installed' : 'Unplaced'}${virtual ? ' · Virtual motor' : ''}`, 'quiet')}
      ${text(RIGHT - 14, y + 35, truncate(instanceId, 22), 'mono quiet', 'text-anchor="end"')}
      ${rows}
    </g>`;
}

function boardCard(boardStatus: string, activePins: ReadonlySet<string>, rails: ReadonlySet<string>): string {
  const rows = [...headerPins.values()].map(({ id, kinds, y }) => {
    const used = activePins.has(id);
    const color = used ? signalColor(id) : RULE;
    const description = kinds.includes('pwm') ? 'Digital / PWM'
      : kinds.includes('analog') ? 'Analog / digital'
        : kinds.includes('digital') ? 'Digital'
          : kinds.includes('power') ? 'Shared power' : 'Shared ground';
    return `
      <g data-header-pin="${id}">
        ${text(LEFT + 16, y + 4, id, 'mono pin-label')}
        ${text(LEFT + 70, y + 4, description, 'quiet')}
        ${text(BOARD_EDGE - 17, y + 4, used ? 'Mapped' : 'Open', 'quiet', 'text-anchor="end"')}
        ${rails.has(id) ? line(BOARD_EDGE, y, BOARD_EDGE + 13, y, color) : ''}
        ${terminal(BOARD_EDGE, y, color, used)}
      </g>`;
  }).join('');

  return `
    <g>
      <rect x="${LEFT}" y="${CARD_TOP}" width="${BOARD_EDGE - LEFT}" height="${BOARD_BOTTOM - CARD_TOP}" rx="4" class="outline"/>
      <rect x="${LEFT + 1}" y="${CARD_TOP + 1}" width="${BOARD_EDGE - LEFT - 2}" height="53" rx="3" fill="${WASH}"/>
      ${line(LEFT, CARD_TOP + 54, BOARD_EDGE, CARD_TOP + 54)}
      ${text(LEFT + 16, CARD_TOP + 22, 'Arduino Uno R3', 'card-title')}
      ${text(LEFT + 16, CARD_TOP + 40, boardStatus, 'quiet')}
      ${line(LEFT + 16, BOARD_FIRST_PIN + 11 * BOARD_ROW + 14, BOARD_EDGE - 16, BOARD_FIRST_PIN + 11 * BOARD_ROW + 14)}
      ${line(LEFT + 16, BOARD_FIRST_PIN + 17 * BOARD_ROW + 20, BOARD_EDGE - 16, BOARD_FIRST_PIN + 17 * BOARD_ROW + 20)}
      ${rows}
    </g>`;
}

function routedTraces(components: Component[], activePins: ReadonlySet<string>): string {
  const routedPins = UNO_PINS.filter(({ id }) => activePins.has(id) && !isRail(id));
  const lanes = new Map(routedPins.map(({ id }, index) => [
    id, Math.round(BOARD_EDGE + (PART_EDGE - BOARD_EDGE) * (index + 1) / (routedPins.length + 1)),
  ]));
  return components.flatMap((component) => component.pins.map((pin) => {
    if (!pin.boardPin || (pin.status !== 'signal' && pin.status !== 'virtual')) return '';
    const board = headerPins.get(pin.boardPin);
    const lane = lanes.get(pin.boardPin);
    if (board === undefined || lane === undefined) return '';

    const d = `M${BOARD_EDGE} ${board.y}H${lane}V${pin.y}H${PART_EDGE}`;
    const to = escapeXml(`${component.instanceId}.${pin.id}`);
    const color = component.virtual ? VIRTUAL : TEAL;
    const dash = component.virtual ? 'stroke-dasharray="5 3"' : '';
    return `<g fill="none" stroke-linejoin="round" ${dash}>
      <path d="${d}" stroke="#fff" stroke-width="5.5"/>
      <path d="${d}" stroke="${color}" stroke-width="1.8" data-from="${pin.boardPin}" data-to="${to}"/>
    </g>`;
  })).join('');
}

function wiringAdvice(hasMotor: boolean, hasBattery: boolean, unresolved: number): string[] {
  const lines = ['Confirm pin names and supply voltages on your components before applying power.'];
  if (unresolved) lines.push('Resolve unassigned, conflicting or invalid pins in Build before wiring.');
  if (hasMotor) {
    lines.push(
      'Use a motor driver rated for motor voltage and stall current. Power the motor side from an external motor supply.',
      'Connect the Uno PWM pin to the driver logic input and connect the motor leads to the driver outputs.',
      'Use the driver manual to set its direction inputs for the intended motor direction.',
      'Connect Uno GND and the supply negative to driver GND as the driver manual specifies.',
      'Dashed traces and motor power labels show virtual assignments. Never connect a motor directly to the Uno.',
    );
  }
  if (hasBattery) lines.push('Battery pack leads and voltage are outside this pin map. Follow the supply and driver wiring instructions.');
  return lines;
}

/** Standalone print diagram for the current Arduino pin assignments. */
export function wiringSvg(design: RobotDesign): string {
  const components = componentLayout(design);
  const boards = design.parts.filter(({ partId }) => partId === 'uno-r3');
  const hasMotor = components.some(({ virtual }) => virtual);
  const hasBattery = design.parts.some(({ partId }) => partId === 'battery-pack');
  const pins = components.flatMap(({ pins }) => pins);
  const assigned = pins.filter(({ status }) => status === 'signal' || status === 'virtual');
  const activePins = new Set(assigned.map(({ boardPin }) => boardPin!));
  const rails = new Set(assigned.filter(({ status }) => status === 'signal').map(({ boardPin }) => boardPin!).filter(isRail));
  const boardStatus = boards.length === 0 ? 'No Arduino Uno in this design'
    : boards.length > 1 ? 'One virtual pin map for all Uno boards'
      : isSceneVisible(boards[0]) ? 'Installed' : 'Unplaced board';
  const lastComponent = components.at(-1);
  const notesY = Math.max(BOARD_BOTTOM, lastComponent ? lastComponent.y + lastComponent.height : 0) + 25;
  const advice = wiringAdvice(hasMotor, hasBattery, pins.length - assigned.length);
  const notesHeight = 50 + advice.length * 18;
  const height = notesY + notesHeight + 40;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" role="img" aria-labelledby="diagram-title diagram-description">
  <title id="diagram-title">RoboArena wiring diagram</title>
  <desc id="diagram-description">Arduino Uno header and component terminal assignments from the robot design, with hardware wiring guidance.</desc>
  <style>
    text { font: 13px sans-serif; fill: ${INK}; }
    .mono { font-family: monospace; }
    .headline { font-size: 40px; font-weight: 700; }
    .kicker { font-size: 12px; letter-spacing: 2px; font-weight: 700; fill: ${TEAL}; }
    .card-title { font-size: 15px; font-weight: 700; }
    .quiet { fill: ${MUTED}; font-size: 12px; }
    .pin-label { font-size: 13px; font-weight: 700; }
    .outline { fill: #fff; stroke: ${RULE}; }
  </style>
  <rect width="${WIDTH}" height="${height}" fill="#fff"/>
  <rect x="${LEFT}" y="37" width="21" height="4" fill="${TEAL}"/>
  ${text(LEFT + 31, 43, 'ROBOARENA', 'kicker')}
  ${text(LEFT - 1, 89, 'Wiring diagram', 'headline')}
  ${text(RIGHT, 86, `${assigned.length} / ${pins.length} pins assigned`, 'mono quiet', 'text-anchor="end"')}
  ${line(LEFT, 106, RIGHT, 106)}
  <path d="M${LEFT} 128h20" fill="none" stroke="${TEAL}" stroke-width="1.8"/>
  ${text(LEFT + 27, 132, 'Signal connection', 'quiet')}
  <path d="M203 128h20" fill="none" stroke="${VIRTUAL}" stroke-width="1.8" stroke-dasharray="5 3"/>
  ${text(230, 132, 'Virtual motor connection', 'quiet')}
  ${text(RIGHT, 132, 'Solid 5V and GND terminals share the board rails.', 'quiet', 'text-anchor="end"')}
  ${text(LEFT, 172, 'BOARD HEADER', 'kicker')}
  ${text(PART_EDGE, 172, 'COMPONENT TERMINALS', 'kicker')}
  ${boards.length === 1 ? routedTraces(components, activePins) : ''}
  ${boardCard(boardStatus, activePins, boards.length === 1 ? rails : new Set())}
  ${components.map((component) => componentCard(component, boards.length === 1)).join('')}
  ${components.length === 0 ? `
    <rect x="${PART_EDGE}" y="${CARD_TOP}" width="${RIGHT - PART_EDGE}" height="76" rx="4" class="outline"/>
    ${text(PART_EDGE + 16, CARD_TOP + 28, 'No component terminals', 'card-title')}
    ${text(PART_EDGE + 16, CARD_TOP + 49, 'Add a motor or sensor in Build to assign pins.', 'quiet')}
  ` : ''}
  <rect x="${LEFT}" y="${notesY}" width="${RIGHT - LEFT}" height="${notesHeight}" rx="4" fill="${hasMotor ? '#faf4e8' : WASH}"/>
  <rect x="${LEFT}" y="${notesY}" width="4" height="${notesHeight}" rx="2" fill="${hasMotor ? WARNING : TEAL}"/>
  ${text(LEFT + 16, notesY + 23, 'Before applying power', 'card-title')}
  ${advice.map((entry, index) => text(LEFT + 16, notesY + 46 + index * 18, entry)).join('')}
</svg>
`;
}
