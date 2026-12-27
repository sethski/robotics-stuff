import { Box3, Line3, Ray, Vector3 } from 'three';
import type { Track } from '../race/track';

export const CELL_CM = 25;
const RADIUS = 0.36; // 9 cm circular collision hull
const LINE_WIDTH = 0.22;
const DISTANCE_EPSILON = 1e-9; // grid cells
export const MAX_DEVIATION = 0.35;
const point = (x: number, y: number) => new Vector3(x, y, 0);

export function simulationCourse(track: Track) {
  const { width, height } = track;
  const bounds = new Box3(new Vector3(0, 0, -1), new Vector3(width, height, 1));
  const walls = track.walls.map(({ x, y }) => ({
    box: new Box3(new Vector3(x, y, -1), new Vector3(x + 1, y + 1, 1)),
    corners: [point(x, y), point(x + 1, y), point(x, y + 1), point(x + 1, y + 1)],
  }));
  const surfaces = [bounds, ...walls.map(w => w.box)];
  const vertices = track.points.map(p => point(p.x, p.y));
  const line = vertices.slice(1).map((p, i) => new Line3(vertices[i], p));
  const length = line.reduce((sum, segment) => sum + segment.distance(), 0);
  if (!line.length || !Number.isFinite(length) || line.some(segment => !segment.distanceSq())) {
    throw new Error('Set a start and a distinct finish on the track.');
  }

  const closest = new Vector3();
  const extents = line.map(s => new Box3().setFromPoints([s.start, s.end]));
  function distanceToLine(p: Vector3) {
    let nearest = Infinity;
    for (let i = 0; i < line.length; i++) {
      // Avoid projecting onto a segment that cannot beat the closest one.
      const { min, max } = extents[i];
      if (p.x < min.x - nearest || p.x > max.x + nearest ||
          p.y < min.y - nearest || p.y > max.y + nearest) continue;
      line[i].closestPointToPoint(p, true, closest);
      nearest = Math.min(nearest, p.distanceTo(closest));
    }
    return nearest;
  }

  function ir(p: Vector3) {
    return Math.round(1023 * Math.max(0, 1 - distanceToLine(p) / (LINE_WIDTH / 2)));
  }

  function sonar(origin: Vector3, angle: number) {
    const ray = new Ray(origin, point(Math.cos(angle), Math.sin(angle)));
    let distance = 400 / CELL_CM;
    for (const box of surfaces) {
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
    const edge = (p: Vector3) => Math.min(p.x, p.y, width - p.x, height - p.y);
    if (Math.min(edge(from), edge(to)) <= radius) return true;
    // A step is shorter than the hull radius. Closest approach to a
    // rectangle therefore occurs at an endpoint or beside a corner.
    return walls.some(({ box, corners }) => box.distanceToPoint(to) <= radius
      || box.distanceToPoint(from) <= radius
      || corners.some(p => motion.closestPointToPoint(p, true, closest).distanceTo(p) <= radius));
  }

  // A driver may regain the current straight after briefly leaving the
  // line. Credit the distance driven since the last update, while still
  // requiring each bend in sequence at crossings and on parallel lanes.
  const previous = vertices[0].clone();
  let next = 0;
  let passed = 0;
  let best = 0;
  let travelled = 0;
  function progress(p: Vector3) {
    const movement = previous.distanceTo(p);
    if (movement <= MAX_DEVIATION) travelled += movement;
    const limit = best + travelled + MAX_DEVIATION;
    while (next < line.length) {
      const segment = line[next];
      const size = segment.distance();
      const t = segment.closestPointToPointParameter(p, false);
      const reached = (1 - t) * size <= DISTANCE_EPSILON;
      const distance = passed + (reached ? size : Math.max(0, t) * size);
      if (distance > limit) break;

      if (reached && next === line.length - 1) {
        // Measure clearance where the robot crosses the stripe in the
        // forward direction, even if its next position is past the finish.
        const from = segment.closestPointToPointParameter(previous, false);
        if (from >= 1 || t <= from) break;
        closest.lerpVectors(previous, p, Math.min(1, (1 - from) / (t - from)));
        if (closest.distanceTo(segment.end) > MAX_DEVIATION) break;
      } else {
        segment.at(Math.max(0, Math.min(1, t)), closest);
        if (closest.distanceTo(p) > MAX_DEVIATION) break;
      }

      if (distance > best) {
        best = distance;
        travelled = 0;
      }
      if (!reached) break;
      passed = distance;
      next++;
    }
    previous.copy(p);
    return next === line.length ? 1 : Math.min(best / length, 0.999);
  }

  return { ir, sonar, collides, distanceToLine, progress };
}
