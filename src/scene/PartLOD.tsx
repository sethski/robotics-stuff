import { Detailed } from '@react-three/drei';
import { PartView } from './PartView';

interface PartLODProps {
  partId: string;
  params?: Record<string, number>;
  selected: boolean;
}

export function PartLOD({ partId, params, selected }: PartLODProps) {
  if (selected) return <PartView partId={partId} params={params} selected />;

  // Drei updates LOD from the active camera. Ignore auxiliary shadow cameras.
  return (
    <Detailed autoUpdate={false} distances={[0, 0.85]} hysteresis={0.12}>
      <PartView partId={partId} params={params} detail="high" />
      <PartView partId={partId} params={params} detail="low" />
    </Detailed>
  );
}
