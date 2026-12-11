import * as THREE from 'three';
import { Anim, glossy, register, seg, smooth, setLocalAlpha } from './fx';
import { makeCO2, makeGlucose, makeO2 } from './molecules';

export const BODY_X = 200;
export const BODY_CYCLE = 27;

const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

export function createBody(): Anim {
  const group = new THREE.Group();
  group.position.x = BODY_X;

  /* ---- lung ---- */
  const lungMat = glossy('#f0a0ae', { rough: 0.4, clear: 0.6, opacity: 0.3 });
  const lobeL = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), lungMat);
  lobeL.scale.set(1.25, 2.1, 0.9);
  lobeL.position.set(-8.4, 0.5, 0);
  const lobeR = lobeL.clone();
  lobeR.position.set(-5.4, 0.5, 0);
  const airMat = glossy('#e8b4bc', { rough: 0.4, clear: 0.5, opacity: 0.75 });
  const trachea = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.8, 24), airMat);
  trachea.position.set(-6.9, 2.9, 0);
  const airCurve = new THREE.CatmullRomCurve3([v(-6.9, 1.6), v(-5.9, 0.5), v(-4.6, -0.3), v(-3.6, -0.7)]);
  const bronch = new THREE.Mesh(new THREE.TubeGeometry(airCurve, 30, 0.13, 12), airMat);
  const bronchL = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v(-6.9, 1.6), v(-7.6, 0.6), v(-8.2, -0.4)]), 20, 0.12, 12),
    airMat,
  );

  /* ---- alveolus ---- */
  const alv = new THREE.Mesh(
    new THREE.SphereGeometry(1.3, 40, 28),
    glossy('#f9d5db', { rough: 0.25, clear: 0.9, opacity: 0.4 }),
  );
  alv.position.set(-3.4, -1.0, 0);

  /* ---- blood vessel ---- */
  const vessel = new THREE.CatmullRomCurve3([
    v(-6.4, -3.3),
    v(-4.8, -2.85),
    v(-3.4, -2.7),
    v(-1.8, -2.5),
    v(0.3, -1.8),
    v(2.6, -0.9),
    v(4.4, -0.4),
  ]);
  const vesselMesh = new THREE.Mesh(
    new THREE.TubeGeometry(vessel, 80, 0.42, 20),
    glossy('#e0565c', { rough: 0.2, clear: 0.9, opacity: 0.38 }),
  );

  /* ---- body cell ---- */
  const cell = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 32),
    glossy('#b9d6ee', { rough: 0.2, clear: 0.9, opacity: 0.42 }),
  );
  cell.scale.set(2.7, 2.3, 2.0);
  cell.position.set(7.0, -0.2, 0);
  const nucleus = new THREE.Mesh(new THREE.SphereGeometry(0.72, 28, 20), glossy('#8fa8d8', { rough: 0.4 }));
  nucleus.position.set(7.9, 0.7, -0.3);
  const mitoHint = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.6, 8, 16), glossy('#e04a24', { rough: 0.3, clear: 0.8 }));
  mitoHint.rotation.z = 1.1;
  mitoHint.position.set(6.0, -1.0, 0.2);

  group.add(lobeL, lobeR, trachea, bronch, bronchL, alv, vesselMesh, cell, nucleus, mitoHint);
  [lobeL, lobeR, alv, cell].forEach((m) => (m.castShadow = false));

  /* ---- paths ---- */
  const oPts = [
    v(-6.9, 5.4),
    v(-6.9, 3.0),
    v(-6.9, 1.6),
    v(-5.9, 0.5),
    v(-4.6, -0.3),
    v(-3.4, -0.9),
    v(-3.4, -1.8),
    v(-3.4, -2.7),
    v(-1.8, -2.5),
    v(0.3, -1.8),
    v(2.6, -0.9),
    v(4.4, -0.4),
    v(6.3, -0.1, 0.2),
  ];
  const pathO = new THREE.CatmullRomCurve3(oPts, false, 'centripetal');
  const pathC = new THREE.CatmullRomCurve3(
    oPts
      .slice()
      .reverse()
      .map((p) => p.clone().add(v(0, 0.05, 0.25))),
    false,
    'centripetal',
  );
  const pathG = new THREE.CatmullRomCurve3(
    [v(-6.4, -3.3, 0), v(-4.8, -2.85), v(-3.4, -2.7), v(-1.8, -2.5), v(0.3, -1.8), v(2.6, -0.9), v(4.4, -0.4), v(6.3, -0.1, 0.1)],
    false,
    'centripetal',
  );

  const o2s = [0, 1, 2].map(() => makeO2(1.15));
  const co2s = [0, 1, 2].map(() => makeCO2(1.05));
  const glu = makeGlucose(0.95);
  [...o2s, ...co2s, glu].forEach((m) => group.add(m));
  register(group);

  const tmp = new THREE.Vector3();
  return {
    group,
    update(tau, _dt, _vt, time) {
      /* gentle breathing of the lung */
      const br = 1 + Math.sin(time * 0.9) * 0.025;
      lobeL.scale.set(1.25 * br, 2.1 * br, 0.9);
      lobeR.scale.set(1.25 * br, 2.1 * br, 0.9);

      o2s.forEach((m, i) => {
        const p = seg(tau, i * 1.0, 13.0 + i * 1.0);
        pathO.getPointAt(p, tmp);
        m.position.copy(tmp);
        m.rotation.z = time * 0.8 + i;
        const a = Math.min(smooth(seg(tau, i * 1.0, i * 1.0 + 0.6)), 1 - smooth(seg(p, 0.96, 1)));
        setLocalAlpha(m, tau < 13.6 + i ? a : 0);
      });
      {
        const p = seg(tau, 6.5, 13.3);
        pathG.getPointAt(p, tmp);
        glu.position.copy(tmp);
        glu.rotation.z = time * 0.4;
        const a = Math.min(smooth(seg(tau, 6.5, 7.1)), 1 - smooth(seg(p, 0.96, 1)));
        setLocalAlpha(glu, tau > 6.4 && tau < 13.8 ? a : 0);
      }
      co2s.forEach((m, i) => {
        const t0 = 14 + i * 1.1;
        const p = seg(tau, t0, t0 + 10.4);
        pathC.getPointAt(p, tmp);
        m.position.copy(tmp);
        m.rotation.z = time * 0.6 + i;
        const a = Math.min(smooth(seg(tau, t0, t0 + 0.6)), 1 - smooth(seg(p, 0.96, 1)));
        setLocalAlpha(m, tau >= t0 ? a : 0);
      });
    },
  };
}
