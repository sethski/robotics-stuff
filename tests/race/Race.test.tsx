// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createEmptyDesign } from '../../src/design/createDesign';
import { saveDesign } from '../../src/design/persist';
import { seedPlacedStarter } from '../../src/design/seedPlacedStarter';
import { starterSketch } from '../../src/engine/simulation';
import { Race } from '../../src/race/Race';
import { loadCourse } from '../../src/race/track';
import { DesignProvider } from '../../src/state/DesignContext';

let root: Root;
let mount: HTMLDivElement;
let frame: FrameRequestCallback;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frame = callback; return 1; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  localStorage.clear();
  mount = document.createElement('div');
  root = createRoot(mount);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

function render(autoRun = false, design = seedPlacedStarter(), source = starterSketch(design)) {
  saveDesign(design);
  act(() => root.render(<DesignProvider><Race source={source} autoRun={autoRun} /></DesignProvider>));
}

function button(label: string) {
  const found = Array.from(mount.querySelectorAll('button')).find(b =>
    (b.getAttribute('aria-label') ?? b.textContent).trim() === label);
  if (!found) throw new Error(`Missing button ${label}`);
  return found;
}

function click(label: string) {
  act(() => button(label).click());
}

function advance(seconds: number) {
  const now = performance.now();
  act(() => {
    for (let i = 1; i <= seconds * 10; i++) frame(now + i * 100);
  });
}

it('single-steps, joins serial chunks, resumes, pauses and restarts to the finish', () => {
  render();
  click('Step');
  expect(mount.textContent).toContain('00:00.02');
  expect(mount.querySelector('pre')?.textContent).toMatch(/Steering -?\d+\n/);
  click('Resume');
  advance(1);
  click('Pause');
  expect(mount.textContent).toContain('Paused');
  click('Restart');
  expect(mount.textContent).toContain('00:00.00');
  advance(30);
  expect(mount.textContent).toContain('Finished');
  expect(mount.textContent).toContain('100%');
});

it('saves a keyboard-placed obstacle and reports the resulting failure', () => {
  render();
  click('Edit track');
  click('New straight track');
  click('Wall');
  const grid = mount.querySelector('[role="application"]')!;
  act(() => { grid.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  click('Save track');
  expect(loadCourse().saved?.walls).toEqual([{ x: 8, y: 5 }]);
  click('Start race');
  advance(5);
  expect(mount.querySelector('[role="alert"]')?.textContent).toContain('Wall collision');
});

it('reports a missing chassis instead of starting an unready robot', () => {
  render(true, createEmptyDesign());
  expect(button('Start race').disabled).toBe(true);
  expect(mount.querySelector('[role="alert"]')?.textContent).toMatch(/chassis/i);
});

it('surfaces the offending sketch line when auto-run fails', () => {
  render(true, seedPlacedStarter(), 'void setup() {}\nvoid loop() { missing(); }');
  expect(mount.querySelector('[role="alert"]')?.textContent).toContain('Line 2');
});
