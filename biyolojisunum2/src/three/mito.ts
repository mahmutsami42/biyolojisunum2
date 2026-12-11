import * as THREE from 'three';
import { glossy, register, setLocalAlpha, smooth } from './fx';
import { makeATPSynthase, makeComplex } from './proteins';

export type PartId = 'outer' | 'ims' | 'inner' | 'crista' | 'matrix' | 'dna' | 'ribo';

/* ---------- dimensions (model units) ---------- */
export const A = 2.3; // half length
export const B = 1.3; // radius
export const T_O = 0.1; // outer membrane thickness
export const GAP = 0.075; // intermembrane space
export const T_I = 0.055; // inner membrane thickness
export const AI = A - T_O - GAP;
export const BI = B - T_O - GAP;
export const WMAX = Math.PI / 2; // half angle of the removed wedge (rad)

/** Cristae: deep plate-like folds entering alternately from two sides. */
const CRISTAE = [
  { x: -1.5, phi: 2.29 },
  { x: -0.5, phi: 3.99 },
  { x: 0.5, phi: 2.29 },
  { x: 1.5, phi: 3.99 },
];
const HWX = 0.16;
const HWP = 2.0;
const DEPTH = 0.74;

const TAU = Math.PI * 2;
const wrapPi = (a: number) => {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
};

export function grooveFactor(x: number, phi: number) {
  let d = 0;
  for (const c of CRISTAE) {
    const t = (x - c.x) / HWX;
    const gx = Math.exp(-t * t * t * t);
    if (gx < 1e-4) continue;
    const dp = Math.abs(wrapPi(phi - c.phi));
    if (dp >= HWP) continue;
    const b = Math.pow((1 + Math.cos((Math.PI * dp) / HWP)) / 2, 0.6);
    d = Math.max(d, b * gx);
  }
  return 1 - DEPTH * d;
}

type Face2D = (s: number, phi: number) => [number, number];

/** outer face of the inner membrane (profile with cristae) */
const fnIB = (s: number, phi: number): [number, number] => {
  const x = -AI * Math.cos(s);
  return [x, BI * Math.sin(s) * grooveFactor(x, phi)];
};

function pointAt(fn: Face2D, s: number, phi: number, off: number) {
  const e = 1e-3;
  const [x0, r0] = fn(s, phi);
  const [xa, ra] = fn(s - e, phi);
  const [xb, rb] = fn(s + e, phi);
  const tx = xb - xa;
  const tr = rb - ra;
  const L = Math.hypot(tx, tr) || 1;
  const nx = -tr / L;
  const nr = tx / L;
  return { x: x0 - off * nx, r: Math.max(0, r0 - off * nr), nx, nr };
}

const innerFace = (off: number): Face2D => (s, phi) => {
  const p = pointAt(fnIB, s, phi, off);
  return [p.x, p.r];
};

/* ---------- thick shell with an animated wedge cut ---------- */
class Shell {
  geo = new THREE.BufferGeometry();
  mesh: THREE.Mesh;
  private pos: Float32Array;
  constructor(
    private fa: Face2D,
    private fb: Face2D,
    private s0: number,
    private s1: number,
    private S: number,
    private N: number,
    mat: THREE.Material,
  ) {
    const G = (S + 1) * (N + 1);
    const total = 2 * G + 4 * (S + 1);
    this.pos = new Float32Array(total * 3);
    const idx: number[] = [];
    for (let i = 0; i < S; i++) {
      for (let j = 0; j < N; j++) {
        const a = i * (N + 1) + j;
        const b = (i + 1) * (N + 1) + j;
        const c = a + 1;
        const d = b + 1;
        idx.push(a, b, c, b, d, c);
        idx.push(G + a, G + c, G + b, G + b, G + c, G + d);
      }
    }
    const R0 = 2 * G;
    const R1 = R0 + 2 * (S + 1);
    for (let i = 0; i < S; i++) {
      const p = R0 + 2 * i;
      idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
      const q = R1 + 2 * i;
      idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
    }
    this.geo.setIndex(idx);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  update(w: number) {
    const { S, N, s0, s1, pos } = this;
    const G = (S + 1) * (N + 1);
    const R0 = 2 * G;
    const R1 = R0 + 2 * (S + 1);
    const span = TAU - 2 * w;
    for (let i = 0; i <= S; i++) {
      const s = s0 + ((s1 - s0) * i) / S;
      for (let j = 0; j <= N; j++) {
        const phi = w + (span * j) / N;
        const sn = Math.sin(phi);
        const cs = Math.cos(phi);
        const [xa, ra] = this.fa(s, phi);
        const [xb, rb] = this.fb(s, phi);
        let o = (i * (N + 1) + j) * 3;
        pos[o] = xa;
        pos[o + 1] = ra * sn;
        pos[o + 2] = ra * cs;
        let o2 = o + G * 3;
        pos[o2] = xb;
        pos[o2 + 1] = rb * sn;
        pos[o2 + 2] = rb * cs;
        if (j === 0 || j === N) {
          const base = (j === 0 ? R0 : R1) + 2 * i;
          o = base * 3;
          pos[o] = xa;
          pos[o + 1] = ra * sn;
          pos[o + 2] = ra * cs;
          o = (base + 1) * 3;
          pos[o] = xb;
          pos[o + 1] = rb * sn;
          pos[o + 2] = rb * cs;
        }
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
    if (w < 1e-3) {
      const n = this.geo.attributes.normal.array as Float32Array;
      for (let i = 0; i <= S; i++) {
        for (const off of [0, G * 3]) {
          const a = i * (N + 1) * 3 + off;
          const b = (i * (N + 1) + N) * 3 + off;
          for (let k = 0; k < 3; k++) {
            const v = (n[a + k] + n[b + k]) / 2;
            n[a + k] = v;
            n[b + k] = v;
          }
        }
      }
    }
    this.geo.computeBoundingSphere();
  }
}

/* ---------- flat cut faces (matrix and intermembrane space) ---------- */
type RowFn = (s: number, phi: number) => [number, number, number, number]; // x0,r0,x1,r1
class CutFaces {
  geo = new THREE.BufferGeometry();
  mesh: THREE.Mesh;
  private pos: Float32Array;
  private nor: Float32Array;
  constructor(
    private row: RowFn,
    private S: number,
    private K: number,
    mat: THREE.Material,
  ) {
    const G = (S + 1) * (K + 1);
    this.pos = new Float32Array(G * 2 * 3);
    this.nor = new Float32Array(G * 2 * 3);
    const idx: number[] = [];
    for (let e = 0; e < 2; e++) {
      for (let i = 0; i < S; i++) {
        for (let k = 0; k < K; k++) {
          const a = e * G + i * (K + 1) + k;
          const b = a + K + 1;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    this.geo.setIndex(idx);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }
  update(w: number) {
    const { S, K, pos, nor } = this;
    const G = (S + 1) * (K + 1);
    for (let e = 0; e < 2; e++) {
      const phi = e === 0 ? w : TAU - w;
      const sn = Math.sin(phi);
      const cs = Math.cos(phi);
      for (let i = 0; i <= S; i++) {
        const s = (Math.PI * i) / S;
        const [x0, r0, x1, r1] = this.row(s, phi);
        for (let k = 0; k <= K; k++) {
          const f = k / K;
          const x = x0 + (x1 - x0) * f;
          const r = r0 + (r1 - r0) * f;
          const o = (e * G + i * (K + 1) + k) * 3;
          pos[o] = x;
          pos[o + 1] = r * sn;
          pos[o + 2] = r * cs;
          nor[o] = 0;
          nor[o + 1] = cs;
          nor[o + 2] = -sn;
        }
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.normal.needsUpdate = true;
    this.geo.computeBoundingSphere();
  }
}

class CoilCurve extends THREE.Curve<THREE.Vector3> {
  constructor(
    private base: THREE.CatmullRomCurve3,
    private turns: number,
    private rad: number,
  ) {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const p = this.base.getPointAt(t);
    const tan = this.base.getTangentAt(t).normalize();
    const ref = Math.abs(tan.x) < 0.8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const n = new THREE.Vector3().crossVectors(tan, ref).normalize();
    const b = new THREE.Vector3().crossVectors(tan, n);
    const a = t * this.turns * TAU;
    return target.copy(p).addScaledVector(n, Math.cos(a) * this.rad).addScaledVector(b, Math.sin(a) * this.rad);
  }
}

/* ---------- the mitochondrion ---------- */
const COLORS = {
  outer: '#e04a24',
  inner: '#b7cc35',
  matrix: '#939b24',
  ims: '#f5b866',
  dna: '#2f5fcc',
  ribo: '#37a84a',
};

export class Mito {
  root = new THREE.Group();
  body = new THREE.Group();
  parts = {} as Record<PartId, THREE.Group>;
  anchors: Record<string, THREE.Vector3> = {};
  focus: PartId | null = null;
  hover: PartId | null = null;
  extras: number | null = null; // forced alpha of DNA/ribosomes
  showDrift = false;
  alpha = 1;

  cutTarget = 1;
  private cutP = 0;
  cut = 0;
  private lastW = -1;
  private shells: Shell[] = [];
  private faces: CutFaces[] = [];
  private creaOverlays: Shell[] = [];
  private cur: Record<PartId, number> = { outer: 1, ims: 1, inner: 1, crista: 0, matrix: 1, dna: 1, ribo: 1 };
  private glow: Record<PartId, number> = { outer: 0, ims: 0, inner: 0, crista: 0, matrix: 0, dna: 0, ribo: 0 };
  private drift = new THREE.Group();
  private driftBase: THREE.Vector3[] = [];
  private outerShell!: Shell;
  private innerShell!: Shell;
  private imsFaces!: CutFaces;
  private matrixFaces!: CutFaces;

  constructor() {
    this.root.add(this.body);

    /* outer membrane */
    const outerMat = glossy(COLORS.outer, { rough: 0.28, clear: 0.9, side: THREE.DoubleSide });
    this.outerShell = new Shell(
      (s) => [-A * Math.cos(s), B * Math.sin(s)],
      (s) => [-(A - T_O) * Math.cos(s), (B - T_O) * Math.sin(s)],
      0,
      Math.PI,
      96,
      72,
      outerMat,
    );
    const pOuter = new THREE.Group();
    pOuter.add(this.outerShell.mesh);

    /* inner membrane (with cristae) */
    const innerMat = glossy(COLORS.inner, { rough: 0.32, clear: 0.7, side: THREE.DoubleSide });
    this.innerShell = new Shell(innerFace(0), innerFace(T_I), 0, Math.PI, 300, 64, innerMat);
    const pInner = new THREE.Group();
    pInner.add(this.innerShell.mesh);

    /* crista overlays (only shown when cristae are highlighted) */
    const pCrista = new THREE.Group();
    const cristaMat = glossy(COLORS.inner, { rough: 0.32, clear: 0.7, side: THREE.DoubleSide });
    for (const c of CRISTAE) {
      const s0 = Math.acos(-(c.x - 0.42) / AI);
      const s1 = Math.acos(-(c.x + 0.42) / AI);
      const sh = new Shell(innerFace(-0.007), innerFace(T_I + 0.007), s0, s1, 70, 64, cristaMat);
      this.creaOverlays.push(sh);
      pCrista.add(sh.mesh);
    }

    /* intermembrane space: cut faces + faint sheet */
    const imsMat = glossy(COLORS.ims, { rough: 0.3, opacity: 0.62, side: THREE.DoubleSide });
    this.imsFaces = new CutFaces(
      (s, phi) => {
        const xo = -(A - T_O) * Math.cos(s);
        const ro = (B - T_O) * Math.sin(s);
        const xc = Math.max(-AI, Math.min(AI, xo));
        const si = Math.acos(-xc / AI);
        const [xi, ri] = fnIB(si, phi);
        return [xi, ri, xo, ro];
      },
      300,
      1,
      imsMat,
    );
    this.imsFaces.mesh.renderOrder = 2;
    const sheetMat = glossy('#f7c88e', { rough: 0.3, opacity: 0.2, side: THREE.DoubleSide });
    const sheet = new Shell(
      (s) => [-(A - T_O - GAP / 2) * Math.cos(s), (B - T_O - GAP / 2) * Math.sin(s) + 0.003],
      (s) => [-(A - T_O - GAP / 2) * Math.cos(s), (B - T_O - GAP / 2) * Math.sin(s) - 0.003],
      0,
      Math.PI,
      60,
      64,
      sheetMat,
    );
    sheet.mesh.castShadow = false;
    const pIms = new THREE.Group();
    pIms.add(this.imsFaces.mesh, sheet.mesh);

    /* matrix: translucent olive cut faces */
    const matrixMat = glossy(COLORS.matrix, { rough: 0.25, clear: 0.8, opacity: 0.4, side: THREE.DoubleSide });
    this.matrixFaces = new CutFaces(
      (s, phi) => {
        const p = pointAt(fnIB, s, phi, T_I + 0.004);
        return [p.x, 0, p.x, p.r];
      },
      300,
      1,
      matrixMat,
    );
    this.matrixFaces.mesh.renderOrder = 1;
    const pMatrix = new THREE.Group();
    pMatrix.add(this.matrixFaces.mesh);

    this.shells.push(this.outerShell, this.innerShell, ...this.creaOverlays, sheet);
    this.faces.push(this.imsFaces, this.matrixFaces);

    /* DNA: thin blue coiled strands */
    const pDna = new THREE.Group();
    const dnaMat = glossy(COLORS.dna, { rough: 0.3, clear: 0.6 });
    const strands: number[][][] = [
      [[-0.14, -0.55, 0.05], [-0.2, -0.2, 0.22], [-0.04, 0.12, 0.1], [-0.16, 0.5, -0.06]],
      [[0.1, -0.5, -0.12], [0.22, -0.12, 0.04], [0.08, 0.25, 0.2], [0.16, 0.56, 0.04]],
      [[0.0, -0.46, 0.26], [0.1, -0.05, -0.1], [-0.08, 0.3, 0.02], [0.02, 0.52, 0.24]],
    ];
    strands.forEach((pts) => {
      const base = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      const coil = new CoilCurve(base, 13, 0.055);
      const m = new THREE.Mesh(new THREE.TubeGeometry(coil, 360, 0.014, 6, false), dnaMat);
      m.castShadow = true;
      pDna.add(m);
    });

    /* ribosomes: few small green spheres */
    const pRibo = new THREE.Group();
    const riboMat = glossy(COLORS.ribo, { rough: 0.3, clear: 0.7 });
    const riboPts = [
      [-1.2, 0.45, -0.15],
      [-1.25, -0.3, 0.05],
      [1.2, 0.4, 0.05],
      [1.25, -0.4, -0.2],
      [-1.85, 0.1, 0.0],
      [1.85, -0.05, 0.1],
    ];
    riboPts.forEach((p) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), riboMat);
      m.position.set(p[0], p[1], p[2]);
      m.castShadow = true;
      pRibo.add(m);
    });

    /* ATP synthase + electron transport proteins on the inner membrane */
    const prot = new THREE.Group();
    const spots: [number, number, 'atp' | 'I' | 'III' | 'IV'][] = [
      [-1.0, 2.9, 'atp'],
      [-0.9, 3.5, 'III'],
      [0.0, 2.4, 'I'],
      [0.05, 3.3, 'atp'],
      [0.0, 4.1, 'IV'],
      [1.0, 3.0, 'atp'],
      [1.0, 3.7, 'I'],
      [-1.9, 3.14, 'atp'],
      [1.9, 3.14, 'III'],
      [-1.0, 4.3, 'IV'],
      [1.0, 2.3, 'atp'],
    ];
    spots.forEach(([x, phi, type]) => {
      const s = Math.acos(-x / AI);
      const p = pointAt(fnIB, s, phi, T_I * 0.5);
      const pos = new THREE.Vector3(p.x, p.r * Math.sin(phi), p.r * Math.cos(phi));
      const dir = new THREE.Vector3(-p.nx, -p.nr * Math.sin(phi), -p.nr * Math.cos(phi)).normalize();
      const obj = type === 'atp' ? makeATPSynthase(1) : makeComplex(type, 1);
      const sc = type === 'atp' ? 0.17 : 0.15;
      obj.scale.setScalar(sc);
      obj.position.copy(pos);
      obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      prot.add(obj);
    });
    pInner.add(prot);

    /* drifting particles (few, small) */
    const driftMat = glossy('#f3edbd', { rough: 0.3 });
    const driftPts = [
      [-1.0, 0.0, 0.1],
      [-0.8, -0.5, 0.0],
      [0.9, 0.2, 0.0],
      [1.0, -0.3, 0.1],
      [-1.8, -0.1, 0.0],
      [0.0, -0.7, 0.0],
    ];
    driftPts.forEach((p) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), driftMat);
      m.position.set(p[0], p[1], p[2]);
      this.drift.add(m);
      this.driftBase.push(new THREE.Vector3(...p));
    });
    register(this.drift);

    this.parts = { outer: pOuter, ims: pIms, inner: pInner, crista: pCrista, matrix: pMatrix, dna: pDna, ribo: pRibo };
    (Object.keys(this.parts) as PartId[]).forEach((k) => {
      this.body.add(this.parts[k]);
      register(this.parts[k]);
      for (const m of this.parts[k].userData.mats as THREE.MeshPhysicalMaterial[]) {
        m.emissive.copy(m.color);
        m.emissiveIntensity = 0;
      }
    });
    this.body.add(this.drift);
    register(this.root);

    /* label anchors (local coordinates, on the cut plane) */
    const P = (x: number, r: number, phi: number) =>
      new THREE.Vector3(x, r * Math.sin(phi), r * Math.cos(phi));
    const top = WMAX;
    const bot = TAU - WMAX;
    const rOut = (x: number) => (B - T_O / 2) * Math.sqrt(Math.max(0, 1 - (x / (A - T_O / 2)) ** 2));
    this.anchors.outer = P(-1.25, rOut(-1.25), top);
    {
      const x = 1.0;
      const ro = (B - T_O) * Math.sqrt(1 - (x / (A - T_O)) ** 2);
      const ri = BI * Math.sqrt(1 - (x / AI) ** 2);
      this.anchors.ims = P(x, (ro + ri) / 2, top);
    }
    {
      const x = -1.0;
      const p = pointAt(fnIB, Math.acos(-x / AI), bot, T_I / 2);
      this.anchors.inner = P(p.x, p.r, bot);
    }
    {
      const x = 0.5;
      const p = pointAt(fnIB, Math.acos(-x / AI), top, T_I / 2);
      this.anchors.crista = P(p.x, p.r, top);
    }
    this.anchors.matrix = P(0.0, 0.8, bot);
    this.anchors.dna = new THREE.Vector3(-0.2, -0.2, 0.22);
    this.anchors.ribo = new THREE.Vector3(1.2, 0.4, 0.05);

    this.rebuild(0);
    this.cut = 0;
    this.cutP = 0;
  }

  private rebuild(w: number) {
    this.lastW = w;
    this.shells.forEach((s) => s.update(w));
    this.faces.forEach((f) => f.update(w));
  }

  setCut(open: boolean) {
    this.cutTarget = open ? 1 : 0;
  }
  setCutInstant(open: boolean) {
    this.cutTarget = open ? 1 : 0;
    this.cutP = this.cutTarget;
  }

  get pickables() {
    return [this.outerShell.mesh, this.innerShell.mesh, this.imsFaces.mesh, this.matrixFaces.mesh];
  }

  pick(ray: THREE.Raycaster): PartId | null {
    if (this.alpha < 0.5) return null;
    const list = this.pickables.filter((m) => m.visible && m.parent?.visible);
    const hits = ray.intersectObjects(list, false);
    if (!hits.length) return null;
    const h = hits[0];
    if (h.object === this.outerShell.mesh) return 'outer';
    if (h.object === this.imsFaces.mesh) return 'ims';
    if (h.object === this.matrixFaces.mesh) return 'matrix';
    const p = this.body.worldToLocal(h.point.clone());
    let phi = Math.atan2(p.y, p.z);
    if (phi < 0) phi += TAU;
    return grooveFactor(p.x, phi) < 0.93 ? 'crista' : 'inner';
  }

  private targetAlpha(part: PartId): number {
    const f = this.focus;
    const DIM = 0.2;
    let a: number;
    if (part === 'crista') {
      a = f === 'crista' || this.hover === 'crista' ? 1 : 0;
    } else if (!f) {
      a = 1;
    } else {
      const on: Record<PartId, Partial<Record<PartId, number>>> = {
        outer: { outer: 1 },
        ims: { ims: 1 },
        inner: { inner: 1 },
        crista: { inner: 0.4 },
        matrix: { matrix: 1, dna: 1, ribo: 1 },
        dna: { dna: 1 },
        ribo: { ribo: 1 },
      };
      a = on[f][part] ?? DIM;
    }
    if ((part === 'dna' || part === 'ribo') && this.extras !== null) a = Math.min(a, this.extras);
    return a;
  }

  update(t: number, dt: number) {
    /* cut animation */
    const dir = Math.sign(this.cutTarget - this.cutP);
    if (dir !== 0) {
      this.cutP += (dir * dt) / 1.25;
      if ((dir > 0 && this.cutP > this.cutTarget) || (dir < 0 && this.cutP < this.cutTarget)) this.cutP = this.cutTarget;
    }
    this.cut = smooth(this.cutP);
    const w = WMAX * this.cut;
    if (Math.abs(w - this.lastW) > 2e-4) this.rebuild(w);
    this.imsFaces.mesh.visible = this.matrixFaces.mesh.visible = this.cut > 0.015;

    /* focus dimming + glow */
    const k = 1 - Math.exp(-dt * 5);
    (Object.keys(this.parts) as PartId[]).forEach((id) => {
      this.cur[id] += (this.targetAlpha(id) - this.cur[id]) * k;
      setLocalAlpha(this.parts[id], this.cur[id]);
      let g = 0;
      if (this.focus === id) g = 0.1 + 0.08 * Math.sin(t * 2.2);
      if (this.hover === id) g = 0.3;
      this.glow[id] += (g - this.glow[id]) * k;
      for (const m of this.parts[id].userData.mats as THREE.MeshPhysicalMaterial[]) m.emissiveIntensity = this.glow[id];
    });
    setLocalAlpha(this.drift, this.showDrift ? this.cur.matrix : 0);
    if (this.drift.visible) {
      this.drift.children.forEach((c, i) => {
        const b = this.driftBase[i];
        c.position.set(
          b.x + Math.sin(t * 0.45 + i * 1.7) * 0.18,
          b.y + Math.cos(t * 0.38 + i * 2.3) * 0.16,
          b.z + Math.sin(t * 0.3 + i) * 0.08,
        );
      });
    }
  }
}
