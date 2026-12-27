import * as THREE from 'three';
import { silkscreen } from './silkscreen';

export const MATERIAL_KEYS = [
  'pcb',
  'metal',
  'gold',
  'dark',
  'plastic',
  'rubber',
  'mesh',
  'accent',
] as const;

export type MaterialKey = (typeof MATERIAL_KEYS)[number];

interface MaterialSpec {
  color: number;
  roughness: number;
  metalness: number;
}

/** Tier 2 values, tuned once here so no part ever defines its own material. */
const SPECS: Record<MaterialKey, MaterialSpec> = {
  pcb: { color: 0x0086ae, roughness: 0.4, metalness: 0.05 },
  metal: { color: 0xf2f6ff, roughness: 0.26, metalness: 0.76 },
  gold: { color: 0xffbb22, roughness: 0.32, metalness: 0.52 },
  dark: { color: 0x353b46, roughness: 0.63, metalness: 0.22 },
  plastic: { color: 0xffffff, roughness: 0.38, metalness: 0.0 },
  rubber: { color: 0x22242a, roughness: 0.87, metalness: 0.0 },
  mesh: { color: 0x383b40, roughness: 0.6, metalness: 0.18 },
  accent: { color: 0xf33422, roughness: 0.34, metalness: 0.0 },
};

export function createPalette(): Record<MaterialKey, THREE.MeshStandardMaterial> {
  const palette = {} as Record<MaterialKey, THREE.MeshStandardMaterial>;
  for (const key of MATERIAL_KEYS) {
    const spec = SPECS[key];
    palette[key] = new THREE.MeshStandardMaterial({
      color: spec.color,
      vertexColors: true,
      roughness: spec.roughness,
      metalness: spec.metalness,
    });
  }
  const map = silkscreen();
  if (map) {
    palette.pcb.color.set(0xffffff);
    palette.pcb.map = map;
  }
  return palette;
}
