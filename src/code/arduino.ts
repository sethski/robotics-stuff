import {
  ifNotIn,
  snippetCompletion,
  type Completion,
  type CompletionSource,
} from '@codemirror/autocomplete';
import type { WiringSignal } from './wiring';

const FUNCTIONS = [
  ['setup', '', 'Set pin modes and initialize the sketch. Runs once.'],
  ['loop', '', 'Read sensors and drive the robot. Runs repeatedly.'],
  ['pinMode', 'pin, mode', 'Pins start as INPUT. Set OUTPUT before digitalWrite to drive a signal.'],
  ['digitalRead', 'pin', 'Read HIGH or LOW from a pin.'],
  ['digitalWrite', 'pin, value', 'Write HIGH or LOW. On an input, this controls the pull-up resistor.'],
  ['analogRead', 'pin', 'Read a sensor value from 0 to 1023.'],
  ['analogWrite', 'pin, speed', 'Select OUTPUT and set PWM from 0 to 255.'],
  ['delay', 'ms', 'Pause the sketch for a number of milliseconds.'],
  ['delayMicroseconds', 'us', 'Pause the sketch. The simulator uses millisecond resolution.'],
  ['millis', '', 'Read the milliseconds elapsed since the sketch started.'],
  ['pulseIn', 'pin, value', 'Read one HIGH echo in microseconds after a HIGH to LOW trigger.'],
  ['constrain', 'value, low, high', 'Limit a number to a range.'],
  ['abs', 'value', 'Get the absolute value of a number.'],
  ['min', 'a, b', 'Get the smaller of two numbers.'],
  ['max', 'a, b', 'Get the larger of two numbers.'],
  ['map', 'value, fromLow, fromHigh, toLow, toHigh', 'Scale a number from one range to another.'],
  ['Serial.begin', 'baud', 'Initialize serial output.'],
  ['Serial.print', 'value', 'Write a value to the Race serial log.'],
  ['Serial.println', 'value', 'Write a value and a newline to the Race serial log.'],
] as const;

const TYPES = ['void', 'bool', 'boolean', 'byte', 'int', 'short', 'long', 'unsigned', 'float', 'double', 'uint8_t', 'uint16_t', 'uint32_t'];
const KEYWORDS = ['const', 'if', 'else', 'true', 'false'];
const CONSTANTS = ['HIGH', 'LOW', 'INPUT', 'INPUT_PULLUP', 'OUTPUT', 'LED_BUILTIN', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'];

const ARDUINO_COMPLETIONS: Completion[] = [
  ...FUNCTIONS.map(([name, args, info]) => {
    const fields = args ? args.split(', ').map((arg) => '${' + arg + '}').join(', ') : '';
    return snippetCompletion(name + '(' + fields + ')${0}', {
      label: name,
      type: 'function',
      detail: '(' + args + ')',
      info,
    });
  }),
  ...TYPES.map((label) => ({ label, type: 'type' })),
  ...KEYWORDS.map((label) => ({ label, type: 'keyword' })),
  ...CONSTANTS.map((label) => ({ label, type: 'constant' })),
];

export function arduinoCompletionSource(getSignals: () => WiringSignal[]): CompletionSource {
  return ifNotIn(['LineComment', 'BlockComment', 'String', 'RawString', 'CharLiteral'], (context) => {
    const word = context.matchBefore(/(?:Serial\.)?\w*$/);
    if (!word || (word.from === word.to && !context.explicit)) return null;

    const signals: Completion[] = getSignals().map(({ name, label, pin, value }) => ({
      label: name,
      type: 'constant',
      displayLabel: value,
      detail: pin + ' · ' + label,
      info: 'Insert the value for this wired pin.',
      apply: value,
    }));

    return {
      from: word.from,
      options: [...ARDUINO_COMPLETIONS, ...signals],
      validFor: /^(?:Serial\.)?\w*$/,
    };
  });
}

const QUICK_REFERENCE = new Set(['setup', 'loop', 'pinMode', 'analogRead', 'analogWrite', 'delay', 'Serial.println']);

export const arduinoReference = FUNCTIONS
  .filter(([name]) => QUICK_REFERENCE.has(name))
  .map(([name, args, description]) => {
    const returnType = name === 'setup' || name === 'loop' ? 'void ' : '';
    return { signature: returnType + name + '(' + args + ')', description };
  });
