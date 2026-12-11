import * as THREE from 'three';
import { COL } from './molecules';
import { glossy, register } from './fx';

/**
 * Simple, clean protein shapes. Local +Y points toward the MATRIX side
 * (dir = 1) or away from it (dir = -1). Origin = middle of the membrane.
 */
export function makeATPSynthase(dir = 1, opacity = 1) {
  const g = new THREE.Group();
  const rotor = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.42, 28),
    glossy(COL.protein, { opacity: Math.min(opacity, 0.6) }),
  );
  const stalk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.7, 14),
    glossy(COL.proteinHead, { opacity: Math.min(opacity, 0.8) }),
  );
  stalk.position.y = 0.5 * dir;
  rotor.add(ring, stalk);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.43, 28, 20),
    glossy(COL.proteinHead, { opacity: Math.min(opacity, 0.72) }),
  );
  head.scale.set(1, 0.85, 1);
  head.position.y = 1.08 * dir;
  const arm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.95, 10),
    glossy(COL.protein, { opacity }),
  );
  arm.position.set(0.44, 0.62 * dir, 0);
  g.add(rotor, head, arm);
  g.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = true) : null));
  g.userData.rotor = rotor;
  return register(g);
}

export function makeComplex(variant: 'I' | 'III' | 'IV' = 'I', dir = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 24), glossy(COL.protein));
  body.scale.set(variant === 'IV' ? 0.85 : 1, 0.78, 0.9);
  g.add(body);
  const bump = new THREE.Mesh(new THREE.SphereGeometry(0.36, 28, 20), glossy(COL.protein));
  if (variant === 'I') {
    bump.scale.set(0.9, 1, 0.9);
    bump.position.set(-0.12, -0.55 * -dir, 0);
    // arm extends into the matrix
    bump.position.y = 0.6 * dir;
  } else if (variant === 'III') {
    bump.position.set(0.1, 0.45 * -dir, 0);
    bump.scale.set(0.8, 0.9, 0.8);
  } else {
    bump.position.set(0.0, 0.45 * dir, 0);
    bump.scale.set(0.7, 0.7, 0.7);
  }
  g.add(bump);
  g.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = true) : null));
  return register(g);
}
