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
      pinMode(LED_BUILTIN, OUTPUT);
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
      void setup() { pinMode(5, OUTPUT); digitalWrite(5,HIGH); delay(40); }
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

  it('resumes a terminal delay in nested branches without an extra empty tick', () => {
    const board = compileSketch(sketch(`
      Serial.println(millis());
      if (digitalRead(2)) {
        if (digitalRead(3)) delay(40);
        else delay(20);
      } else delay(0);
    `))();
    expect(board.step(20, {2: 1, 3: 1}).serial).toEqual(['0\n']);
    expect(board.step(20, {}).serial).toEqual([]);
    expect(board.step(20, {2: 1}).serial).toEqual(['40\n']);
    expect(board.step(20, {}).serial).toEqual(['60\n']);
    expect(board.step(20, {}).serial).toEqual(['80\n']);
  });

  it('runs at most one loop per tick even with many zero-length delays', () => {
    const board = compileSketch(sketch('delay(0);'.repeat(800) + 'Serial.println(millis());'))();
    expect(board.step(20, {}).serial).toEqual(['0\n']);
    expect(board.step(20, {}).serial).toEqual(['20\n']);
  });

  it('agrees with delay at millisecond boundaries on a 60 Hz clock', () => {
    const board = compileSketch(`
      void setup() { delay(1000); }
      void loop() { Serial.println(millis()); }
    `)();
    for (let i = 0; i < 60; i++) expect(board.step(1000 / 60, {}).serial).toEqual([]);
    expect(board.step(1000 / 60, {}).serial).toEqual(['1000\n']);
  });

  it('defaults to input, switches to PWM output and releases the motor on INPUT', () => {
    const board = compileSketch(sketch(`
      digitalWrite(5, HIGH);
      Serial.println(digitalRead(5));
      delay(20);
      analogWrite(5, 120);
      delay(20);
      digitalWrite(5, LOW);
      delay(20);
      pinMode(5, INPUT);
      Serial.println(digitalRead(5));
    `))();
    expect(board.step(20, {})).toEqual({ outputs: {}, serial: ['1\n'] });
    expect(board.step(20, {}).outputs).toEqual({5: 120});
    expect(board.step(20, {}).outputs).toEqual({5: 0});
    expect(board.step(20, {5: 1})).toEqual({ outputs: {}, serial: ['1\n'] });
  });

  it.each([127, 128])('preserves PWM only on Uno timer pins for analogWrite(%i)', value => {
    const writes = Array.from({ length: 20 }, (_, n) => `analogWrite(${n}, ${value});`);
    const { outputs } = compileSketch(sketch(writes.join('\n')))().step(20, {});
    for (let n = 0; n < 20; n++) {
      const pwm = [3, 5, 6, 9, 10, 11].includes(n);
      expect(outputs[n], `pin ${n}`).toBe(pwm ? value : value < 128 ? 0 : 255);
    }
  });

  it('thresholds analog sensors on a digital read while preserving digital pin levels', () => {
    const board = compileSketch(sketch(`
      pinMode(A2, INPUT_PULLUP);
      Serial.print(digitalRead(A0));
      Serial.print(digitalRead(A1));
      Serial.print(digitalRead(A2));
      Serial.print(digitalRead(2));
    `))();
    expect(board.step(20, {14: 511, 15: 512, 2: 1}).serial).toEqual(['0', '1', '1', '1']);
  });

  it('reads pullups and active inputs and only measures a fresh triggered echo', () => {
    const board = compileSketch(`
      void setup() {
        pinMode(4, INPUT_PULLUP);
        pinMode(7, OUTPUT);
      }
      void loop() {
        Serial.println(digitalRead(4));
        Serial.println(pulseIn(8, HIGH));
        digitalWrite(7, HIGH);
        delayMicroseconds(10);
        digitalWrite(7, LOW);
        Serial.println(pulseIn(A0, HIGH));
        Serial.println(pulseIn(8, HIGH, 30000));
        Serial.println(pulseIn(8, HIGH));
      }
    `)();
    const sensor = { trigger: 7, echo: 8, durationUs: 1200 };
    const zero = ['1\n', '0\n', '0\n', '0\n', '0\n'];
    expect(board.step(20, {8: 750, 14: 1023}).serial).toEqual(zero);
    expect(board.step(20, {}, {...sensor, trigger: 6}).serial).toEqual(zero);
    expect(board.step(20, {}, {...sensor, durationUs: 30001}).serial).toEqual(zero);
    expect(board.step(20, {4: 0, 14: 700}, sensor).serial)
      .toEqual(['0\n', '0\n', '0\n', '1200\n', '0\n']);
  });

  it('uses Arduino integer division, decimal math, analog aliases and echo duration', () => {
    const board = compileSketch(sketch(`
      pinMode(7, OUTPUT);
      digitalWrite(7, HIGH);
      delayMicroseconds(10);
      digitalWrite(7, LOW);
      float distance = pulseIn(8, HIGH, 30000) / 58.0;
      Serial.println(distance);
      analogWrite(5, constrain(distance * 5, 0, 200));
      analogWrite(6, map(analogRead(0), 0, 1023, 0, 255));
      Serial.println(5 / 2 * 2);
    `))();
    expect(board.step(20, {14: 512}, {trigger: 7, echo: 8, durationUs: 2929})).toEqual({
      outputs: {5:200, 6:127, 7:0}, serial: ['50.50\n', '4\n'],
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
    ['analogWrite(3 255);', /\)/],
    ['if (digitalRead(2) { analogWrite(3, 255); }', /\)/],
    ['int speed = 2.0 % 3;', /integer/i],
    ['float speed = 3; speed %= 2;', /integer/i],
    ['if (false) { int speed = 3 % (2 + 1.5); }', /integer/i],
    ['analogWrite(5, 010);', /leading zero/i],
    ['int pin = 08;', /leading zero/i],
    ['int default = 4;', /default/],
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

  it('rejects deeply nested if statements with a source diagnostic', () => {
    expect(() => compileSketch(sketch('if (true) '.repeat(200) + ';')))
      .toThrowError(expect.objectContaining({line: 3}));
  });

  it.each(['!'.repeat(500) + '1;', '1+'.repeat(5000) + '1;', ' '.repeat(100000)])(
    'bounds pathological source %# with a line diagnostic', expression => {
      expect(() => compileSketch(sketch('int x = ' + expression)))
        .toThrowError(expect.objectContaining({line:expect.any(Number)}));
    },
  );
});
