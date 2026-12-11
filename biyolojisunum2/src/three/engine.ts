import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CamKey, LabelSpec, ViewSpec } from '../data';
import { Anim, setGroupAlpha } from './fx';
import { Mito, PartId } from './mito';
import { createRunner } from './runner';
import { BODY_CYCLE, createBody } from './body';
import { createCellBg } from './cellbg';
import { createGlyco, GLYCO_CYCLE } from './glyco';
import { createPyr, PYR_CYCLE } from './pyr';
import { createKrebs, KREBS_CYCLE } from './krebs';
import { createETS, ETS_CYCLE } from './ets';

export interface EngineEvents {
  onPhase: (text: string | null) => void;
  onHover: (p: PartId | null) => void;
  onPick: (p: PartId) => void;
  onCut: (open: boolean) => void;
}

interface LabelItem {
  spec: LabelSpec;
  el: HTMLDivElement;
  line: SVGLineElement;
  dot: SVGCircleElement;
}

const CYCLES: Record<string, number> = {
  runner: 1,
  body: BODY_CYCLE,
  cellbg: 1,
  glyco: GLYCO_CYCLE,
  pyr: PYR_CYCLE,
  krebs: KREBS_CYCLE,
  ets: ETS_CYCLE,
};

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export class Engine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 1, 0.05, 500);
  private controls: OrbitControls;
  private mito = new Mito();
  private anims: Record<string, Anim> = {};
  private alphas: Record<string, number> = {};
  private key: THREE.DirectionalLight;
  private ground: THREE.Mesh;
  private last = performance.now();
  private raf = 0;
  private time = 0;
  private viewT = 0;
  private view: ViewSpec | null = null;
  private token = 0;
  private ro: ResizeObserver;

  /* camera flights */
  private keys: CamKey[] = [];
  private pending: CamKey | null = null;
  private keyWait = 0;
  private fl: { t: number; dur: number; p0: THREE.Vector3; t0: THREE.Vector3; p1: THREE.Vector3; t1: THREE.Vector3 } | null = null;
  private lastPose: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;

  /* labels */
  private layer: HTMLDivElement;
  private svg: SVGSVGElement;
  private labels: LabelItem[] = [];
  private overlay: HTMLDivElement;

  /* mito state */
  private swayCur = 0.3;
  private mitoAlpha = 0;
  private pendingCut: { at: number; open: boolean } | null = null;
  private lastPhase = -2;
  private mitoAlphaTarget = 0;

  /* pointer */
  private ptr = new THREE.Vector2();
  private ptrDirty = false;
  private ptrDown: { x: number; y: number; t: number } | null = null;
  private hoverPart: PartId | null = null;
  private ray = new THREE.Raycaster();

  constructor(
    private container: HTMLElement,
    private ev: EngineEvents,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    const cv = this.renderer.domElement;
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
    container.appendChild(cv);

    /* lighting: soft studio environment + one soft key light */
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#cdd5dd', 0.55));
    this.key = new THREE.DirectionalLight('#fff8ef', 2.1);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    const sc = this.key.shadow.camera;
    sc.left = sc.bottom = -6.5;
    sc.right = sc.top = 6.5;
    sc.near = 1;
    sc.far = 40;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.radius = 5;
    this.scene.add(this.key, this.key.target);

    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120),
      new THREE.ShadowMaterial({ opacity: 0.16, color: '#2a3340' }),
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    /* content */
    this.scene.add(this.mito.root);
    const add = (name: string, a: Anim, parent: THREE.Object3D = this.scene) => {
      this.anims[name] = a;
      this.alphas[name] = 0;
      a.group.visible = false;
      parent.add(a.group);
    };
    add('runner', createRunner());
    add('body', createBody());
    add('cellbg', createCellBg());
    add('glyco', createGlyco());
    add('ets', createETS());
    add('pyr', createPyr(), this.mito.body);
    add('krebs', createKrebs(), this.mito.body);

    /* controls */
    this.controls = new OrbitControls(this.camera, cv);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.6;
    this.controls.zoomSpeed = 0.8;
    this.controls.minDistance = 0.7;
    this.controls.maxDistance = 90;
    this.controls.addEventListener('start', () => this.cancelFlights());

    /* label layer */
    this.layer = document.createElement('div');
    this.layer.className = 'label-layer';
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'label-svg');
    this.layer.appendChild(this.svg);
    container.appendChild(this.layer);

    this.overlay = document.createElement('div');
    this.overlay.className = 'fade-overlay';
    container.appendChild(this.overlay);

    /* pointer */
    cv.addEventListener('pointermove', this.onMove);
    cv.addEventListener('pointerleave', this.onLeave);
    cv.addEventListener('pointerdown', this.onDown);
    cv.addEventListener('pointerup', this.onUp);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
    this.tick = this.tick.bind(this);
    this.raf = requestAnimationFrame(this.tick);
  }

  /* ---------------- public api ---------------- */
  goto(v: ViewSpec) {
    if (!this.view) {
      this.setView(v, true);
      return;
    }
    if (this.view.world !== v.world) {
      const tk = ++this.token;
      this.overlay.style.opacity = '1';
      setTimeout(() => {
        if (tk !== this.token) return;
        this.setView(v, true);
        requestAnimationFrame(() => (this.overlay.style.opacity = '0'));
      }, 480);
    } else {
      this.token++;
      this.overlay.style.opacity = '0';
      this.setView(v, false);
    }
  }

  resetView() {
    if (!this.lastPose) return;
    this.keys = [];
    this.pending = null;
    this.startFlight(this.lastPose.pos, this.lastPose.target, 1.4);
  }

  toggleCut() {
    const open = this.mito.cutTarget < 0.5;
    this.pendingCut = null;
    this.mito.setCut(open);
    this.ev.onCut(open);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.token++;
    const cv = this.renderer.domElement;
    cv.removeEventListener('pointermove', this.onMove);
    cv.removeEventListener('pointerleave', this.onLeave);
    cv.removeEventListener('pointerdown', this.onDown);
    cv.removeEventListener('pointerup', this.onUp);
    this.controls.dispose();
    this.renderer.dispose();
    this.layer.remove();
    this.overlay.remove();
    cv.remove();
  }

  /* ---------------- view handling ---------------- */
  private aspectFactor() {
    const a = this.camera.aspect;
    return Math.min(2.4, Math.max(1.1, 1.75 / a));
  }
  private pose(k: CamKey) {
    const target = new THREE.Vector3(...k.target);
    const pos = new THREE.Vector3(...k.pos);
    pos.sub(target).multiplyScalar(this.aspectFactor()).add(target);
    return { pos, target };
  }

  private setView(v: ViewSpec, instant: boolean) {
    this.view = v;
    this.viewT = 0;
    this.lastPhase = -2;
    this.ev.onPhase(null);

    /* camera */
    this.cancelFlights();
    this.keys = v.cam.slice();
    const first = this.keys.shift()!;
    const p = this.pose(first);
    this.lastPose = this.pose(v.cam[v.cam.length - 1]);
    if (instant || first.dur === 0) {
      this.camera.position.copy(p.pos);
      this.controls.target.copy(p.target);
      this.controls.update();
    } else {
      this.startFlight(p.pos, p.target, first.dur ?? 2.2);
    }
    this.pending = null;
    this.nextKey();

    /* mito */
    const m = v.mito;
    this.mitoAlphaTarget = m.visible ? (m.alpha ?? 1) : 0;
    if (instant) this.mitoAlpha = this.mitoAlphaTarget;
    this.mito.focus = m.focus ?? null;
    this.mito.extras = m.extras ?? null;
    this.mito.showDrift = !!m.drift;
    this.pendingCut = null;
    if (m.cutDelay !== undefined) {
      if (instant) this.mito.setCutInstant(false);
      else this.mito.setCut(false);
      this.pendingCut = { at: m.cutDelay, open: m.cut };
      this.ev.onCut(false);
    } else {
      if (instant) this.mito.setCutInstant(m.cut);
      else this.mito.setCut(m.cut);
      this.ev.onCut(m.cut);
    }
    if (!m.pick) this.setHover(null);

    /* anims snap to the right alpha when the world changes */
    if (instant) {
      for (const n of Object.keys(this.alphas)) this.alphas[n] = v.show.includes(n) ? 1 : 0;
    }

    /* ground */
    this.ground.visible = v.ground !== null && v.ground !== undefined;
    if (v.ground !== null && v.ground !== undefined) this.ground.position.y = v.ground;

    this.buildLabels(v.labels);
  }

  private cancelFlights() {
    this.keys = [];
    this.pending = null;
    this.fl = null;
  }

  private nextKey() {
    const k = this.keys.shift();
    if (!k) return;
    this.pending = k;
    this.keyWait = k.wait ?? 0;
  }

  private startFlight(pos: THREE.Vector3, target: THREE.Vector3, dur: number) {
    this.fl = {
      t: 0,
      dur: Math.max(0.01, dur),
      p0: this.camera.position.clone(),
      t0: this.controls.target.clone(),
      p1: pos.clone(),
      t1: target.clone(),
    };
  }

  /* ---------------- labels ---------------- */
  private buildLabels(specs: LabelSpec[]) {
    this.labels.forEach((l) => {
      l.el.remove();
      l.line.remove();
      l.dot.remove();
    });
    this.labels = specs.map((spec) => {
      const el = document.createElement('div');
      el.className = 'lbl';
      el.textContent = spec.text;
      this.layer.appendChild(el);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('class', 'lbl-line');
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('r', '3.5');
      dot.setAttribute('class', 'lbl-dot');
      this.svg.appendChild(line);
      this.svg.appendChild(dot);
      return { spec, el, line, dot };
    });
  }

  private updateLabels() {
    const W = this.container.clientWidth;
    const H = this.container.clientHeight;
    const v = new THREE.Vector3();
    for (const l of this.labels) {
      const s = l.spec;
      if (typeof s.at === 'string') {
        const a = this.mito.anchors[s.at];
        v.copy(a);
        this.mito.body.localToWorld(v);
      } else {
        v.set(...s.at);
        if (s.space === 'mito') this.mito.body.localToWorld(v);
      }
      v.project(this.camera);
      const behind = v.z > 1;
      const x = (v.x * 0.5 + 0.5) * W;
      const y = (-v.y * 0.5 + 0.5) * H;
      let show = this.viewT > (s.delay ?? 0.5) && !behind;
      if (typeof s.at === 'string' || s.space === 'mito') {
        if (this.mitoAlpha < 0.45) show = false;
        if (s.interior && this.mito.cut < 0.75) show = false;
      }
      const len = (s.len ?? 60) * (W < 700 ? 0.7 : 1);
      const d = Math.hypot(s.dir[0], s.dir[1]) || 1;
      const ex = x + (s.dir[0] / d) * len;
      const ey = y + (s.dir[1] / d) * len;
      l.line.setAttribute('x1', x.toFixed(1));
      l.line.setAttribute('y1', y.toFixed(1));
      l.line.setAttribute('x2', ex.toFixed(1));
      l.line.setAttribute('y2', ey.toFixed(1));
      l.dot.setAttribute('cx', x.toFixed(1));
      l.dot.setAttribute('cy', y.toFixed(1));
      const side = s.dir[0] < -0.25 ? -1 : s.dir[0] > 0.25 ? 1 : 0;
      l.el.style.left = `${ex}px`;
      l.el.style.top = `${ey}px`;
      l.el.style.transform = `translate(${side < 0 ? '-100%' : side > 0 ? '0' : '-50%'}, ${
        s.dir[1] > 0.6 && side === 0 ? '0' : s.dir[1] < -0.6 && side === 0 ? '-100%' : '-50%'
      })`;
      l.el.style.marginLeft = side < 0 ? '-6px' : side > 0 ? '6px' : '0';
      const op = show ? '1' : '0';
      l.el.style.opacity = op;
      l.line.style.opacity = op;
      l.dot.style.opacity = op;
    }
  }

  /* ---------------- pointer ---------------- */
  private onMove = (e: PointerEvent) => {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ptrDirty = e.buttons === 0;
    if (e.buttons !== 0) this.setHover(null);
  };
  private onLeave = () => {
    this.ptrDirty = false;
    this.setHover(null);
  };
  private onDown = (e: PointerEvent) => {
    this.ptrDown = { x: e.clientX, y: e.clientY, t: performance.now() };
    this.setHover(null);
  };
  private onUp = (e: PointerEvent) => {
    const d = this.ptrDown;
    this.ptrDown = null;
    if (!d || !this.view?.mito.pick) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 450) return;
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    this.scene.updateMatrixWorld();
    const part = this.mito.pick(this.ray);
    if (part) this.ev.onPick(part);
  };
  private setHover(p: PartId | null) {
    if (p === this.hoverPart) return;
    this.hoverPart = p;
    this.mito.hover = p;
    this.renderer.domElement.style.cursor = p ? 'pointer' : '';
    this.ev.onHover(p);
  }

  private resize() {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.applyInset(w, h);
  }

  private inset = 0;
  setInset(px: number) {
    this.inset = px;
    this.applyInset(this.container.clientWidth || 1, this.container.clientHeight || 1);
  }
  private applyInset(w: number, h: number) {
    const shift = Math.min(this.inset, h * 0.45) / 2;
    this.camera.setViewOffset(w, h, 0, shift, w, h);
    this.camera.updateProjectionMatrix();
  }

  /* ---------------- main loop ---------------- */
  private tick() {
    this.raf = requestAnimationFrame(this.tick);
    const nowMs = performance.now();
    const dt = Math.min((nowMs - this.last) / 1000, (window as unknown as { __dtCap?: number }).__dtCap ?? 0.05);
    this.last = nowMs;
    this.time += dt;
    this.viewT += dt;
    const v = this.view;
    if (!v) return;

    /* camera flights */
    if (!this.fl && this.pending) {
      this.keyWait -= dt;
      if (this.keyWait <= 0) {
        const k = this.pending;
        this.pending = null;
        const p = this.pose(k);
        if (k.dur === 0) {
          this.camera.position.copy(p.pos);
          this.controls.target.copy(p.target);
          this.nextKey();
        } else this.startFlight(p.pos, p.target, k.dur ?? 2.2);
      }
    }
    if (this.fl) {
      const f = this.fl;
      f.t += dt;
      const u = ease(Math.min(1, f.t / f.dur));
      this.camera.position.lerpVectors(f.p0, f.p1, u);
      this.controls.target.lerpVectors(f.t0, f.t1, u);
      if (f.t >= f.dur) {
        this.fl = null;
        this.nextKey();
      }
    }
    this.controls.update();

    /* delayed cut opening */
    if (this.pendingCut && this.viewT >= this.pendingCut.at) {
      this.mito.setCut(this.pendingCut.open);
      this.ev.onCut(this.pendingCut.open);
      this.pendingCut = null;
    }

    /* mito */
    const k = 1 - Math.exp(-dt * 4);
    this.mitoAlpha += (this.mitoAlphaTarget - this.mitoAlpha) * k;
    if (Math.abs(this.mitoAlpha - this.mitoAlphaTarget) < 0.004) this.mitoAlpha = this.mitoAlphaTarget;
    this.mito.alpha = this.mitoAlpha;
    this.mito.root.visible = this.mitoAlpha > 0.01;
    setGroupAlpha(this.mito.root, this.mitoAlpha);
    this.swayCur += ((v.mito.sway ?? 0.3) - this.swayCur) * k;
    this.mito.body.rotation.y = this.swayCur * Math.sin(this.time * 0.22);
    this.mito.body.rotation.z = 0.035 * Math.sin(this.time * 0.37);
    this.mito.body.position.y = 0.07 * Math.sin(this.time * 0.65);
    this.mito.update(this.time, dt);

    /* hover picking */
    if (this.ptrDirty && v.mito.pick) {
      this.ptrDirty = false;
      this.scene.updateMatrixWorld();
      this.ray.setFromCamera(this.ptr, this.camera);
      this.setHover(this.mito.pick(this.ray));
    }

    /* scene groups */
    const at = Math.max(0, this.viewT - (v.animDelay ?? 0));
    for (const name of Object.keys(this.anims)) {
      const a = this.anims[name];
      const target = v.show.includes(name) ? 1 : 0;
      let cur = this.alphas[name];
      cur += (target - cur) * (1 - Math.exp(-dt * 4.5));
      if (Math.abs(cur - target) < 0.004) cur = target;
      this.alphas[name] = cur;
      a.group.visible = cur > 0.01;
      if (!a.group.visible) continue;
      setGroupAlpha(a.group, cur);
      const cyc = CYCLES[name] ?? 1;
      a.update(at % cyc, dt, this.viewT, this.time);
    }

    /* captions for the looping step animation */
    if (v.phases) {
      const total = v.phases.reduce((s, p) => s + p.dur, 0);
      let t = at % total;
      let idx = 0;
      for (; idx < v.phases.length; idx++) {
        if (t < v.phases[idx].dur) break;
        t -= v.phases[idx].dur;
      }
      idx = Math.min(idx, v.phases.length - 1);
      if (idx !== this.lastPhase) {
        this.lastPhase = idx;
        this.ev.onPhase(v.phases[idx].text);
      }
    }

    /* light + shadow follow the focus point */
    const t = this.controls.target;
    this.key.position.set(t.x + 4.5, t.y + 8, t.z + 6.5);
    this.key.target.position.copy(t);
    this.ground.position.x = t.x;
    this.ground.position.z = t.z;

    this.scene.updateMatrixWorld();
    this.updateLabels();
    this.renderer.render(this.scene, this.camera);
  }
}
