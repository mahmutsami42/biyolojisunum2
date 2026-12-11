import * as THREE from 'three';
import { Anim, register, seg, smooth, setLocalAlpha, lerp, clamp01 } from './fx';
import { makeAcetylCoA, makeCO2, makeNADH, makePyruvate } from './molecules';
import { A, AI, B, BI, T_I } from './mito';

export const PYR_CYCLE = 14;

const rhoOut = (x: number) => B * Math.sqrt(Math.max(0, 1 - (x / A) ** 2));
const rhoIn = (x: number) => BI * Math.sqrt(Math.max(0, 1 - (x / AI) ** 2)) - T_I;

/** Opacity while crossing the two membranes: invisible inside them. */
function band(rho: number, x: number) {
  const lo = rhoIn(x) - 0.02;
  const hi = rhoOut(x) + 0.02;
  return clamp01(Math.max((lo - rho) / 0.12, (rho - hi) / 0.12));
}

/** Pyruvate oxidation: two pyruvates enter, become acetyl-CoA; CO2 leaves, NADH forms. (mito-local) */
export function createPyr(): Anim {
  const group = new THREE.Group();
  const xs = [-0.82, 0.82];
  const delay = [0, 1.3];
  const S = 0.7;
  const sets = xs.map(() => ({
    pyr: makePyruvate(S),
    ac: makeAcetylCoA(S * 0.8),
    co2: makeCO2(S),
    nadh: makeNADH(S * 1.1),
  }));
  sets.forEach((s) => group.add(s.pyr, s.ac, s.co2, s.nadh));
  register(group);

  return {
    group,
    update(tau, _dt, _vt, time) {
      const env = Math.min(smooth(seg(tau, 0, 0.5)), 1 - smooth(seg(tau, 13.2, 14)));
      sets.forEach((s, k) => {
        const x = xs[k];
        const d = delay[k];
        /* entering */
        const e = smooth(seg(tau, d, d + 5.2));
        const y = lerp(2.2, -0.05, e);
        const z = lerp(-0.2, 0.06, smooth(seg(tau, d + 3.0, d + 5.2)));
        const rho = Math.hypot(y, z);
        const conv = smooth(seg(tau, 7.4 + d, 8.6 + d));
        s.pyr.position.set(x, y, z);
        s.pyr.rotation.z = time * 0.3;
        s.pyr.scale.setScalar(S * (1 - conv) + 0.001);
        setLocalAlpha(s.pyr, tau >= d && conv < 0.98 ? env * band(rho, x) : 0);

        /* acetyl-CoA stays */
        s.ac.position.set(x, -0.05, 0.06);
        s.ac.scale.setScalar(S * 0.8 * conv + 0.001);
        setLocalAlpha(s.ac, conv > 0.02 ? env : 0);

        /* CO2 leaves upward through the membranes */
        const c = smooth(seg(tau, 8.6 + d, 12 + d));
        const cy = lerp(-0.05, 2.0, c);
        const cz = lerp(0.06, -0.2, c);
        s.co2.position.set(x + 0.2 * c, cy, cz);
        s.co2.scale.setScalar(S * smooth(seg(tau, 8.6 + d, 9.3 + d)) + 0.001);
        s.co2.rotation.z = time * 0.5;
        setLocalAlpha(s.co2, tau > 8.6 + d ? env * band(Math.hypot(cy, cz), x) : 0);

        /* NADH forms and moves toward the inner membrane */
        const n = smooth(seg(tau, 9.2 + d, 12.2 + d));
        s.nadh.position.set(x + (k === 0 ? 0.3 : -0.3) * n, lerp(-0.05, -0.72, n), 0.08);
        s.nadh.scale.setScalar(S * 1.1 * smooth(seg(tau, 9.2 + d, 9.9 + d)) + 0.001);
        s.nadh.rotation.z = time * 0.4;
        setLocalAlpha(s.nadh, tau > 9.2 + d ? env : 0);
      });
    },
  };
}
