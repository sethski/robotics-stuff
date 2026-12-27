import { describe, expect, it } from 'vitest';
import { compileSketch } from '../../src/engine/runtime';

const sketch = (body: string) => `void setup() {}\nvoid loop() {\n${body}\n}`;

describe('Arduino Uno sketch', () => {
  it('runs setup once per board, preserves globals and resets loop locals', () => {
    const start = compileSketch(`
      const int motor = 5;
      int count = 0;
      void setup() {
        pinMode(motor, OUTPUT);
        Serial.begin(9600);
        Serial.println("ready");
      }
      void loop() {
        int speed = 10;
        count++;
        speed += count;
        analogWrite(motor, speed);
        Serial.print("speed=");
        Serial.println(speed);
      }
    `);
    const board = start();
    const first = board.step(20, {});
    expect(board.step(20, {})).toEqual({ outputs: {5: 12}, serial: ['speed=', '12\n'] });
    expect(first).toEqual({ outputs: {5: 11}, serial: ['ready\n', 'speed=', '11\n'] });
    expect(start().step(20, {})).toEqual(first);
  });

  it('branches on live sensor values and respects precedence and scoped variables', () => {
    const board = compileSketch(sketch(`
      bool white = digitalRead(2) == LOW;
      int speed = 10;
      if (!white && analogRead(A0) > 512) {
        int speed = 4 + 6 * 3;
        analogWrite(5, speed);
      } else if (white || 1 / 0) analogWrite(5, 300);
      else analogWrite(5, -1);
      analogWrite(6, speed);
      digitalWrite(LED_BUILTIN, white);
    `))();
    expect(board.step(20, {2:1,14:600}).outputs).toEqual({5:22, 6:10, 13:0});
    expect(board.step(20, {2:0}).outputs).toEqual({5:255, 6:10, 13:255});
  });

  it('resolves setup branches independently of global declarations and function order', () => {
    const start = compileSketch(`
      const int pin = 5;
      int speed = 30;
      void loop() { analogWrite(pin, speed); }
      void setup() {
        if (digitalRead(2)) speed = 60;
        else speed = 20;
      }
    `);
    expect(start().step(20, {2: 1}).outputs).toEqual({5: 60});
    expect(start().step(20, {2: 0}).outputs).toEqual({5: 20});
  });

  it('resumes delays in setup and inside branches with new inputs and prior locals', () => {
    const board = compileSketch(`
      void setup() { digitalWrite(5,HIGH); delay(40); }
      void loop() {
        unsigned long start = millis();
        if (digitalRead(2)) {
          delay(20);
          analogWrite(5, analogRead(A0) - start);
        }
        Serial.println(millis());
        delay(20);
      }
    `)();
    expect(board.step(20, {})).toEqual({outputs: {5:255}, serial: []});
    expect(board.step(20, {})).toEqual({outputs: {5:255}, serial: []});
    expect(board.step(20, {2:1})).toEqual({outputs: {5:255}, serial: []});
    expect(board.step(20, {14:50})).toEqual({outputs: {5:10}, serial: ['60\n']});
    expect(board.step(20, {})).toEqual({outputs: {5:10}, serial: ['80\n']});
  });

  it('agrees with delay at millisecond boundaries on a 60 Hz clock', () => {
    const board = compileSketch(`
      void setup() { delay(1000); }
      void loop() { Serial.println(millis()); }
    `)();
    for (let i = 0; i < 60; i++) expect(board.step(1000 / 60, {}).serial).toEqual([]);
    expect(board.step(1000 / 60, {}).serial).toEqual(['1000\n']);
  });

  it('reads pullups, active inputs and a missing or late echo', () => {
    const board = compileSketch(`
      void setup() { pinMode(4, INPUT_PULLUP); }
      void loop() {
        Serial.print(digitalRead(4));
        Serial.println(pulseIn(8, HIGH, 30000));
      }
    `)();
    expect(board.step(20, {}).serial).toEqual(['1', '0\n']);
    expect(board.step(20, {4: 0, 8: 30001}).serial).toEqual(['0', '0\n']);
    expect(board.step(20, {8: 1200}).serial).toEqual(['1', '1200\n']);
  });

  it('uses Arduino integer division, decimal math, analog aliases and echo duration', () => {
    const board = compileSketch(sketch(`
      delayMicroseconds(10);
      float distance = pulseIn(8, HIGH, 30000) / 58.0;
      Serial.println(distance);
      analogWrite(5, constrain(distance * 5, 0, 200));
      analogWrite(6, map(analogRead(0), 0, 1023, 0, 255));
      Serial.println(5 / 2 * 2);
    `))();
    expect(board.step(20, {8: 2929, 14: 512})).toEqual({
      outputs: {5:200, 6:127}, serial: ['50.50\n', '4\n'],
    });
  });
});

describe('diagnostics', () => {
  it.each([
    ['if (false) analogWrite(5, missing);', /missing/],
    ['constructor();', /constructor/],
    ['Serial.bad(3);', /Serial.bad/],
    ['analogWrite(5);', /analogWrite/],
    ['int speed = 3', /;/],
    ['int speed = 3; speed = speed + ;', /expression/i],
    ['const int speed = 2; speed++;', /const/i],
    ['while (true) {}', /while/],
    ['for (;;) {}', /for/],
    ['/* missing end', /comment/i],
    ['Serial.print("oops);', /string/i],
  ] as const)('rejects %s before a run', (source, message) => {
    expect(() => compileSketch(sketch(`// hello\n/* multi\nline */ ${source}`)))
      .toThrowError(expect.objectContaining({line: 5, message: expect.stringMatching(message)}));
  });

  it('requires exactly one setup and loop', () => {
    expect(() => compileSketch('void setup() {}')).toThrow(/loop/);
    expect(() => compileSketch('void loop() {}')).toThrow(/setup/);
    expect(() => compileSketch(sketch('') + 'void loop() {}')).toThrow(/loop/);
  });

  it.each(['analogWrite(5, 1 / digitalRead(2));', 'pinMode(22, OUTPUT);', 'delay(-1);'])(
    'attaches a source line at execution time for %s', source => {
      const board = compileSketch(sketch(source))();
      expect(() => board.step(20, {})).toThrowError(expect.objectContaining({line:3}));
    },
  );

  it.each(['!'.repeat(500) + '1;', '1+'.repeat(5000) + '1;', ' '.repeat(100000)])(
    'bounds pathological source %# with a line diagnostic', expression => {
      expect(() => compileSketch(sketch('int x = ' + expression)))
        .toThrowError(expect.objectContaining({line:expect.any(Number)}));
    },
  );
});
