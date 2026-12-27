// @vitest-environment jsdom
import { EditorView } from '@codemirror/view';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CodeEditor } from '../../src/code/CodeEditor';
import { saveDesign } from '../../src/design/persist';
import { seedPlacedStarter } from '../../src/design/seedPlacedStarter';
import { DesignProvider } from '../../src/state/DesignContext';

const VALID = 'void setup() {}\nvoid loop() {\n  analogWrite(3, 120);\n}';
const INVALID = VALID.replace('120);', '120)');

let container: HTMLDivElement;
let root: Root;

function renderEditor(source: string, onRun = vi.fn(), onChange = vi.fn()) {
  act(() => {
    root.render(
      <DesignProvider>
        <CodeEditor source={source} onChange={onChange} onRun={onRun} starter={VALID} />
      </DesignProvider>,
    );
  });
  return { onRun, onChange };
}

function click(label: string) {
  const button = Array.from(container.querySelectorAll('button')).find((node) => node.textContent?.trim() === label);
  expect(button).toBeDefined();
  act(() => button!.click());
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
  saveDesign(seedPlacedStarter());
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('CodeEditor', () => {
  it('marks an invalid line and only runs a verified sketch', () => {
    const { onRun, onChange } = renderEditor(INVALID);
    click('Verify');
    expect(container.querySelector('[role="status"]')?.textContent).toContain('Line 3');
    expect(container.querySelector('.cm-lintRange-error')?.textContent).toBe('analogWrite(3, 120)');

    click('Run sketch');
    expect(onRun).not.toHaveBeenCalled();

    renderEditor(VALID, onRun, onChange);
    click('Run sketch');
    expect(onRun).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
    expect(container.querySelector('[role="status"]')?.textContent?.trim()).toBe('Sketch verified');
  });

  it('keeps both motor pins visible and uses the current starter after confirmation', () => {
    const { onChange } = renderEditor(INVALID);
    const pins = Array.from(container.querySelectorAll('dt'))
      .filter((term) => term.textContent?.includes('motor PWM'))
      .map((term) => [term.textContent, term.nextElementSibling?.textContent]);
    expect(pins).toEqual([['Left motor PWM', 'D3'], ['Right motor PWM', 'D5']]);

    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    click('Reset to starter');
    expect(onChange).not.toHaveBeenCalled();

    click('Reset to starter');
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(VALID);
    expect(EditorView.findFromDOM(container.querySelector('.cm-editor')!)?.state.doc.toString()).toBe(VALID);
  });
});
