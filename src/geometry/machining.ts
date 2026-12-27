import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MaterialKey, PartPiece } from '../parts/types';

// Model in millimetres, converting once when a shape enters the assembly.
export const mm = (metres: number) => metres * 1000;
export const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
export const disc = (r: number, depth: number, sides = 12) =>
  new THREE.CylinderGeometry(r, r, depth, sides).rotateX(Math.PI / 2);

/** Extrude a plate with clipped corners, centred around the origin. */
export function plate(w: number, h: number, depth: number, corner: number, bevel = 0) {
  const x = w / 2;
  const y = h / 2;
  const shape = new THREE.Shape([
    [-x + corner, -y], [x - corner, -y], [x, -y + corner], [x, y - corner],
    [x - corner, y], [-x + corner, y], [-x, y - corner], [-x, -y + corner],
  ].map(([u, v]) => new THREE.Vector2(u, v)));
  return new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSegments: 1,
    bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel,
  }).translate(0, 0, bevel - depth / 2);
}

/** A lathe profile around local +Z. Dimensions are (radius, height). */
export function turned(profile: [number, number][], sides: number) {
  return new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), sides)
    .rotateX(Math.PI / 2);
}

export function assembly() {
  const pieces: PartPiece[] = [];
  function add(name: string, material: MaterialKey, shape: THREE.BufferGeometry,
    x = 0, y = 0, z = 0, tint = 0xffffff) {
    // Normalise indexed primitives and extrusions for material batching.
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    geometry.translate(x, y, z).scale(0.001, 0.001, 0.001);
    const rgb = new THREE.Color(tint);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pieces.push({ name, geometry, material });
  }

  // A wheel's assembled tread, hub etc. each turn as a unit.
  function rotatingGroups(): PartPiece[] {
    const materials = new Set(pieces.map(p => p.material));
    return Array.from(materials, material => {
      const group = pieces.filter(p => p.material === material);
      const geometry = mergeGeometries(group.map(p => p.geometry));
      return { name: group[0].name, material, geometry, movable: true };
    });
  }
  return { pieces, add, rotatingGroups };
}
