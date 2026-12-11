import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glossy, register } from './fx';

/** One color per molecule type, used consistently everywhere. */
export const COL = {
  glucose: '#f59e0b',
  pyruvate: '#8b5cf6',
  acetyl: '#0d9488',
  nadh: '#db2777',
  fadh: '#f9a8d4',
  atp: '#ffd400',
  co2: '#4b5563',
  o2: '#3b82f6',
  h2o: '#7dd3fc',
  hplus: '#ef4444',
  e: '#06b6d4',
  protein: '#e8d2a2',
  proteinHead: '#e3b074',
};

function ball(r: number, color: string, o = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), glossy(color, { rough: 0.3, clear: 0.7, ...o }));
  m.castShadow = true;
  return m;
}

function wrap(g: THREE.Group, s: number) {
  g.scale.setScalar(s);
  return register(g);
}

export function makeO2(s = 1) {
  const g = new THREE.Group();
  const a = ball(0.17, COL.o2);
  const b = ball(0.17, COL.o2);
  a.position.x = -0.15;
  b.position.x = 0.15;
  g.add(a, b);
  return wrap(g, s);
}

export function makeCO2(s = 1) {
  const g = new THREE.Group();
  const c = ball(0.17, COL.co2);
  const a = ball(0.15, COL.co2);
  const b = ball(0.15, COL.co2);
  a.position.x = -0.3;
  b.position.x = 0.3;
  g.add(c, a, b);
  return wrap(g, s);
}

export function makeH2O(s = 1) {
  const g = new THREE.Group();
  const o = ball(0.19, COL.h2o);
  const a = ball(0.11, COL.h2o);
  const b = ball(0.11, COL.h2o);
  a.position.set(-0.2, -0.14, 0);
  b.position.set(0.2, -0.14, 0);
  g.add(o, a, b);
  return wrap(g, s);
}

export function makeGlucose(s = 1) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 14, 48), glossy(COL.glucose, { rough: 0.3 }));
  g.add(ring);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const b = ball(0.15, COL.glucose);
    b.position.set(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0);
    g.add(b);
  }
  return wrap(g, s);
}

export function makePyruvate(s = 1) {
  const g = new THREE.Group();
  const pts = [
    [-0.3, -0.06],
    [0, 0.08],
    [0.3, -0.06],
  ];
  pts.forEach(([x, y]) => {
    const b = ball(0.16, COL.pyruvate);
    b.position.set(x, y, 0);
    g.add(b);
  });
  return wrap(g, s);
}

export function makeAcetylCoA(s = 1) {
  const g = new THREE.Group();
  const big = ball(0.3, COL.acetyl);
  big.position.x = 0.2;
  const a = ball(0.14, COL.acetyl);
  const b = ball(0.14, COL.acetyl);
  a.position.set(-0.28, 0.05, 0);
  b.position.set(-0.52, -0.1, 0);
  g.add(big, a, b);
  return wrap(g, s);
}

function carrier(color: string, w: number) {
  const m = new THREE.Mesh(
    new RoundedBoxGeometry(w, w * 0.68, w * 0.44, 4, 0.07),
    glossy(color, { rough: 0.3, clear: 0.7 }),
  );
  m.castShadow = true;
  return m;
}

export function makeNADH(s = 1) {
  const g = new THREE.Group();
  g.add(carrier(COL.nadh, 0.5));
  return wrap(g, s);
}

export function makeFADH2(s = 1) {
  const g = new THREE.Group();
  g.add(carrier(COL.fadh, 0.5));
  return wrap(g, s);
}

export function makeATP(s = 1) {
  const g = new THREE.Group();
  const coin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.1, 40),
    glossy(COL.atp, { rough: 0.25, clear: 0.8, emissive: COL.atp, ei: 0.12 }),
  );
  coin.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 12, 48), glossy('#e0a800', { rough: 0.3 }));
  g.add(coin, rim);
  coin.castShadow = true;
  return wrap(g, s);
}

export function makeHplus(s = 1) {
  const g = new THREE.Group();
  g.add(ball(0.1, COL.hplus));
  return wrap(g, s);
}

export function makeElectron(s = 1) {
  const g = new THREE.Group();
  g.add(ball(0.075, COL.e, { emissive: COL.e, ei: 0.35 }));
  return wrap(g, s);
}
