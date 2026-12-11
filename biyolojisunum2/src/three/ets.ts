import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Anim, glossy, register, seg, smooth, setLocalAlpha, lerp } from './fx';
import { makeATP, makeElectron, makeH2O, makeHplus, makeNADH, makeO2 } from './molecules';
import { makeATPSynthase, makeComplex } from './proteins';

export const ETS_CYCLE = 26;
const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const CX = [-2.5, -0.9, 0.7];
const AX = 2.6;

/** Electron transport system schematic: one crista wall with a few large proteins. */
export function createETS(): Anim {
  const group = new THREE.Group();
  const root = new THREE.Group();
  group.add(root);

  /* membrane slab + two translucent compartments */
  const slab = new THREE.Mesh(
    new RoundedBoxGeometry(7.6, 0.4, 0.8, 5, 0.17),
    glossy('#b7cc35', { rough: 0.32, clear: 0.7 }),
  );
  slab.castShadow = true;
  slab.receiveShadow = true;
  const matrixBox = new THREE.Mesh(
    new RoundedBoxGeometry(7.6, 2.4, 1.7, 4, 0.15),
    glossy('#939b24', { rough: 0.3, opacity: 0.13 }),
  );
  matrixBox.position.y = -0.2 - 1.2;
  const imsBox = new THREE.Mesh(
    new RoundedBoxGeometry(7.6, 1.7, 1.7, 4, 0.15),
    glossy('#f5b866', { rough: 0.3, opacity: 0.14 }),
  );
  imsBox.position.y = 0.2 + 0.85;
  root.add(slab, matrixBox, imsBox);

  /* proteins */
  const c1 = makeComplex('I', -1);
  const c3 = makeComplex('III', -1);
  const c4 = makeComplex('IV', -1);
  [c1, c3, c4].forEach((c, i) => {
    c.position.set(CX[i], 0, 0);
    c.scale.setScalar(1.25);
    root.add(c);
  });
  const synth = makeATPSynthase(-1, 0.9);
  synth.position.set(AX, 0, 0);
  root.add(synth);

  /* electron path (clear, thin line in front of the complexes) */
  const pathE = new THREE.CatmullRomCurve3([
    v(-3.05, -1.05, 0.62),
    v(-2.55, 0.4, 0.62),
    v(-1.7, 0.52, 0.62),
    v(-0.9, 0.4, 0.62),
    v(-0.1, 0.52, 0.62),
    v(0.7, 0.4, 0.62),
  ]);
  const pathMesh = new THREE.Mesh(
    new THREE.TubeGeometry(pathE, 80, 0.02, 8),
    glossy('#c9d2da', { rough: 0.3, opacity: 0.9 }),
  );
  root.add(pathMesh);
  const pathE2 = new THREE.CatmullRomCurve3([v(-0.9, 0.4, 0.62), v(-0.1, 0.52, 0.62), v(0.7, 0.4, 0.62), v(1.15, -0.1, 0.6), v(0.8, -0.95, 0.5)]);

  /* moving molecules */
  const nadh = makeNADH(1.3);
  const es = [0, 1, 2].map(() => makeElectron(1.5));
  const hs = Array.from({ length: 6 }, () => makeHplus(1.5));
  const atp = [makeATP(1.2), makeATP(1.2)];
  const o2 = makeO2(1.6);
  const es2 = [0, 1].map(() => makeElectron(1.5));
  const h2o = [makeH2O(1.5), makeH2O(1.5)];
  root.add(nadh, ...es, ...hs, ...atp, o2, ...es2, ...h2o);

  /* IMS parking spots + paths of protons through ATP synthase */
  const spot = hs.map((_, m) => {
    const ci = Math.floor(m / 2);
    const side = m % 2;
    return v(CX[ci] + (side ? 0.45 : -0.4), 0.75 + 0.3 * side, 0.4);
  });
  const through = [3, 4, 5].map((m) =>
    new THREE.CatmullRomCurve3([spot[m], v(1.9, 0.95, 0.35), v(AX, 0.62, 0.05), v(AX, -0.5, 0), v(AX, -1.3, 0), v(AX, -1.75, 0.0)]),
  );

  register(group);
  const tmp = new THREE.Vector3();

  return {
    group,
    update(tau, dt, vt, _time) {
      const zoom = smooth(vt / 2.0);
      group.scale.setScalar(lerp(0.55, 1, zoom));
      const env = Math.min(smooth(seg(tau, 0, 0.5)), 1 - smooth(seg(tau, 25.5, 26)));
      const spin = tau > 13 && tau < 19 ? 3.5 : 0.5;
      (synth.userData.rotor as THREE.Object3D).rotation.y += dt * spin;

      /* phase 1: NADH gives electrons, they travel along the path */
      {
        const k = smooth(seg(tau, 0.2, 1.9));
        const p = v(-3.6, -1.9, 0.5).lerp(v(-3.05, -1.05, 0.62), k);
        nadh.position.copy(p);
        nadh.rotation.z = 0.3;
        setLocalAlpha(nadh, tau < 3.4 ? env * smooth(seg(tau, 0.2, 0.8)) * (1 - smooth(seg(tau, 2.7, 3.4))) : 0);
      }
      es.forEach((e, i) => {
        const t0 = 1.9 + i * 0.6;
        const p = seg(tau, t0, t0 + 3.6);
        pathE.getPointAt(p, tmp);
        e.position.copy(tmp);
        const a = tau >= t0 && tau < 6.4 ? Math.min(smooth(seg(tau, t0, t0 + 0.3)), 1 - smooth(seg(tau, 5.9, 6.4))) : 0;
        setLocalAlpha(e, env * a);
      });

      /* phase 2: protons pumped from the matrix into the intermembrane space */
      hs.forEach((h, m) => {
        const ci = Math.floor(m / 2);
        const side = m % 2;
        const t0 = 7.0 + ci * 1.0 + side * 0.5;
        const k = smooth(seg(tau, t0, t0 + 2.0));
        const x0 = CX[ci] + (side ? 0.2 : -0.2);
        const consumed = m >= 3;
        if (tau < 13.2 || !consumed) {
          const from = v(x0, -1.45, 0.4);
          h.position.copy(from.lerp(spot[m], k));
          h.position.y += Math.sin(k * Math.PI) * 0.0;
        }
        let a = tau >= t0 ? smooth(seg(tau, t0, t0 + 0.4)) : 0;
        if (!consumed) a *= 1 - smooth(seg(tau, 19.4, 20));
        else {
          /* phase 3: protons flow back through ATP synthase */
          const j = m - 3;
          const q = seg(tau, 13.6 + j * 1.0, 17.0 + j * 1.0);
          if (tau >= 13.2) {
            through[j].getPointAt(q, tmp);
            h.position.copy(tmp);
            a = 1 - smooth(seg(q, 0.93, 1));
            if (tau < 13.6 + j) a = 1;
          }
        }
        setLocalAlpha(h, env * a);
      });
      atp.forEach((c, i) => {
        const t0 = 15.9 + i * 2.0;
        const k = smooth(seg(tau, t0, t0 + 2.6));
        c.position.set(lerp(AX, 3.55, k), lerp(-1.1, -2.1, k), lerp(0.2, 0.55, k));
        c.rotation.y = tau * 0.8;
        const a = tau >= t0 && tau < t0 + 2.6 ? Math.min(smooth(seg(tau, t0, t0 + 0.4)), 1 - smooth(seg(tau, t0 + 2.0, t0 + 2.6))) : 0;
        setLocalAlpha(c, env * a);
      });

      /* phase 4: oxygen accepts the electrons -> water */
      {
        const k = smooth(seg(tau, 19.8, 22.6));
        o2.position.copy(v(1.1, -2.4, 0.5).lerp(v(0.75, -1.0, 0.5), k));
        o2.rotation.z = 0.4;
        const conv = smooth(seg(tau, 23.8, 24.5));
        o2.scale.setScalar(1.6 * (1 - conv) + 0.001);
        setLocalAlpha(o2, tau >= 19.8 && conv < 0.98 ? env * smooth(seg(tau, 19.8, 20.4)) : 0);
      }
      es2.forEach((e, i) => {
        const t0 = 20.6 + i * 0.8;
        const p = seg(tau, t0, t0 + 2.8);
        pathE2.getPointAt(p, tmp);
        e.position.copy(tmp);
        const a = tau >= t0 && tau < t0 + 2.9 ? Math.min(smooth(seg(tau, t0, t0 + 0.3)), 1 - smooth(seg(p, 0.93, 1))) : 0;
        setLocalAlpha(e, env * a);
      });
      h2o.forEach((w, i) => {
        const k = smooth(seg(tau, 24.3, 25.9));
        const tgt = i === 0 ? v(0.1, -2.0, 0.5) : v(1.5, -2.0, 0.5);
        w.position.copy(v(0.75, -1.0, 0.5).lerp(tgt, k));
        w.scale.setScalar(1.5 * smooth(seg(tau, 24.3, 24.8)) + 0.001);
        setLocalAlpha(w, tau >= 24.3 ? env : 0);
      });
    },
  };
}
