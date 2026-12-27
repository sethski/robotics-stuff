import { memo, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { HEIGHT, WIDTH, sameCell, type Point, type Track, type Course } from './track';

type Pose = Point & { heading: number };

function Robot({ pose }: { pose: Pose }) {
  return (
    <g transform={`translate(${pose.x * 100} ${pose.y * 100}) rotate(${pose.heading * 180 / Math.PI})`}>
      <circle r="58" fill="#1fe1ac" opacity=".19" />
      <circle r="54" fill="none" stroke="#098265" strokeWidth="2" />
      <path d="M59 -9L73 0L59 9Z" fill="#08755a" />
      <rect x="-36" y="-26" width="77" height="57" rx="12" fill="#0b1018" opacity=".35" />
      <rect x="-38" y="-27" width="74" height="54" rx="10" fill="#ffc141" stroke="#372b1e" strokeWidth="2" />
      {[-1, 1].map(sign => (
        <g key={sign} transform={`scale(1 ${sign})`}>
          <rect x="-24" y="23" width="32" height="15" rx="3" fill="#121820" />
          <path d="M-20 26v9m5-9v9m5-9v9m5-9v9m5-9v9m5-9v9" stroke="#59626a" strokeWidth="2" />
          <circle cx="-31" cy="19" r="2.3" fill="#372b1e" />
          <rect x="20" y="3" width="18" height="15" rx="2" fill="#243343" />
          <rect x="29" y="4" width="9" height="13" rx="2" fill="#d3d6e4" />
          <circle cx="23" cy="12" r="2" fill="#50ffd0" />
        </g>
      ))}
      <rect x="-28" y="-19" width="44" height="38" rx="4" fill="#14719a" stroke="#143447" strokeWidth="2" />
      <path d="M-24 -15h36m-36 30h36" stroke="#101823" strokeWidth="5" />
      <path d="M-24 -15h36m-36 30h36" stroke="#c6cec6" strokeDasharray="1 3" strokeWidth="2" />
      <rect x="-36" y="-11" width="14" height="13" fill="#dfe7ef" stroke="#667585" />
      <rect x="-15" y="1" width="24" height="9" rx="2" fill="#14202a" />
      <path d="M-17 -7Q3 -20 21 -13" stroke="#ff653d" strokeWidth="3" fill="none" />
      <circle cx="8" cy="-5" r="2.4" fill="#caff43" />
    </g>
  );
}

function Gate({ point, adjacent, finish }: { point: Point; adjacent: Point; finish?: boolean }) {
  const angle = Math.atan2(adjacent.y - point.y, adjacent.x - point.x) * 180 / Math.PI;
  return (
    <g transform={`translate(${point.x * 100} ${point.y * 100})`}>
      <g transform={`rotate(${angle})`}>
      {finish
        ? <rect x="-14" y="-56" width="28" height="112" fill="url(#race-checks)" stroke="#222c35" strokeWidth="3" />
        : <path d="M0 -55V55" stroke="#00755c" strokeWidth="9" />}
      </g>
      <text className="race-gate" y={point.y < 1.5 ? 92 : -74} textAnchor="middle" fontSize="26" fontWeight="bold"
        fontFamily="var(--mono)" letterSpacing="2" fill={finish ? '#202932' : '#07664f'}
        stroke="#edf1f3" strokeWidth="9" paintOrder="stroke">
        {finish ? 'FINISH' : 'START'}
      </text>
    </g>
  );
}

const CourseDrawing = memo(function CourseDrawing({ track }: { track: Track }) {
  return (
    <g>
      <defs>
        <pattern id="race-grid" width="100" height="100" patternUnits="userSpaceOnUse">
          <path d="M0 50H100M50 0V100" stroke="#dfe5e8" strokeWidth="1.5" />
          <path d="M0 100V0H100" fill="none" stroke="#cbd4da" strokeWidth="3" />
          <path d="M45 50h10M50 45v10" stroke="#acb9c0" strokeWidth="2" />
        </pattern>
        <pattern id="race-checks" width="28" height="28" patternUnits="userSpaceOnUse">
          <rect width="28" height="28" fill="#fff" />
          <path d="M0 0h14v14H0zM14 14h14v14H14z" fill="#202830" />
        </pattern>
        <pattern id="race-hazard" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="24" height="24" fill="#ffa739" />
          <rect width="12" height="24" fill="#454d56" />
        </pattern>
      </defs>
      <rect width="1700" height="1100" fill="url(#race-grid)" stroke="#bac6cd" strokeWidth="2" />
      <path d="M0 26V0H26M1674 0H1700V26M0 1074V1100H26M1674 1100H1700V1074"
        stroke="#77838c" strokeWidth="5" fill="none" />
      <polyline points={track.points.map(p => `${p.x * 100},${p.y * 100}`).join(' ')}
        stroke="#202832" strokeWidth="22" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      {track.walls.map(({ x, y }) => (
        <g key={`${x}-${y}`} transform={`translate(${100 * x} ${100 * y})`}>
          <rect x="2" y="8" width="96" height="92" rx="6" fill="#29313a" />
          <rect x="2" y="2" width="96" height="88" rx="6" fill="#56616d" stroke="#3d4751" strokeWidth="3" />
          <path d="M9 9H91" stroke="#8c99a5" strokeWidth="4" />
          <rect x="10" y="31" width="80" height="28" rx="2" fill="url(#race-hazard)" />
        </g>
      ))}
      {track.points.slice(1).map((p, i) => {
        const a = track.points[i];
        const angle = Math.atan2(p.y - a.y, p.x - a.x) * 180 / Math.PI;
        if (Math.hypot(a.x - p.x, a.y - p.y) < 2) return null;
        return (
          <path key={i} transform={`translate(${(p.x + a.x) * 50} ${(p.y + a.y) * 50}) rotate(${angle})`}
            d="M-10 -6L-4 0L-10 6M1 -6L7 0L1 6" fill="none" stroke="#bec9cf" strokeWidth="3.5" />
        );
      })}
      <Gate point={track.points[0]} adjacent={track.points[1]} />
      <Gate point={track.points.at(-1)!} adjacent={track.points.at(-2)!} finish />
    </g>
  );
});

interface Props {
  track: Track;
  pose?: Pose;
  editing?: { draft: Course; apply: (point: Point) => void };
}

export function Circuit({ track, pose, editing }: Props) {
  const [cursor, setCursor] = useState<Point>({ x: 8, y: 5 });

  function locate(event: MouseEvent<SVGSVGElement>) {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const pos = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const x = Math.floor(pos.x / 100);
    const y = Math.floor(pos.y / 100);
    if (x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT) {
      const cell = { x, y };
      if (!sameCell(cursor, cell)) setCursor(cell);
      return cell;
    }
  }

  function onKey(event: KeyboardEvent) {
    if (!editing) return;
    const { x, y } = cursor;
    switch (event.key) {
      case 'ArrowLeft': setCursor({ x: Math.max(0, x - 1), y }); break;
      case 'ArrowRight': setCursor({ x: Math.min(WIDTH - 1, x + 1), y }); break;
      case 'ArrowUp': setCursor({ x, y: Math.max(0, y - 1) }); break;
      case 'ArrowDown': setCursor({ x, y: Math.min(HEIGHT - 1, y + 1) }); break;
      case ' ':
      case 'Enter': editing.apply(cursor); break;
      default: return;
    }
    event.preventDefault();
  }

  const cell = editing?.draft.cells.findIndex(c => sameCell(c, cursor));
  const label = editing && (cell === 0 ? 'Start' : cell === editing.draft.cells.length - 1
    ? 'Finish' : cell !== -1 ? 'Bend' : editing.draft.walls.some(w => sameCell(w, cursor)) ? 'Wall' : 'Empty');

  return (
    <div className="race-map">
      <svg viewBox="-24 -24 1748 1148" role={editing ? 'application' : 'img'}
        aria-label={editing ? 'Track grid. Move with arrow keys and apply tool with Enter.' : track.name + ' line following course'}
        tabIndex={editing ? 0 : undefined} onKeyDown={onKey}
        onPointerMove={editing ? locate : undefined}
        onClick={editing ? e => { const point = locate(e); if (point) editing.apply(point); } : undefined}>
        <CourseDrawing track={track} />
        {editing ? <>
          {editing.draft.cells.map(({ x, y }) => (
            <circle key={`${x}-${y}`} cx={x * 100 + 50} cy={y * 100 + 50} r="16" fill="#5ee8bd" stroke="#154e49" strokeWidth="5" />
          ))}
          <rect x={cursor.x * 100} y={cursor.y * 100} width="100" height="100" stroke="#08715a" strokeWidth="4" fill="#36e8a84a" />
        </> : pose && <Robot pose={pose} />}
      </svg>
      {editing && <span className="race-coordinate" aria-live="polite">{cursor.x + 1}, {cursor.y + 1} · {label}</span>}
    </div>
  );
}
