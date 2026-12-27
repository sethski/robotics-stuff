// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createEmptyDesign } from '../../src/design/createDesign';
import { seedLegacy } from '../storage';
import { seedPlacedStarter } from '../../src/design/seedPlacedStarter';
import { starterSketch } from '../../src/engine/simulation';
import * as project from '../../src/shell/project';
import { Race } from '../../src/race/Race';
import { loadWorkspace } from '../../src/state/workspace';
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
  seedLegacy(design);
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
  expect(button('Export trace CSV').disabled).toBe(false);
});

it('saves a keyboard-placed obstacle and reports the resulting failure', () => {
  render();
  click('Edit track');
  click('New straight track');
  click('Wall');
  const grid = mount.querySelector('[role="application"]')!;
  act(() => { grid.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  click('Save track');
  expect(loadWorkspace()?.selection.saved?.walls).toEqual([{ x: 8, y: 5 }]);
  click('Start race');
  advance(5);
  expect(mount.querySelector('[role="alert"]')?.textContent).toContain('Wall collision');
  seek(0);
  expect(mount.querySelector('.race-clock')?.textContent).toBe('00:00.00');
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

it('records every tick even when the graph samples fewer points, without serial text', () => {
  const save = vi.spyOn(project, 'download').mockImplementation(() => {});
  try {
    render(false, seedPlacedStarter(), 'void setup() {} void loop() { Serial.println("=private"); }');
    expect(button('Export trace CSV').disabled).toBe(true);
    click('Step');
    click('Export trace CSV');
    const first = save.mock.calls[0][1].trim().split('\r\n');
    expect(first).toHaveLength(2);
    expect(first[1].split(',')[0]).toBe('20');
    expect(mount.querySelector('pre')?.textContent).toContain('=private');
    expect(first[1]).not.toContain('private');
    click('Resume');
    expect(button('Export trace CSV').disabled).toBe(true);
    advance(5);
    click('Pause');
    click('Export trace CSV');
    const rows = save.mock.calls[1][1].trim().split('\r\n').slice(1);
    expect(rows.length).toBeGreaterThan(240);
    const elapsedMs = Number(rows.at(-1)!.split(',')[0]);
    expect(mount.querySelector('.race-clock')?.textContent).toBe('00:0' + (elapsedMs / 1000).toFixed(2));
    expect(rows.every((row, i) => Number(row.split(',')[0]) === (i + 1) * 20)).toBe(true);
    const traces = mount.querySelectorAll('.race-scope polyline');
    expect(traces.length).toBe(2);
    expect(traces[0].getAttribute('points')?.split(' ')).toHaveLength(101);
    click('Restart');
    click('Pause');
    expect(button('Export trace CSV').disabled).toBe(true);
    click('Start race');
    advance(91);
    click('Export trace CSV');
    const timeout = save.mock.calls[2][1].trim().split('\r\n');
    expect(timeout).toHaveLength(4501);
    expect(timeout.at(-1)).toMatch(/^90000,.*,failed$/);
  } finally {
    save.mockRestore();
  }
});

function seek(tick: number) {
  const history = mount.querySelector<HTMLInputElement>('input[aria-label="Run history"]')!;
  act(() => {
    history.valueAsNumber = tick;
    history.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

it('reviews pose, scope and PWM together, then resumes from the paused tick', () => {
  render();
  const snapshot = () => [
    mount.querySelector('.race-clock')?.textContent,
    mount.querySelector('.race-map svg > g:last-child')?.getAttribute('transform'),
    mount.querySelector('.race-scope')?.innerHTML,
    ...Array.from(mount.querySelectorAll('.race-signal'), signal => signal.textContent),
  ];
  const initial = snapshot();
  click('Step');
  const first = snapshot();
  click('Resume');
  advance(4);
  click('Pause');
  const paused = snapshot();
  expect(paused).not.toEqual(first);
  seek(0);
  expect(snapshot()).toEqual(initial);
  expect(mount.textContent).toContain('Review time');
  click('Step');
  expect(snapshot()).toEqual(first);
  click('Latest');
  expect(snapshot()).toEqual(paused);
  seek(1);
  click('Resume');
  expect(snapshot()).toEqual(paused);
  expect(mount.querySelector('input[type="range"]')).toBeNull();
});

it('keeps the finish verdict and actual finish time visible during review', () => {
  render(true);
  advance(30);
  const result = mount.querySelector('.race-success')!.textContent;
  seek(1);
  expect(mount.querySelector('.race-clock')?.textContent).toBe('00:00.02');
  expect(mount.querySelector('.race-success')?.textContent).toBe(result);
  expect(mount.textContent).toContain('Finished');
  click('Race again');
  expect(mount.querySelector('.race-clock')?.textContent).toBe('00:00.00');
  expect(mount.textContent).not.toContain('Review time');
});

it('keeps the requested speed on slow visible frames and skips hidden time', () => {
  const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  try {
    render(true);
    const speed = mount.querySelector<HTMLSelectElement>('[aria-label="Playback speed"]')!;
    act(() => {
      speed.value = '4';
      speed.dispatchEvent(new Event('change', { bubbles: true }));
    });
    act(() => frame(350));
    expect(mount.querySelector('.race-clock')?.textContent).toBe('00:01.40');
    hidden.mockReturnValue(true);
    act(() => frame(1000));
    expect(mount.querySelector('.race-clock')?.textContent).toBe('00:01.40');
    hidden.mockReturnValue(false);
    clock.mockReturnValue(10000);
    document.dispatchEvent(new Event('visibilitychange'));
    act(() => frame(10050));
    expect(mount.querySelector('.race-clock')?.textContent).toBe('00:01.60');
    // Limit work on unusually long frames even if no visibility event fired.
    act(() => frame(30000));
    expect(mount.querySelector('.race-clock')?.textContent).toBe('00:03.60');
  } finally {
    hidden.mockRestore();
    clock.mockRestore();
  }
});
