// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest';
import {
  edit, loadCourse, makeTrack, STARTER_COURSE, STARTER_TRACK,
} from '../../src/race/track';

const straight = { cells: [{ x: 2, y: 3 }, { x: 10, y: 3 }], walls: [] };
const bend = { x: 6, y: 6 };

beforeEach(() => localStorage.clear());

it('places the starter in the middle of the first cell facing along the straight', () => {
  expect(STARTER_TRACK.points[0]).toEqual({ x: 2.5, y: 8.5 });
  expect(STARTER_TRACK.points[1].x).toBeGreaterThan(2.5);
  expect(STARTER_TRACK.points[1].y).toBe(8.5);
  expect(STARTER_TRACK.points.at(-1)).toEqual({ x: 14.5, y: 8.5 });
});

it('inserts smooth bends into the closest segment and erases them', () => {
  const corner = edit(straight, 'Line', bend);
  expect(makeTrack(corner).points.length).toBeGreaterThan(3);
  expect(edit(corner, 'Line', { x: 9, y: 4 }).cells[2]).toEqual({ x: 9, y: 4 });
  expect(edit(corner, 'Erase', bend)).toEqual(straight);
  expect(edit(straight, 'Erase', straight.cells[0])).toBe(straight);
});

it('protects occupied cells and allows moving either endpoint', () => {
  const wall = edit(straight, 'Wall', bend);
  expect(wall.walls).toEqual([bend]);
  expect(edit(wall, 'Start', bend)).toBe(wall);
  expect(edit(wall, 'Erase', bend)).toEqual(straight);
  expect(edit(straight, 'Finish', straight.cells[0])).toBe(straight);
  expect(edit(straight, 'Start', bend).cells[0]).toEqual(bend);
  expect(edit(straight, 'Finish', bend).cells.at(-1)).toEqual(bend);
});

it('remembers which track to run without overwriting the custom course', () => {
  localStorage.setItem('roboarena.track.v1', JSON.stringify({ saved: STARTER_COURSE, custom: true }));
  expect(loadCourse()).toEqual({ saved: STARTER_COURSE, custom: true });
  localStorage.setItem('roboarena.track.v1', JSON.stringify({ saved: STARTER_COURSE, custom: false }));
  expect(loadCourse()).toEqual({ saved: STARTER_COURSE, custom: false });
});

it('rejects damaged saves, duplicated cells and out-of-grid walls', () => {
  localStorage.setItem('roboarena.track.v1', '{');
  expect(loadCourse()).toEqual({ custom: false });
  for (const p of [straight.cells[0], { x: -1, y: 3 }, { x: 1.5, y: 2 }]) {
    localStorage.setItem('roboarena.track.v1', JSON.stringify({ saved: { ...straight, walls: [p] }, custom: true }));
    expect(loadCourse()).toEqual({ custom: false });
  }
});

it('never creates zero-length segments when a custom bend reverses direction', () => {
  const course = edit(straight, 'Line', { x: 15, y: 3 });
  const { points } = makeTrack(course);
  for (let i = 1; i < points.length; i++) expect(points[i]).not.toEqual(points[i - 1]);
});
