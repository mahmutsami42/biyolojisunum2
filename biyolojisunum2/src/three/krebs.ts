import * as THREE from 'three';
import { Anim, glossy, register, seg, smooth, setLocalAlpha, lerp } from './fx';
import { makeATP, makeAcetylCoA, makeCO2, makeFADH2, makeNADH } from './molecules';

export const KREBS_CYCLE = 28;
const R = 0.6;
const CZ = 0.1;
const deg = (d: number) => (d * Math.PI) / 180;
const ST = [90, 18, -54, -126, 162].map(deg);

/** Krebs cycle: one clean ring in the matrix, products emitted one at a time. (mito-local) */
export function createKrebs(): Anim {
  const group = new THREE.Group();
  group.position.set(0, 0, CZ);
  const ringMat = glossy('#f3efdc', { rough: 0.3, clear: 0.8 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.03, 16, 96), ringMat);
  group.add(ring);
  const nodes = ST.map((a) => {
    const n = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), ringMat);
    n.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
    group.add(n);
    return n;
  });
  const orbiter = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 20, 14),
    glossy('#ffffff', { rough: 0.2, clear: 0.8, emissive: '#ffffff', ei: 0.25 }),
  );
  group.add(orbiter);

  const ac = makeAcetylCoA(0.75);
  const co2 = [makeCO2(0.6), makeCO2(0.6)];
  const nadh = [makeNADH(0.65), makeNADH(0.65), makeNADH(0.65)];
  const fadh = makeFADH2(0.65);
  const atp = makeATP(0.65);
  group.add(ac, ...co2, ...nadh, fadh, atp);
  register(group);

  /** emit item from a station: grows, travels outward, holds, then fades at tEnd */
  const emit = (obj: THREE.Object3D, st: number, t0: number, tEnd: number, tau: number, scale: number, out = 1.05) => {
    const a = ST[st];
    const k = smooth(seg(tau, t0, t0 + 2.4));
    const r = lerp(R, out, k);
    obj.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.02);
    obj.scale.setScalar(scale * smooth(seg(tau, t0, t0 + 0.6)) + 0.001);
    const alpha = tau >= t0 && tau < tEnd ? 1 - smooth(seg(tau, tEnd - 0.6, tEnd)) : 0;
    setLocalAlpha(obj, alpha);
  };

  return {
    group,
    update(tau, _dt, _vt, time) {
      const env = Math.min(smooth(seg(tau, 0, 0.5)), 1 - smooth(seg(tau, 27.2, 28)));
      /* ring pulse on stations */
      nodes.forEach((n, i) => n.scale.setScalar(1 + 0.15 * Math.sin(time * 2 + i)));
      const ang = deg(90) - ((time % 6) / 6) * Math.PI * 2;
      orbiter.position.set(Math.cos(ang) * R, Math.sin(ang) * R, 0);

      /* acetyl-CoA enters at the top */
      const e = smooth(seg(tau, 0.3, 3.6));
      ac.position.set(0, lerp(1.0, R + 0.18, e), 0);
      ac.scale.setScalar(0.75 * (1 - smooth(seg(tau, 3.6, 4.6))) + 0.001);
      setLocalAlpha(ac, tau < 4.7 ? env * smooth(seg(tau, 0, 0.6)) : 0);

      emit(co2[0], 1, 5.4, 11.0, tau, 0.6);
      emit(co2[1], 2, 8.0, 11.0, tau, 0.6);
      emit(nadh[0], 1, 11.5, 18.0, tau, 0.65);
      emit(nadh[1], 3, 13.7, 18.0, tau, 0.65);
      emit(nadh[2], 4, 15.9, 18.0, tau, 0.65);
      emit(fadh, 3, 18.6, 23.0, tau, 0.65);
      emit(atp, 4, 23.6, 28.0, tau, 0.65);
      void env;
    },
  };
}
