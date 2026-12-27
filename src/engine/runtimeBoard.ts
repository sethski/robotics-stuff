import { UNO_PINS } from '../design/pins';
import { SketchError } from './runtimeTokens';

type Ultrasonic = Readonly<{ trigger: number; echo: number; durationUs: number }>;
const INPUT = 0, OUTPUT = 1, INPUT_PULLUP = 2;
const pwmPins = new Set(UNO_PINS
  .filter(pin => pin.kinds.includes('pwm'))
  .map(pin => Number(pin.id.slice(1))));

export type Board = {
  time: number;
  wake: number;
  pc: number;
  slots: number[];
  inputs: Readonly<Record<number, number>>;
  outputs: Record<number, number>;
  modes: Record<number, number>;
  sensor?: Ultrasonic;
  triggerHigh?: number;
  echoPending: boolean;
  serial: string[];
};

// A number skips the else arm. It only changes the program counter and takes no time.
export type Instruction = number | ((board: Board) => void);

export const constants = new Map(Object.entries({
  HIGH: 1, LOW: 0, true: 1, false: 0, INPUT, OUTPUT, INPUT_PULLUP,
  LED_BUILTIN: 13, A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19,
}));

function pin(n: number, line: number) {
  if (!Number.isInteger(n) || n < 0 || n > 19) {
    throw new SketchError(line, 'Use an Uno pin from 0 to 13 or A0 to A5.');
  }
  return n;
}

function clamp(n: number, low: number, high: number) {
  return Math.max(low, Math.min(high, n));
}

type Api = {
  arity: number[];
  action?: boolean;
  run: (board: Board, args: number[], line: number) => number | void;
};

// Fractional fixed ticks can land just below an integer (e.g. 60 × 1000/60).
const clockToleranceMs = 1e-6;

export const api = new Map<string, Api>(Object.entries({
  millis: { arity: [0], run: b => Math.floor(b.time + clockToleranceMs) },
  digitalRead: {
    arity: [1],
    run(b, [n], line) {
      pin(n, line);
      if (b.modes[n] === OUTPUT) return Number(!!b.outputs[n]);
      if (b.inputs[n] === undefined) return Number(b.modes[n] === INPUT_PULLUP);
      // Analog channels supply ten-bit samples. Approximate a digital threshold at half scale.
      return Number(n >= 14 ? b.inputs[n] >= 512 : b.inputs[n] !== 0);
    },
  },
  analogRead: {
    arity: [1],
    run(b, [n], line) {
      const input = pin(n, line);
      const channel = input < 6 ? input + 14 : input;
      if (channel < 14) throw new SketchError(line, 'analogRead needs an analog pin A0 to A5.');
      return clamp(Math.trunc(b.inputs[channel] ?? 0), 0, 1023);
    },
  },
  pulseIn: {
    arity: [2, 3],
    run(b, [n, level, timeout = 1_000_000], line) {
      pin(n, line);
      if (!b.echoPending || b.sensor?.echo !== n || b.modes[n] === OUTPUT) return 0;
      b.echoPending = false;
      const duration = b.sensor.durationUs;
      return level && duration <= timeout ? Math.trunc(duration) : 0;
    },
  },
  constrain: { arity: [3], run: (_, [v, lo, hi]) => clamp(v, lo, hi) },
  abs: { arity: [1], run: (_, [n]) => Math.abs(n) },
  min: { arity: [2], run: (_, [x, y]) => Math.min(x, y) },
  max: { arity: [2], run: (_, [x, y]) => Math.max(x, y) },
  map: {
    arity: [5],
    run(_, [x, lo, hi, a, z], line) {
      if (hi === lo) throw new SketchError(line, 'map needs two different input limits.');
      return Math.trunc((x - lo) * (z - a) / (hi - lo)) + a;
    },
  },
  pinMode: {
    arity: [2], action: true,
    run(b, [n, mode], line) {
      if (![0, 1, 2].includes(mode)) throw new SketchError(line, 'Use INPUT, OUTPUT or INPUT_PULLUP.');
      b.modes[pin(n, line)] = mode;
      if (mode !== OUTPUT) {
        delete b.outputs[n];
        if (b.triggerHigh === n) b.triggerHigh = undefined;
      }
    },
  },
  digitalWrite: {
    arity: [2], action: true,
    run(b, [n, value], line) {
      pin(n, line);
      if (b.modes[n] !== OUTPUT) {
        b.modes[n] = value ? INPUT_PULLUP : INPUT;
        return;
      }
      b.outputs[n] = value ? 255 : 0;
      if (b.sensor?.trigger === n) {
        // Model one echo on the falling edge of a digital trigger pulse.
        if (value) b.triggerHigh = n;
        else if (b.triggerHigh === n) {
          b.triggerHigh = undefined;
          b.echoPending = true;
        }
      }
    },
  },
  analogWrite: {
    arity: [2], action: true,
    run(b, [n, value], line) {
      b.modes[pin(n, line)] = OUTPUT;
      if (b.triggerHigh === n) b.triggerHigh = undefined;
      // ArduinoCore-avr falls back to a digital level when the pin has no PWM timer.
      b.outputs[n] = pwmPins.has(n) ? clamp(Math.trunc(value), 0, 255) : value < 128 ? 0 : 255;
    },
  },
  delay: { arity: [1], action: true, run: (b, [ms], line) => sleep(b, ms, line) },
  delayMicroseconds: { arity: [1], action: true, run: (b, [us], line) => sleep(b, us / 1000, line) },
  'Serial.begin': {
    arity: [1], action: true,
    run(_, [baud], line) {
      if (baud <= 0) throw new SketchError(line, 'Use a positive serial baud rate.');
    },
  },
} satisfies Record<string, Api>));

function sleep(board: Board, ms: number, line: number) {
  if (ms < 0 || ms > 0xffffffff) throw new SketchError(line, 'Use a delay from 0 to 4294967295 ms.');
  board.wake = board.time + Math.trunc(ms);
}

// All jumps go forward. At most one pass over startup + loop can run per tick.
export function startBoard(globals: Instruction[], setup: Instruction[], loop: Instruction[]) {
  const board: Board = {
    time: 0, wake: 0, pc: 0, slots: [], inputs: {}, outputs: {}, modes: {}, serial: [], echoPending: false,
  };
  // Branch addresses are local to each section.
  const sections = [globals, setup, loop];
  const maxSteps = globals.length + setup.length + loop.length + sections.length;
  let section = 0;
  return {
    step(ms: number, inputs: Readonly<Record<number, number>>, sensor?: Ultrasonic) {
      if (!Number.isFinite(ms) || ms < 0) throw new SketchError(1, 'Invalid simulation timestep.');
      board.inputs = inputs;
      if (sensor?.trigger !== board.triggerHigh) board.triggerHigh = undefined;
      board.sensor = sensor;
      board.echoPending = false;
      board.serial = [];
      let remaining = maxSteps;
      while (true) {
        if (--remaining < 0) throw new SketchError(1, 'Sketch exceeded the instruction limit.');
        const program = sections[section];
        const op = program[board.pc];
        if (board.pc === program.length) {
          board.pc = 0;
          if (program === loop) break;
          section++;
        } else if (typeof op === 'number') {
          // Resolve jumps even when a final delay has already put the sketch to sleep.
          board.pc = op;
        } else {
          if (board.time + clockToleranceMs < board.wake) break;
          board.pc++;
          op(board);
        }
      }
      board.time += ms;
      return { outputs: { ...board.outputs }, serial: board.serial };
    },
  };
}
