import { CompletionContext } from '@codemirror/autocomplete';
import { cpp } from '@codemirror/lang-cpp';
import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { arduinoCompletionSource } from '../../src/code/arduino';
import { wiringSignals } from '../../src/code/wiring';
import { reassignPin } from '../../src/design/pins';
import { seedPlacedStarter } from '../../src/design/seedPlacedStarter';

function context(doc: string) {
  const state = EditorState.create({ doc, extensions: cpp() });
  return new CompletionContext(state, doc.length, true);
}

describe('Arduino autocomplete', () => {
  it('offers Arduino calls, including methods after Serial.', async () => {
    const suggest = arduinoCompletionSource(() => []);
    const result = await suggest(context('  Serial.pr'));
    expect(result?.from).toBe(2);
    expect(result?.options).toContainEqual(expect.objectContaining({
      label: 'Serial.println',
      type: 'function',
    }));
    expect(await suggest(context('// do not complete in comments'))).toBeNull();
  });

  it('inserts distinct live motor pin values after rewiring', async () => {
    let design = seedPlacedStarter();
    const suggest = arduinoCompletionSource(() => wiringSignals(design));
    const before = await suggest(context('analogWrite(LEFT_M'));
    expect(before?.options).toContainEqual(expect.objectContaining({ label: 'LEFT_MOTOR', apply: '3' }));
    expect(before?.options).toContainEqual(expect.objectContaining({ label: 'RIGHT_MOTOR', apply: '5' }));

    const leftMotor = design.parts.find((part) => part.partId === 'dc-motor')!;
    design = reassignPin(design, leftMotor.instanceId, 'pwm', 'D9');
    const updated = await suggest(context('analogWrite(LEFT_M'));
    expect(updated?.options).toContainEqual(expect.objectContaining({ label: 'LEFT_MOTOR', apply: '9' }));
    expect(updated?.options).toContainEqual(expect.objectContaining({ label: 'RIGHT_MOTOR', apply: '5' }));
  });
});
