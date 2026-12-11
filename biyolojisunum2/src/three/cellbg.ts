import * as THREE from 'three';
import { Anim, glossy, register } from './fx';

export const CELL_C = new THREE.Vector3(-2, 1, -4);
export const CELL_R = 15;

/** One simple cell with a few faded organelles (nucleus, two small mitochondria, vesicles). */
export function createCellBg(): Anim {
  const group = new THREE.Group();

  const membrane = new THREE.Mesh(
    new THREE.SphereGeometry(CELL_R, 64, 48),
    glossy('#bcd9ee', { rough: 0.2, clear: 0.9, opacity: 0.16, side: THREE.DoubleSide }),
  );
  membrane.position.copy(CELL_C);
  group.add(membrane);

  const nucleus = new THREE.Mesh(new THREE.SphereGeometry(3.6, 40, 30), glossy('#a9a6dd', { rough: 0.35, opacity: 0.6 }));
  nucleus.position.set(-9, 3.5, -9);
  const nucleolus = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 18), glossy('#8783c9', { rough: 0.4, opacity: 0.7 }));
  nucleolus.position.set(-8, 4.5, -6.2);
  group.add(nucleus, nucleolus);

  const capsule = (x: number, y: number, z: number, rz: number, ry: number) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 2.2, 10, 20), glossy('#f08a63', { rough: 0.35, opacity: 0.5 }));
    m.position.set(x, y, z);
    m.rotation.set(0, ry, rz);
    group.add(m);
  };
  capsule(5.5, 3.6, -8, 1.2, 0.4);
  capsule(-10, -4.5, -5, -0.6, 0.2);
  capsule(10, -2.5, -12, 0.3, 0.8);

  const ves = glossy('#c8d9ee', { rough: 0.3, opacity: 0.55 });
  [
    [3, -4.5, -3, 0.8],
    [-8, -2, -3, 0.9],
    [8, 5.5, -3, 0.7],
    [-1, 6.5, -9, 0.9],
  ].forEach(([x, y, z, r]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), ves);
    m.position.set(x, y, z);
    group.add(m);
  });

  register(group);
  return {
    group,
    update(_t, _dt, _vt, time) {
      group.position.y = Math.sin(time * 0.3) * 0.15;
    },
  };
}
