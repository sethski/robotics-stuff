import { ContactShadows, Environment, Grid, Lightformer } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { memo, useLayoutEffect, useState, type ReactNode } from 'react';
import type { PlacedPart } from '../design/types';
import { useDesign } from '../state/DesignContext';
import type { QualityTier } from './quality';

interface StudioProps {
  tier: QualityTier;
  grid?: boolean;
  children: ReactNode;
}

// Stable children keep drei from recapturing the reflection map on UI updates.
const Reflections = memo(function Reflections(_props: { generation: number }) {
  return (
    <Environment frames={1} resolution={128}>
      <Lightformer intensity={3.2} scale={[7, 4]} position={[1, 4, 3]} target={[0, 0, 0]} />
      <Lightformer intensity={2.5} color="#d6e9ff" scale={[6, 3]} position={[-5, 1, 2]} target={[0, 0, 0]} />
      <Lightformer intensity={4} scale={[2, 6]} position={[4, 1, -2]} target={[0, 0, 0]} />
      <Lightformer intensity={2} scale={[9, 2]} position={[0, -1, 5]} target={[0, 0, 0]} />
    </Environment>
  );
});

// ContactShadows resets its frame counter on each render. Only rebake for part changes.
const Shadows = memo(function Shadows({ parts, generation }: { parts: PlacedPart[]; generation: number }) {
  const gl = useThree((s) => s.gl);
  useLayoutEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
  }, [gl, parts, generation]);

  return <ContactShadows frames={1} position={[0, -0.0001, 0]} scale={0.38}
    resolution={256} opacity={0.8} blur={3.6} far={0.1} color="#14202c" />;
});

export function Studio({ tier, grid = true, children }: StudioProps) {
  const { design } = useDesign();
  const { gl, invalidate } = useThree();
  const [generation, setGeneration] = useState(0);
  // Restoring WebGL loses the contents of the two single-frame render targets.
  useLayoutEffect(() => {
    const restore = () => setGeneration((version) => version + 1);
    gl.domElement.addEventListener('webglcontextrestored', restore);
    return () => gl.domElement.removeEventListener('webglcontextrestored', restore);
  }, [gl]);

  // Schedule the redraw after the refreshed lighting has committed.
  useLayoutEffect(() => {
    if (generation) invalidate();
  }, [generation, invalidate]);

  return (
    <>
      <hemisphereLight args={['#f0f5ff', '#e3dbd3', 0.85]} />
      <directionalLight position={[-0.18, 0.58, 0.02]} intensity={2.3} castShadow={tier === 'high'}
        shadow-mapSize={[1024, 1024]} shadow-bias={-0.0001} shadow-normalBias={0.00012}
        shadow-camera-near={0.1} shadow-camera-far={1.5} shadow-radius={5}
        shadow-camera-left={-0.15} shadow-camera-right={0.15}
        shadow-camera-top={0.15} shadow-camera-bottom={-0.15} />
      <directionalLight position={[3, 1, -2]} color="#cce5ff" intensity={1.45} />
      {tier !== 'low' && <Reflections generation={generation} />}
      {children}
      {grid && (
        <Grid args={[2, 2]} position={[0, -0.0003, 0]}
          cellSize={0.01} sectionSize={0.05} cellThickness={0.7} sectionThickness={0.9}
          cellColor="#bdc6cf" sectionColor="#b5bfca" fadeDistance={0.6} fadeFrom={0}
          material-toneMapped={false} material-depthWrite={false} />
      )}
      {tier === 'high' && <Shadows generation={generation} parts={design.parts} />}
    </>
  );
}
