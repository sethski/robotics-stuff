import type { SensorFault } from '../engine/simulation';

export interface Point { x: number; y: number }

export interface Track {
  name: string;
  width: number;
  height: number;
  points: Point[];
  walls: Point[];
}

// The editor stores cell indices. Physics and the drawing share one continuous
// centerline, so the IR sensors see exactly the same bends as the driver.
export interface Course {
  cells: Point[];
  walls: Point[];
}

export const WIDTH = 17;
export const HEIGHT = 11;
export const STARTER_COURSE: Course = {
  cells: [[2, 8], [6, 8], [6, 5], [2, 5], [2, 1], [14, 1],
    [14, 5], [10, 5], [10, 8], [14, 8]].map(([x, y]) => ({ x, y })),
  walls: [[4, 3], [5, 3], [8, 6], [8, 7], [8, 8], [11, 3], [12, 3]]
    .map(([x, y]) => ({ x, y })),
};

function mix(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function bendEdge(corner: Point, adjacent: Point) {
  const length = Math.hypot(corner.x - adjacent.x, corner.y - adjacent.y);
  return mix(corner, adjacent, Math.min(0.48, 1.5 / length));
}

export function makeTrack({ cells, walls }: Course, name = 'Custom track'): Track {
  const vertices = cells.map(({ x, y }) => ({ x: x + 0.5, y: y + 0.5 }));
  const points: Point[] = [];
  vertices.forEach((corner, i) => {
    if (!i || i === vertices.length - 1) {
      points.push(corner);
      return;
    }
    const a = bendEdge(corner, vertices[i - 1]);
    const b = bendEdge(corner, vertices[i + 1]);
    // A turn straight back on itself has no arc. Keep the hard corner
    // instead of generating duplicate samples at the midpoint.
    if (Math.hypot(a.x - b.x, a.y - b.y) < 1e-8) {
      points.push(corner);
      return;
    }
    for (let s = 0; s <= 17; s++) {
      const t = s / 17;
      points.push(mix(mix(a, corner, t), mix(corner, b, t), t));
    }
  });
  return { name, width: WIDTH, height: HEIGHT, points, walls };
}

export const STARTER_TRACK = makeTrack(STARTER_COURSE, 'Twin Bend');

export type Tool = 'Line' | 'Wall' | 'Start' | 'Finish' | 'Erase';

export function sameCell(a: Point, b: Point) {
  return a.x === b.x && a.y === b.y;
}

function inGrid(p: Point) {
  return p && Number.isInteger(p.x) && Number.isInteger(p.y)
    && p.x >= 0 && p.x < WIDTH && p.y >= 0 && p.y < HEIGHT;
}

function distanceToSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  const q = mix(a, b, Math.max(0, Math.min(t, 1)));
  return Math.hypot(p.x - q.x, p.y - q.y);
}

// Add a bend to the nearest segment. Start and finish are always explicit,
// even on a two-point course, and never share a cell with a wall.
export function edit(course: Course, tool: Tool, p: Point): Course {
  if (!inGrid(p)) return course;
  const { cells, walls } = course;
  const hit = cells.findIndex(c => sameCell(p, c));
  const wall = walls.some(w => sameCell(p, w));
  if (tool === 'Erase') {
    if (wall) return { cells, walls: walls.filter(w => !sameCell(p, w)) };
    if (hit > 0 && hit < cells.length - 1) {
      return { cells: cells.filter((_, i) => i !== hit), walls };
    }
    return course;
  }
  if (wall || hit !== -1) return course;
  if (tool === 'Wall') return { cells, walls: [...walls, p] };
  const next = [...cells];
  if (tool === 'Line') {
    let nearest = Infinity;
    let index = 1;
    for (let i = 1; i < cells.length; i++) {
      const distance = distanceToSegment(p, cells[i - 1], cells[i]);
      if (distance < nearest) {
        index = i;
        nearest = distance;
      }
    }
    next.splice(index, 0, p);
  } else {
    next[tool === 'Start' ? 0 : cells.length - 1] = p;
  }
  return { cells: next, walls };
}

const STORAGE_KEY = 'roboarena.track.v1';

export type TrackSelection = { saved?: Course; custom: boolean; fault?: SensorFault };

export function parseCourse(value: unknown): Course {
  const saved = value as Partial<Course> | null;
  if (Array.isArray(saved?.cells) && saved.cells.length >= 2 && Array.isArray(saved.walls)
      && saved.cells.length + saved.walls.length <= WIDTH * HEIGHT) {
    const points = [...saved.cells, ...saved.walls];
    if (points.every(inGrid) && new Set(points.map(p => p.y * WIDTH + p.x)).size === points.length) {
      const cell = ({ x, y }: Point) => ({ x, y });
      return { cells: saved.cells.map(cell), walls: saved.walls.map(cell) };
    }
  }
  throw new Error('Invalid track. Check for duplicate or out-of-range cells.');
}

export function loadCourse(): TrackSelection {
  try {
    const { saved, custom, fault } = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      saved: saved ? parseCourse(saved) : undefined,
      custom: !!saved && custom === true,
      fault: fault === 'left' || fault === 'right' ? fault : undefined,
    };
  } catch {
    // Private browsing or a malformed save must not prevent a race.
    return { custom: false };
  }
}

export function saveCourse(saved: Course | undefined, custom: boolean, fault?: SensorFault) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ saved, custom, fault }));
    return true;
  } catch {
    return false;
  }
}
