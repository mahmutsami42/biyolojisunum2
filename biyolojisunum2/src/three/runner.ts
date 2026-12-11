import * as THREE from 'three';
import { Anim, glossy, register } from './fx';

export const RUN_X = 100;

export function createRunner(): Anim {
  const group = new THREE.Group();
  group.position.x = RUN_X;
  const bodyMat = glossy('#4f7bb8', { rough: 0.35, clear: 0.7 });
  const limbMat = glossy('#4f7bb8', { rough: 0.35, clear: 0.7 });
  const headMat = glossy('#f0c4a0', { rough: 0.4, clear: 0.4 });
  const shoeMat = glossy('#e8553a', { rough: 0.35, clear: 0.6 });

  const cap = (len: number, r: number, mat: THREE.Material, centerY: number) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 10, 20), mat);
    m.position.y = centerY;
    m.castShadow = true;
    return m;
  };
  const joint = (r: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat);
    m.castShadow = true;
    return m;
  };

  const root = new THREE.Group();
  const pelvis = new THREE.Group();
  pelvis.position.y = 1.05;
  root.add(pelvis);
  pelvis.add(joint(0.19, bodyMat));

  const torso = new THREE.Group();
  torso.rotation.z = -0.28;
  torso.add(cap(0.52, 0.2, bodyMat, 0.38));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 28, 20), headMat);
  head.position.set(0.03, 0.92, 0);
  head.castShadow = true;
  torso.add(head);
  pelvis.add(torso);

  const makeLeg = (z: number) => {
    const hip = new THREE.Group();
    hip.position.set(0, 0, z);
    hip.add(cap(0.4, 0.105, limbMat, -0.27));
    const knee = new THREE.Group();
    knee.position.y = -0.52;
    knee.add(cap(0.38, 0.085, limbMat, -0.25));
    knee.add(joint(0.09, limbMat));
    const ankle = new THREE.Group();
    ankle.position.y = -0.5;
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 8, 14), shoeMat);
    foot.rotation.z = Math.PI / 2;
    foot.position.set(0.1, -0.04, 0);
    foot.castShadow = true;
    ankle.add(foot);
    knee.add(ankle);
    hip.add(knee);
    pelvis.add(hip);
    return { hip, knee };
  };
  const makeArm = (z: number) => {
    const sh = new THREE.Group();
    sh.position.set(0.05, 0.66, z);
    sh.add(cap(0.26, 0.07, limbMat, -0.2));
    sh.add(joint(0.085, limbMat));
    const el = new THREE.Group();
    el.position.y = -0.38;
    el.add(cap(0.24, 0.06, limbMat, -0.18));
    el.add(joint(0.07, limbMat));
    sh.add(el);
    torso.add(sh);
    return { sh, el };
  };
  const legs = [makeLeg(0.13), makeLeg(-0.13)];
  const arms = [makeArm(0.27), makeArm(-0.27)];

  group.add(root);
  register(group);

  return {
    group,
    update(_tau, _dt, _vt, time) {
      const w = (Math.PI * 2) / 1.15;
      legs.forEach((l, i) => {
        const th = time * w + i * Math.PI;
        l.hip.rotation.z = 0.75 * Math.sin(th) + 0.05;
        l.knee.rotation.z = -(0.7 + 0.6 * Math.sin(th - 1.1));
      });
      arms.forEach((a, i) => {
        const th = time * w + i * Math.PI;
        a.sh.rotation.z = -0.8 * Math.sin(th);
        a.el.rotation.z = 1.45 + 0.2 * Math.sin(th);
      });
      root.position.y = Math.abs(Math.sin(time * w * 0.5)) * 0.08;
      root.rotation.y = Math.sin(time * 0.3) * 0.1;
    },
  };
}
