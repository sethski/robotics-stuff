import { SketchError } from './runtimeTokens';

export type Board = {
  time: number;
  wake: number;
  pc: number;
  slots: number[];
  inputs: Readonly<Record<number, number>>;
  outputs: Record<number, number>;
  modes: Record<number, number>;
  serial: string[];
};

export type Instruction = (board: Board) => void;

export const constants = new Map(Object.entries({
  HIGH: 1, LOW: 0, true: 1, false: 0, INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2,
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
      const value = b.inputs[n] ?? b.outputs[n] ?? (b.modes[n] === 2 ? 1 : 0);
      return Number(value !== 0);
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
      // The simulated ultrasonic sensor reports its HIGH pulse width in microseconds.
      const duration = b.inputs[pin(n, line)] ?? 0;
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
    },
  },
  digitalWrite: {
    arity: [2], action: true,
    run(b, [n, value], line) { b.outputs[pin(n, line)] = value ? 255 : 0; },
  },
  analogWrite: {
    arity: [2], action: true,
    run(b, [n, value], line) { b.outputs[pin(n, line)] = clamp(Math.trunc(value), 0, 255); },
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
    time: 0, wake: 0, pc: 0, slots: [], inputs: {}, outputs: {}, modes: {}, serial: [],
  };
  // Branch addresses are local to each section.
  const sections = [globals, setup, loop];
  let section = 0;
  return {
    step(ms: number, inputs: Readonly<Record<number, number>>) {
      if (!Number.isFinite(ms) || ms < 0) throw new SketchError(1, 'Invalid simulation timestep.');
      board.inputs = inputs;
      board.serial = [];
      while (board.time + clockToleranceMs >= board.wake) {
        const program = sections[section];
        if (board.pc < program.length) program[board.pc++](board);
        if (board.pc === program.length) {
          board.pc = 0;
          if (program === loop) break;
          section++;
        }
      }
      board.time += ms;
      return { outputs: { ...board.outputs }, serial: board.serial };
    },
  };
}
