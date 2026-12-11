import * as THREE from 'three';
import { Anim, register, seg, smooth, setLocalAlpha } from './fx';
import { makeATP, makeGlucose, makePyruvate } from './molecules';

export const GLYCO_POS = new THREE.Vector3(-6.2, 1.3, 1.5);
export const GLYCO_CYCLE = 18;

/** Glycolysis in the cytoplasm: one glucose splits into two pyruvates, net 2 ATP. */
export function createGlyco(): Anim {
  const group = new THREE.Group();
  group.position.copy(GLYCO_POS);
  const glu = makeGlucose(2.0);
  const pyr = [makePyruvate(1.7), makePyruvate(1.7)];
  const atp = [makeATP(1.2), makeATP(1.2)];
  [glu, ...pyr, ...atp].forEach((m) => group.add(m));
  register(group);

  return {
    group,
    update(tau, _dt, _vt, time) {
      const env = Math.min(smooth(seg(tau, 0, 0.7)), 1 - smooth(seg(tau, 17.2, 18)));
      const bob = Math.sin(time * 0.9) * 0.1;

      /* glucose */
      const split = smooth(seg(tau, 6.2, 7.6));
      glu.position.set(0, bob, 0);
      glu.scale.setScalar(2.0 * (1 - split) + 0.001);
      glu.rotation.z = time * 0.25;
      setLocalAlpha(glu, split < 0.98 ? env * (1 - split * 0.5) : 0);

      /* two pyruvates move apart */
      pyr.forEach((p, i) => {
        const sgn = i === 0 ? -1 : 1;
        const s2 = smooth(seg(tau, 6.4, 9.0));
        p.position.set(sgn * 1.6 * s2, 0.3 * s2 * sgn + bob + (i === 0 ? 0.2 : -0.2) * s2, 0);
        p.scale.setScalar(1.7 * smooth(seg(tau, 6.4, 7.4)) + 0.001);
        p.rotation.z = (i === 0 ? 0.3 : -0.3) * s2 + Math.sin(time * 0.7 + i) * 0.05;
        setLocalAlpha(p, tau > 6.3 ? env : 0);
      });

      /* net 2 ATP */
      atp.forEach((a, i) => {
        const t0 = 12.3 + i * 1.0;
        const k = smooth(seg(tau, t0, t0 + 0.9));
        a.position.set((i === 0 ? -0.8 : 0.8), -1.5 + bob, 0.2);
        a.scale.setScalar(1.2 * k + 0.001);
        a.rotation.y = time * 0.8;
        setLocalAlpha(a, tau > t0 ? env : 0);
      });
    },
  };
}
