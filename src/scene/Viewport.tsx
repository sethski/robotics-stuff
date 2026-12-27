import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ACESFilmicToneMapping, Color } from 'three';
import WebGL from 'three/addons/capabilities/WebGL.js';
import { useDesign } from '../state/DesignContext';
import { fitZoom, homePose, type CameraView } from './camera';
import { RobotView } from './RobotView';
import { orbitQuality } from './quality';
import { Studio } from './Studio';

type CameraProps = {
  view: CameraView;
  resetKey: number;
  zoom: number;
};

function CameraRig({ view, resetKey, zoom }: CameraProps) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera, size, invalidate, get } = useThree();
  const [quality] = useState(orbitQuality);
  function resolution(scale: number) {
    const { viewport, setDpr } = get();
    const dpr = viewport.initialDpr * scale;
    if (viewport.dpr !== dpr) setDpr(dpr);
  }
  useFrame(({ clock }) => {
    const scale = quality.frame(clock.elapsedTime);
    if (scale !== undefined) resolution(scale);
  });

  function endOrbit() {
    quality.end();
    // Always resolve the resting image at full resolution. The learned
    // motion tier persists, as do the baked reflections and shadows.
    resolution(1);
  }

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
      maxPolarAngle={Math.PI / 2}
      onStart={quality.start} onChange={quality.change} onEnd={endOrbit} />
  );
}

const webGLAvailable = WebGL.isWebGL2Available();
const camera = { near: 0.002, far: 8, fov: 30 };
const gl = { antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.88 };
const background = '#dde2e7';

// Use the same parts, hit tests and camera on browsers without WebGL 2.
// Only load the software renderer if needed, and keep input on Fiber's canvas.
async function vectorRenderer() {
  const { SVGRenderer } = await import('three/addons/renderers/SVGRenderer.js');
  const renderer = new SVGRenderer();
  renderer.setClearColor(new Color(background), 1);
  renderer.setPrecision(1);
  return renderer;
}

function VectorStudio({ grid, signals }: { grid: boolean; signals: boolean }) {
  const { gl, events } = useThree();
  useLayoutEffect(() => {
    const svg = gl.domElement;
    Object.assign(svg.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    events.connected?.appendChild(svg);
    return () => svg.remove();
  }, [gl, events.connected]);

  return (
    <>
      <ambientLight color="#a9b3c3" />
      <directionalLight position={[2, 3, 2]} />
      {grid && <gridHelper args={[1, 50]} material-color="#cad2da" renderOrder={-2} />}
      <RobotView simplified signals={signals} />
    </>
  );
}

type ViewportProps = CameraProps & {
  grid: boolean;
  signals?: boolean;
  children?: ReactNode;
};

export function Viewport({ grid, signals = false, children, ...props }: ViewportProps) {
  const { select } = useDesign();
  return (
    <Canvas
      aria-label="3D robot workspace"
      style={{ background }}
      frameloop="demand"
      dpr={[1, 1.75]}
      camera={camera}
      gl={webGLAvailable ? gl : vectorRenderer}
      shadows="percentage"
      onPointerMissed={(event) => { if (event.button === 0) select(null); }}
    >
      <CameraRig {...props} />
      {children}
      {webGLAvailable ? (
        <Studio grid={grid} tier="high">
          <RobotView signals={signals} />
        </Studio>
      ) : <VectorStudio grid={grid} signals={signals} />}
    </Canvas>
  );
}
