import { Scale, Weight, CircuitBoard } from 'lucide-react';
import { balanceScore, centreOfMass, isSceneVisible } from '../design/balance';
import { useDesign } from '../state/DesignContext';

export function BalanceMeter() {
  const { design } = useDesign();
  const mass = centreOfMass(design).totalMassKg;
  const balance = mass ? Math.round((1 - balanceScore(design)) * 100) : 0;
  const board = design.parts.some((p) => isSceneVisible(p) && p.partId === 'uno-r3');
  return (
    <section className="metrics" aria-label="Robot properties">
      <h3 className="eyebrow">Robot properties</h3>
      <div>
        <CircuitBoard />
        Board<span>{board ? 'Arduino Uno' : '—'}</span>
      </div>
      <div>
        <Weight />
        Total mass<span>{Math.round(mass * 1000)} g</span>
      </div>
      <div title="Estimate based on distance from the center of the chassis">
        <Scale />
        Balance<span>{mass ? balance + '%' : '—'}</span>
      </div>
      <div
        className="balance-track"
        role="meter"
        aria-label="Estimated balance"
        aria-valuenow={balance}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <i style={{ width: balance + '%' }} />
      </div>
    </section>
  );
}
