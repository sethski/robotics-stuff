import type { SimulationFrame } from '../engine/simulation';

export type Sample = Omit<SimulationFrame, 'serial' | 'reason'>;

export class RunTrace {
  private readonly samples: Sample[] = [];

  record(frame: SimulationFrame) {
    if (this.samples.length === 4500) return;
    const { elapsedMs, x, y, heading, progress, leftIR, rightIR, distanceCm,
      leftPWM, rightPWM, collisions, offTrack, status } = frame;
    this.samples.push({ elapsedMs, x, y, heading, progress, leftIR, rightIR, distanceCm,
      leftPWM, rightPWM, collisions, offTrack, status });
  }

  get length() {
    return this.samples.length;
  }

  atTick(tick: number) {
    return this.samples[tick - 1];
  }

  // Redraw only a short window. Walk backwards so a manual step always
  // appears at the right edge, including between decimation intervals.
  recent(tick = this.length) {
    const points = [];
    for (let i = tick - 1; i >= 0 && points.length <= 100; i -= 2) {
      points.push(this.samples[i]);
    }
    return points;
  }

  csv() {
    const header = 'elapsed_ms,x_cells,y_cells,heading_rad,progress,left_ir,right_ir,distance_cm,left_pwm,right_pwm,collisions,off_track,status';
    return [header, ...this.samples.map(s => [
      s.elapsedMs, s.x, s.y, s.heading, s.progress, s.leftIR, s.rightIR, s.distanceCm,
      s.leftPWM, s.rightPWM, s.collisions, s.offTrack, s.status,
    ].join(','))].join('\r\n') + '\r\n';
  }
}
