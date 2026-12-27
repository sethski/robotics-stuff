import { OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef, type ComponentRef } from 'react';
import { ACESFilmicToneMapping } from 'three';
import WebGL from 'three/addons/capabilities/WebGL.js';
import { useDesign } from '../state/DesignContext';
import { fitZoom, homePose, type CameraView } from './camera';
import { RobotView } from './RobotView';
import { Studio } from './Studio';

type CameraProps = {
  view: CameraView;
  resetKey: number;
  zoom: number;
};

function CameraRig({ view, resetKey, zoom }: CameraProps) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    const { position, target } = homePose(view);
    camera.position.copy(position);
    controls.current?.target.copy(target);
    controls.current?.update();
    invalidate();
  }, [camera, invalidate, view, resetKey]);

  useLayoutEffect(() => {
    camera.zoom = fitZoom(size.width, size.height, zoom);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, zoom, invalidate]);

  return (
    <OrbitControls ref={controls} enableDamping={false} minDistance={0.13} maxDistance={1.6}
      maxPolarAngle={Math.PI / 2} />
  );
}

const webGLAvailable = WebGL.isWebGL2Available();
const camera = { near: 0.002, far: 8, fov: 30 };
const gl = { antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1 };
const background = '#dde2e7';

export function Viewport({ grid, ...props }: CameraProps & { grid: boolean }) {
  const { select } = useDesign();
  if (!webGLAvailable) {
    return (
      <div role="status" style={{ display: 'grid', placeItems: 'center', height: '100%', background }}>
        Enable WebGL 2 in your browser to view the robot in 3D.
      </div>
    );
  }
  return (
    <Canvas
      aria-label="3D robot workspace"
      style={{ background }}
      frameloop="demand"
      dpr={[1, 1.75]}
      camera={camera}
      gl={gl}
      shadows="percentage"
      onPointerMissed={(event) => { if (event.button === 0) select(null); }}
    >
      <CameraRig {...props} />
      <Studio grid={grid} tier="high">
        <RobotView />
      </Studio>
    </Canvas>
  );
}
