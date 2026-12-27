import { useEffect, useMemo } from 'react';
import { signalGeometry } from './signals';
import type { ThreeEvent } from '@react-three/fiber';
import { getPart } from '../parts/registry';
import { worldPosition, worldQuaternion } from '../design/transforms';
import { isSceneVisible } from '../design/balance';
import { useDesign } from '../state/DesignContext';
import { CodeableMark } from './CodeableMark';
import { MountTargets } from './MountTargets';
import { PartView } from './PartView';
import { PartLOD } from './PartLOD';
import { isTap, visibleParts } from './interaction';
import {
  ROBOT_RIDE_HEIGHT_M,
  ROBOT_SPACE_TO_WORLD_QUATERNION,
} from './robotSpaceAdapter';

function Signals() {
  const { design: { parts } } = useDesign();
  const geometry = useMemo(
    () => signalGeometry({ version: 1, parts, selectedInstanceId: null }), [parts],
  );
  useEffect(() => () => geometry?.dispose(), [geometry]);
  if (!geometry) return null;
  return (
    <mesh geometry={geometry} raycast={() => null}>
      <meshStandardMaterial vertexColors roughness={0.4} />
    </mesh>
  );
}

export function RobotView({ simplified = false, signals = false }: { simplified?: boolean; signals?: boolean }) {
  const { design, select, enterCodeFromBoard } = useDesign();

  const selected = design.parts.find((p) => p.instanceId === design.selectedInstanceId);
  const placing = selected && !isSceneVisible(selected);

  return (
    // Part/robot space is Z-up (PRD §7.1a); three.js/drei world is Y-up — see robotSpaceAdapter.
    <group
      position={[0, ROBOT_RIDE_HEIGHT_M, 0]}
      quaternion={ROBOT_SPACE_TO_WORLD_QUATERNION}
    >
      {visibleParts(design).map((p) => {
        const pos = worldPosition(design, p.instanceId);
        const quat = worldQuaternion(design, p.instanceId);
        const def = getPart(p.partId);

        const onClick = (e: ThreeEvent<MouseEvent>) => {
          if (placing) return;
          e.stopPropagation();
          if (isTap(e)) select(p.instanceId);
        };

        return (
          <group
            key={p.instanceId}
            position={pos}
            quaternion={quat}
            onClick={onClick}
            onDoubleClick={(e) => {
              e.stopPropagation();
              if (!placing && def.codeable && isTap(e)) enterCodeFromBoard(p.instanceId);
            }}
          >
            {simplified ? (
              <PartView partId={p.partId} params={p.params} selected={p === selected} detail="low" />
            ) : (
              <PartLOD partId={p.partId} params={p.params} selected={p === selected} />
            )}
            {!simplified && def.codeable && (
              <CodeableMark active partId={p.partId} params={p.params} />
            )}
          </group>
        );
      })}
      {signals && <Signals />}
      <MountTargets />
    </group>
  );
}
