import { Box3, Line3, Ray, Vector3 } from 'three';
import type { Track } from '../race/track';

export const CELL_CM = 25;
const RADIUS = 0.36; // 9 cm circular collision hull
const LINE_WIDTH = 0.22;
const point = (x: number, y: number) => new Vector3(x, y, 0);

export function simulationCourse(track: Track) {
  const { width, height } = track;
  const bounds = new Box3(new Vector3(0, 0, -1), new Vector3(width, height, 1));
  const walls = track.walls.map(({ x, y }) => ({
    box: new Box3(new Vector3(x, y, -1), new Vector3(x + 1, y + 1, 1)),
    corners: [point(x, y), point(x + 1, y), point(x, y + 1), point(x + 1, y + 1)],
  }));
  const vertices = track.points.map(p => point(p.x, p.y));
  const line = vertices.slice(1).map((p, i) => new Line3(vertices[i], p));
  if (!line.length || line.some(s => !(s.distance() > 0))) {
    throw new Error('Set a start and a distinct finish on the track.');
  }

  const closest = new Vector3();
  function distanceToLine(p: Vector3) {
    let nearest = Infinity;
    for (const segment of line) {
      segment.closestPointToPoint(p, true, closest);
      nearest = Math.min(nearest, p.distanceToSquared(closest));
    }
    return Math.sqrt(nearest);
  }

  function ir(p: Vector3) {
    return Math.round(1023 * Math.max(0, 1 - distanceToLine(p) / (LINE_WIDTH / 2)));
  }

  function sonar(origin: Vector3, angle: number) {
    const ray = new Ray(origin, point(Math.cos(angle), Math.sin(angle)));
    let distance = 400 / CELL_CM;
    for (const box of [bounds, ...walls.map(w => w.box)]) {
      const hit = ray.intersectBox(box, closest);
      if (hit) distance = Math.min(distance, origin.distanceTo(hit));
    }
    return Math.round(distance * CELL_CM);
  }

  function collides(from: Vector3, to: Vector3, turn: number) {
    const motion = new Line3(from, to);
    // Sweep the whole chord. Its maximum deviation from the drive arc
    // (sagitta) is included in the radius, even in a grazing turn.
    const radius = RADIUS + motion.distance() * Math.tan(Math.abs(turn) / 4) / 2;
    if (Math.min(to.x, to.y, width - to.x, height - to.y) <= radius) return true;
    // A step is shorter than the hull radius. Closest approach to a
    // rectangle therefore occurs at an endpoint or beside a corner.
    return walls.some(({ box, corners }) => box.distanceToPoint(to) <= radius
      || box.distanceToPoint(from) <= radius
      || corners.some(p => motion.closestPointToPoint(p, true, closest).distanceTo(p) <= radius));
  }

  // Subdivide long straights too. Crossing the finish, or another branch of
  // a self-intersecting path, cannot bypass an unvisited stretch of line.
  const gates: Line3[] = [];
  for (const segment of line) {
    const count = Math.ceil(segment.distance() / 0.25);
    for (let i = 0; i < count; i++) {
      gates.push(new Line3(segment.at(i / count, new Vector3()), segment.at((i + 1) / count, new Vector3())));
    }
  }
  const length = gates.reduce((sum, gate) => sum + gate.distance(), 0);
  let next = 0;
  let passed = 0;
  let best = 0;
  function progress(p: Vector3) {
    while (next < gates.length) {
      const gate = gates[next];
      const t = gate.closestPointToPointParameter(p, true);
      if (gate.at(t, closest).distanceTo(p) > 0.32) break;
      best = Math.max(best, (passed + gate.distance() * t) / length);
      if (t < 1) break;
      passed += gate.distance();
      next++;
    }
    return next === gates.length ? 1 : Math.min(best, 0.999);
  }

  return { ir, sonar, collides, distanceToLine, progress };
}
