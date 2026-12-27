import { useLayoutEffect, useRef } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { canPlaceGrid, listSnapTargets } from '../design/placement';
import { worldPosition, worldQuaternion } from '../design/transforms';
import type { RobotDesign } from '../design/types';
import type { MountSurface } from '../parts/types';
import { getPart } from '../parts/registry';
import { useDesign } from '../state/DesignContext';
import { centeredCell, invalidDrop, isTap } from './interaction';

const SNAP_RADIUS = 0.014;

// Palette drags begin outside the canvas. Raycast the same targets a tap uses.
function DropTargets({ children }: { children: React.ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const { camera, gl } = useThree();

  useLayoutEffect(() => {
    function onDrop(event: Event) {
      if (!group.current) return;
      const { clientX, clientY } = (event as CustomEvent<PointerEvent>).detail;
      const bounds = gl.domElement.getBoundingClientRect();
      const point = new THREE.Vector2(
        2 * (clientX - bounds.left) / bounds.width - 1,
        1 - 2 * (clientY - bounds.top) / bounds.height,
      );
      const ray = new THREE.Raycaster();
      ray.setFromCamera(point, camera);
      group.current.updateWorldMatrix(true, true);
      const [hit] = ray.intersectObject(group.current);
      if (hit) hit.object.userData.place(hit);
      else invalidDrop('Drop the part on a highlighted mount.');
    }
    window.addEventListener('robo-drop', onDrop);
    return () => window.removeEventListener('robo-drop', onDrop);
  }, [camera, gl]);

  function onClick(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation();
    if (isTap(e)) e.object.userData.place(e);
  }

  return <group ref={group} onClick={onClick}>{children}</group>;
}

export function hostSnapWorldPosition(
  design: RobotDesign,
  hostInstanceId: string,
  hostSnapId: string,
): THREE.Vector3 {
  const host = design.parts.find((p) => p.instanceId === hostInstanceId);
  if (!host) return new THREE.Vector3();
  const snap = getPart(host.partId).snaps.find((s) => s.id === hostSnapId);
  if (!snap) return new THREE.Vector3();
  const local = new THREE.Vector3(...snap.position);
  return local
    .applyQuaternion(worldQuaternion(design, hostInstanceId))
    .add(worldPosition(design, hostInstanceId));
}

export function gridCellFromWorldPoint(
  hitLocal: THREE.Vector3,
  surface: MountSurface,
): { col: number; row: number } {
  const col = Math.round((hitLocal.x - surface.origin[0]) / surface.pitch);
  const row = Math.round((hitLocal.y - surface.origin[1]) / surface.pitch);
  return { col, row };
}

function DeckPlane({
  design,
  instanceId,
  hostInstanceId,
  surfaceId,
  surface,
  onPlace,
}: {
  design: RobotDesign;
  instanceId: string;
  hostInstanceId: string;
  surfaceId: string;
  surface: MountSurface;
  onPlace: (
    hostInstanceId: string,
    surfaceId: string,
    col: number,
    row: number,
  ) => void;
}) {
  const hostPos = worldPosition(design, hostInstanceId);
  const hostQuat = worldQuaternion(design, hostInstanceId);
  const width = surface.cols * surface.pitch;
  const height = surface.rows * surface.pitch;
  const centerX = surface.origin[0] + ((surface.cols - 1) * surface.pitch) / 2;
  const centerY = surface.origin[1] + ((surface.rows - 1) * surface.pitch) / 2;
  const z = surface.origin[2] + 0.0005;

  const part = design.parts.find((p) => p.instanceId === instanceId)!;
  function place(hit: THREE.Intersection) {
    const hostGroup = hit.object.parent;
    if (!hostGroup) return;
    const hitLocal = hostGroup.worldToLocal(hit.point.clone());
    const { col, row } = centeredCell(hitLocal, surface, getPart(part.partId).footprint);
    if (canPlaceGrid(design, instanceId, hostInstanceId, surfaceId, col, row, 0)) {
      onPlace(hostInstanceId, surfaceId, col, row);
    } else {
      invalidDrop('The part needs more space. Try an open area on the deck.');
    }
  }

  return (
    <group position={hostPos} quaternion={hostQuat}>
      <mesh position={[centerX, centerY, z]} userData={{ place }}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          color="#45ecb4"
          toneMapped={false}
          transparent
          opacity={0.37}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

export function MountTargets() {
  const { design, placeSnap, placeGrid } = useDesign();
  const instanceId = design.selectedInstanceId;
  if (!instanceId) return null;

  const selected = design.parts.find((p) => p.instanceId === instanceId);
  if (!selected || selected.placement !== null || selected.partId === 'chassis-2wd') return null;

  const snapTargets = listSnapTargets(design, instanceId);
  const fp = getPart(selected.partId).footprint;
  const showGrid = fp.cols > 0 && fp.rows > 0;

  const gridSurfaces: Array<{
    hostInstanceId: string;
    surfaceId: string;
    surface: MountSurface;
  }> = [];
  if (showGrid) {
    for (const host of design.parts) {
      const surfaces = getPart(host.partId).surfaces;
      if (!surfaces?.length) continue;
      for (const surface of surfaces) {
        gridSurfaces.push({
          hostInstanceId: host.instanceId,
          surfaceId: surface.id,
          surface,
        });
      }
    }
  }

  return (
    <DropTargets>
      {snapTargets.map((t) => {
        const pos = hostSnapWorldPosition(design, t.hostInstanceId, t.hostSnapId);
        return (
          <mesh
            key={`${t.hostInstanceId}:${t.hostSnapId}:${t.partSnapId}`}
            position={pos}
            userData={{
              place: () => placeSnap(instanceId, t.hostInstanceId, t.hostSnapId, t.partSnapId),
            }}
          >
            <sphereGeometry args={[SNAP_RADIUS, 16, 16]} />
            <meshBasicMaterial color="#45ecb4" toneMapped={false} transparent opacity={0.8} />
          </mesh>
        );
      })}
      {gridSurfaces.map(({ hostInstanceId, surfaceId, surface }) => (
        <DeckPlane
          key={`${hostInstanceId}:${surfaceId}`}
          design={design}
          instanceId={instanceId}
          hostInstanceId={hostInstanceId}
          surfaceId={surfaceId}
          surface={surface}
          onPlace={(h, s, col, row) => placeGrid(instanceId, h, s, col, row, 0)}
        />
      ))}
    </DropTargets>
  );
}
