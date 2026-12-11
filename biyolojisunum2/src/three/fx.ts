import * as THREE from 'three';

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};
export const seg = (u: number, a: number, b: number) => clamp01((u - a) / (b - a));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export interface GlossyOpts {
  rough?: number;
  clear?: number;
  opacity?: number;
  emissive?: THREE.ColorRepresentation;
  ei?: number;
  side?: THREE.Side;
  metal?: number;
}

/** Soft, glossy, physically based material used everywhere (consistent look). */
export function glossy(color: THREE.ColorRepresentation, o: GlossyOpts = {}) {
  const opacity = o.opacity ?? 1;
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: o.rough ?? 0.38,
    metalness: o.metal ?? 0,
    clearcoat: o.clear ?? 0.5,
    clearcoatRoughness: 0.25,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
    side: o.side ?? THREE.FrontSide,
    emissive: o.emissive ?? 0x000000,
    emissiveIntensity: o.ei ?? 0,
  });
}

interface MatInfo {
  base: number;
  baseT: boolean;
  baseDW: boolean;
  ga: number;
  la: number;
}

/** Collects every material under root so that alpha can be controlled centrally. */
export function register<T extends THREE.Object3D>(root: T): T {
  const mats = new Set<THREE.Material>();
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!m) return;
    (Array.isArray(m) ? m : [m]).forEach((x) => mats.add(x));
  });
  mats.forEach((m) => {
    if (!m.userData.info) {
      m.userData.info = {
        base: m.opacity,
        baseT: m.transparent,
        baseDW: m.depthWrite,
        ga: 1,
        la: 1,
      } as MatInfo;
    }
  });
  root.userData.mats = [...mats];
  return root;
}

function apply(m: THREE.Material) {
  const i = m.userData.info as MatInfo;
  const f = i.ga * i.la;
  const faded = f < 0.995;
  m.opacity = i.base * f;
  m.transparent = i.baseT || faded;
  m.depthWrite = faded ? false : i.baseDW;
}

export function setGroupAlpha(root: THREE.Object3D, a: number) {
  const mats = root.userData.mats as THREE.Material[] | undefined;
  if (!mats) return;
  for (const m of mats) {
    const i = m.userData.info as MatInfo;
    if (Math.abs(i.ga - a) < 1e-3) continue;
    i.ga = a;
    apply(m);
  }
}

export function setLocalAlpha(root: THREE.Object3D, a: number) {
  a = clamp01(a);
  root.visible = a > 0.01;
  const mats = root.userData.mats as THREE.Material[] | undefined;
  if (!mats) return;
  for (const m of mats) {
    const i = m.userData.info as MatInfo;
    if (Math.abs(i.la - a) < 1e-3) continue;
    i.la = a;
    apply(m);
  }
}

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export interface Anim {
  group: THREE.Group;
  /** tau = time inside the looping cycle, vt = time since view start, time = global clock */
  update(tau: number, dt: number, vt: number, time: number): void;
}
