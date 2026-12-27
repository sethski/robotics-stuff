import type { SimulationFrame } from '../engine/simulation';
import type { RunTrace } from './trace';

const y = (value: number) => 67 - value * 64 / 1023;

export function Scope({ trace, frame }: { trace?: RunTrace; frame?: SimulationFrame }) {
  const points = trace?.recent() ?? [];
  const path = (key: 'leftIR' | 'rightIR') => points.map((p, i) =>
    `${242 - i * 2.4},${y(p[key]).toFixed(1)}`,
  ).join(' ');

  return (
    <div className="race-scope">
      <div className="race-legend">
        <span>Left IR <b>{frame?.leftIR ?? '—'}</b></span>
        <span>Right IR <b>{frame?.rightIR ?? '—'}</b></span>
      </div>
      <svg viewBox="0 0 246 70" preserveAspectRatio="none" role="img"
        aria-label="Infrared readings over the last four seconds. Solid left, dashed right. Higher readings indicate a darker surface.">
        <path stroke="#2b3840" fill="none"
          d="M2 3H242V67H2Z M2 19H242M2 35H242M2 51H242 M32 3V67M62 3V67M92 3V67M122 3V67M152 3V67M182 3V67M212 3V67" />
        {(['leftIR', 'rightIR'] as const).map(key => (
          <g key={key} className={key}>
            <polyline stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" fill="none"
              strokeDasharray={key === 'rightIR' ? '5 2' : undefined} points={path(key)} />
            {frame && <circle cx="242" cy={y(frame[key])} r="2.7" fill="currentColor" />}
          </g>
        ))}
      </svg>
      <div className="race-divisions"><span>0 – 1023</span><span>0.5 s/div</span></div>
    </div>
  );
}
