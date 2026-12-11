import type { PartId } from './three/mito';
import { RUN_X } from './three/runner';
import { BODY_X } from './three/body';

export interface LabelSpec {
  text: string;
  at: string | [number, number, number];
  space?: 'mito' | 'world';
  dir: [number, number];
  len?: number;
  interior?: boolean;
  delay?: number;
}
export interface CamKey {
  pos: [number, number, number];
  target: [number, number, number];
  dur?: number;
  wait?: number;
}
export interface Phase {
  text: string;
  dur: number;
}
export interface ViewSpec {
  id: string;
  world: 'home' | 'runner' | 'body' | 'cell' | 'mito';
  cam: CamKey[];
  show: string[];
  mito: {
    visible: boolean;
    alpha?: number;
    focus?: PartId | null;
    cut: boolean;
    cutDelay?: number;
    extras?: number | null;
    drift?: boolean;
    sway?: number;
    pick?: boolean;
  };
  labels: LabelSpec[];
  legend?: { color: string; text: string }[];
  phases?: Phase[];
  animDelay?: number;
  ground?: number | null;
  kesit?: boolean;
}

export interface StepText {
  title: string;
  text: string;
  view: ViewSpec;
  extra?: 'inspect' | 'summary';
}

const C = {
  glucose: '#f59e0b',
  pyruvate: '#8b5cf6',
  acetyl: '#0d9488',
  nadh: '#db2777',
  fadh: '#f9a8d4',
  atp: '#ffd400',
  co2: '#4b5563',
  o2: '#3b82f6',
  hplus: '#ef4444',
  e: '#06b6d4',
};

const MITO_CAM: CamKey = { pos: [2.2, 1.5, 8.2], target: [0, 0, 0] };

const mitoDefault = {
  visible: true,
  focus: null,
  cut: true,
  extras: null,
  drift: true,
  sway: 0.3,
  pick: true,
} as const;

/* ------------------------------------------------------------------ */
/*  Home                                                              */
/* ------------------------------------------------------------------ */
export const HOME_VIEW: ViewSpec = {
  id: 'home',
  world: 'mito',
  cam: [{ pos: [1.0, 1.3, 9.6], target: [-1.9, -0.1, 0] }],
  show: [],
  mito: { ...mitoDefault, sway: 0.5, pick: false },
  labels: [],
  ground: -2.0,
};

/* ------------------------------------------------------------------ */
/*  Mode 1: Hücresel Solunum Yolculuğu                                */
/* ------------------------------------------------------------------ */
const noMito = { visible: false, cut: true, focus: null } as const;

export const JOURNEY: StepText[] = [
  {
    title: 'Enerji ihtiyacı',
    text: "Hücrelerin hareket ve yaşamsal olaylar için enerjiye ihtiyacı vardır. Hücresel solunum, glikozdaki enerjiyi ATP'ye aktarır.",
    view: {
      id: 'j1',
      world: 'runner',
      cam: [{ pos: [RUN_X + 1.2, 1.5, 6.6], target: [RUN_X, 1.0, 0] }],
      show: ['runner'],
      mito: noMito,
      labels: [],
      ground: 0,
    },
  },
  {
    title: 'Oksijenin yolculuğu',
    text: 'Oksijen ve glikoz kanla hücreye ulaşır; karbondioksit akciğere döner. Oksijen her aşamada değil, yalnızca belirli bir aşamada kullanılır.',
    view: {
      id: 'j2',
      world: 'body',
      cam: [{ pos: [BODY_X - 0.6, 0.6, 23], target: [BODY_X - 0.6, 0.2, 0] }],
      show: ['body'],
      mito: noMito,
      labels: [
        { text: 'Akciğer', at: [BODY_X - 8.5, -0.6, 0], space: 'world', dir: [-0.3, 1], len: 60 },
        { text: 'Alveol', at: [BODY_X - 3.4, 0.1, 0], space: 'world', dir: [0.6, -1], len: 90 },
        { text: 'Kan damarı', at: [BODY_X - 0.8, -2.2, 0], space: 'world', dir: [0.4, 1], len: 70 },
        { text: 'Vücut hücresi', at: [BODY_X + 7.0, 1.9, 0], space: 'world', dir: [0.2, -1], len: 55 },
      ],
      legend: [
        { color: C.o2, text: 'Oksijen (O₂)' },
        { color: C.co2, text: 'Karbondioksit (CO₂)' },
        { color: C.glucose, text: 'Glikoz' },
      ],
      phases: [
        { text: 'Oksijen soluk yoluyla alveole ulaşır ve kana geçer.', dur: 6.5 },
        { text: 'Kan, oksijeni ve glikozu hücreye taşır.', dur: 7 },
        { text: 'Hücrede oluşan CO₂ kana geçer, akciğere taşınır ve dışarı verilir.', dur: 13.5 },
      ],
      animDelay: 0.5,
    },
  },
  {
    title: 'Hücre ve mitokondri',
    text: 'Hücrenin içinde çok sayıda organel bulunur. Hücresel solunumun önemli bir bölümü mitokondride gerçekleşir.',
    extra: 'inspect',
    view: {
      id: 'j3',
      world: 'cell',
      cam: [
        { pos: [0, 5, 44], target: [-2, 1, -4], dur: 0 },
        { pos: [2.8, 1.6, 7.6], target: [0, 0, 0], dur: 4.6, wait: 1.2 },
      ],
      show: ['cellbg'],
      mito: { visible: true, focus: null, cut: true, cutDelay: 4.6, extras: null, drift: false, sway: 0.25 },
      labels: [
        { text: 'Dış zar', at: 'outer', dir: [-1, -0.5], len: 60, delay: 6.4 },
        { text: 'Krista', at: 'crista', dir: [0.9, -0.8], len: 60, interior: true, delay: 6.6 },
        { text: 'İç zar', at: 'inner', dir: [-1, 0.5], len: 60, interior: true, delay: 6.8 },
        { text: 'Matriks', at: 'matrix', dir: [0.7, 1], len: 60, interior: true, delay: 7.0 },
      ],
      kesit: true,
    },
  },
  {
    title: 'Glikoliz — sitoplazma',
    text: 'Glikoliz sitoplazmada gerçekleşir. Bir glikoz molekülü iki pirüvata ayrılır ve net 2 ATP elde edilir.',
    view: {
      id: 'j4',
      world: 'cell',
      cam: [{ pos: [-2.2, 2.6, 12.8], target: [-3.4, 0.8, 0], dur: 2.8 }],
      show: ['cellbg', 'glyco'],
      mito: { visible: true, alpha: 1, focus: null, cut: false, extras: null, drift: false, sway: 0.15 },
      labels: [
        { text: 'Sitoplazma', at: [-3.2, 0.4, 1.5], space: 'world', dir: [0.3, -1], len: 55, delay: 1.5 },
        { text: 'Mitokondri', at: [0, 1.15, 0], space: 'world', dir: [0.7, -1], len: 55, delay: 1.5 },
      ],
      legend: [
        { color: C.glucose, text: 'Glikoz' },
        { color: C.pyruvate, text: 'Pirüvat' },
        { color: C.atp, text: 'ATP' },
      ],
      phases: [
        { text: 'Sitoplazmada bir glikoz molekülü bulunur.', dur: 6 },
        { text: 'Glikoz, iki pirüvata ayrılır.', dur: 6 },
        { text: 'Net 2 ATP elde edilir.', dur: 6 },
      ],
      animDelay: 1.2,
      kesit: true,
    },
  },
  {
    title: 'Pirüvatın oksidasyonu — matriks',
    text: "İki pirüvat mitokondrinin matriksine girer. Her biri asetil-KoA'ya dönüşürken CO₂ salınır ve NADH oluşur.",
    view: {
      id: 'j5',
      world: 'cell',
      cam: [{ pos: [0.3, 1.0, 6.6], target: [0, 0.1, 0], dur: 2.6 }],
      show: ['pyr'],
      mito: { visible: true, focus: 'matrix', cut: true, extras: 0.12, drift: false, sway: 0.1 },
      labels: [{ text: 'Matriks', at: 'matrix', dir: [0.7, 1], len: 55, interior: true, delay: 2.4 }],
      legend: [
        { color: C.pyruvate, text: 'Pirüvat' },
        { color: C.acetyl, text: 'Asetil-KoA' },
        { color: C.co2, text: 'CO₂' },
        { color: C.nadh, text: 'NADH' },
      ],
      phases: [
        { text: 'İki pirüvat mitokondriye, matrikse girer.', dur: 7 },
        { text: "Her pirüvat asetil-KoA'ya dönüşür; CO₂ salınır, NADH oluşur.", dur: 7 },
      ],
      animDelay: 1.2,
      kesit: true,
    },
  },
  {
    title: 'Krebs döngüsü — matriks',
    text: "Asetil-KoA matrikste Krebs döngüsüne girer. Döngü CO₂ salar; NADH ve FADH₂ ile az miktarda ATP üretir.",
    view: {
      id: 'j6',
      world: 'cell',
      cam: [{ pos: [0.1, 0.5, 6.4], target: [0, 0, 0], dur: 2.4 }],
      show: ['krebs'],
      mito: { visible: true, focus: 'matrix', cut: true, extras: 0.1, drift: false, sway: 0.1 },
      labels: [{ text: 'Matriks', at: 'matrix', dir: [0.8, 1], len: 55, interior: true, delay: 2.4 }],
      legend: [
        { color: C.acetyl, text: 'Asetil-KoA' },
        { color: C.co2, text: 'CO₂' },
        { color: C.nadh, text: 'NADH' },
        { color: C.fadh, text: 'FADH₂' },
        { color: C.atp, text: 'ATP' },
      ],
      phases: [
        { text: 'Asetil-KoA döngüye girer.', dur: 5 },
        { text: 'CO₂ salınır.', dur: 6 },
        { text: 'NADH oluşur.', dur: 7 },
        { text: 'FADH₂ oluşur.', dur: 5 },
        { text: 'Az miktarda ATP oluşur.', dur: 5 },
      ],
      animDelay: 1.2,
      kesit: true,
    },
  },
  {
    title: 'Elektron taşıma sistemi — iç zar',
    text: "Elektronlar iç zardaki proteinlerden geçerken H⁺ iyonları pompalanır; H⁺ ATP sentazdan geri akarken ATP üretilir. Oksijen son elektron alıcısıdır; ATP'nin çoğu bu aşamada üretilir.",
    view: {
      id: 'j7',
      world: 'cell',
      cam: [{ pos: [-0.6, 0.9, 12.5], target: [-0.9, -0.2, 0], dur: 2.6 }],
      show: ['ets'],
      mito: { visible: false, cut: true, focus: null },
      labels: [
        { text: 'Zarlar arası boşluk', at: [-3.7, 0.9, 0.8], space: 'world', dir: [-1, 0], len: 28, delay: 2.2 },
        { text: 'İç zar', at: [-3.78, 0, 0.4], space: 'world', dir: [-1, 0], len: 40, delay: 2.2 },
        { text: 'Matriks', at: [-3.7, -1.5, 0.8], space: 'world', dir: [-1, 0.1], len: 40, delay: 2.2 },
        { text: 'ATP sentaz', at: [3.0, -1.1, 0.3], space: 'world', dir: [0.9, 0.7], len: 40, delay: 2.2 },
      ],
      legend: [
        { color: C.nadh, text: 'NADH' },
        { color: C.e, text: 'Elektron (e⁻)' },
        { color: C.hplus, text: 'H⁺' },
        { color: C.o2, text: 'Oksijen (O₂)' },
        { color: C.atp, text: 'ATP' },
      ],
      phases: [
        { text: 'NADH elektronlarını verir; elektronlar proteinler boyunca taşınır.', dur: 6.5 },
        { text: 'Elektron akışıyla H⁺ iyonları matriksten zarlar arası boşluğa pompalanır.', dur: 6.5 },
        { text: 'H⁺ iyonları ATP sentazdan matrikse geri akar ve ATP oluşur.', dur: 6.5 },
        { text: 'Oksijen son elektron alıcısıdır; elektronları alır ve su oluşur.', dur: 6.5 },
      ],
      animDelay: 1.6,
    },
  },
  {
    title: 'Özet',
    text: '',
    extra: 'summary',
    view: {
      id: 'j8',
      world: 'cell',
      cam: [{ pos: [1.4, 1.3, 8.6], target: [-1.7, 0, 0], dur: 2.6 }],
      show: [],
      mito: { visible: true, focus: null, cut: true, extras: null, drift: false, sway: 0.3 },
      labels: [
        { text: 'İç zar', at: 'inner', dir: [-0.7, 1], len: 55, interior: true, delay: 2.6 },
        { text: 'Matriks', at: 'matrix', dir: [0.8, 1], len: 55, interior: true, delay: 2.6 },
      ],
      kesit: true,
    },
  },
];

/* ------------------------------------------------------------------ */
/*  Mode 2: Sadece Mitokondri                                         */
/* ------------------------------------------------------------------ */
export const PART_INFO: Partial<Record<PartId, { title: string; text: string }>> = {
  outer: { title: 'Dış zar', text: 'Mitokondriyi saran dış zardır; organeli sitoplazmadan ayırır.' },
  ims: { title: 'Zarlar arası boşluk', text: 'Dış zar ile iç zar arasındaki dar boşluktur.' },
  inner: {
    title: 'İç zar',
    text: 'Kıvrımlı yapıdadır; elektron taşıma sistemi ve ATP sentaz bu zarda bulunur.',
  },
  crista: {
    title: 'Krista',
    text: 'İç zarın kıvrımlarıdır; yüzey alanını artırır, böylece daha fazla ATP üretimine yardımcı olur.',
  },
  matrix: {
    title: 'Matriks',
    text: 'İç zarın çevrelediği sıvı ortamdır; pirüvatın oksidasyonu ve Krebs döngüsü burada gerçekleşir.',
  },
};

const mview = (id: string, cam: CamKey, focus: PartId | null, labels: LabelSpec[]): ViewSpec => ({
  id,
  world: 'mito',
  cam: [{ ...cam, dur: 2.2 }],
  show: [],
  mito: { ...mitoDefault, focus },
  labels,
  ground: -2.0,
  kesit: true,
});

export const MITO_STEPS: (StepText & { part?: PartId })[] = [
  {
    title: 'Mitokondri',
    text: 'Mitokondri, hücresel solunumun önemli bir bölümünün gerçekleştiği organeldir.',
    view: mview('m1', MITO_CAM, null, [
      { text: 'Dış zar', at: 'outer', dir: [-1, -0.6], len: 60 },
      { text: 'Krista', at: 'crista', dir: [0.9, -0.8], len: 60, interior: true },
      { text: 'İç zar', at: 'inner', dir: [-1, 0.5], len: 60, interior: true },
      { text: 'Matriks', at: 'matrix', dir: [0.7, 1], len: 60, interior: true },
    ]),
  },
  {
    ...{ title: PART_INFO.outer!.title, text: PART_INFO.outer!.text },
    part: 'outer',
    view: mview('m2', { pos: [-0.8, 2.4, 6.6], target: [0, 0, 0] }, 'outer', [
      { text: 'Dış zar', at: 'outer', dir: [-1, -0.6], len: 70 },
    ]),
  },
  {
    title: PART_INFO.ims!.title,
    text: PART_INFO.ims!.text,
    part: 'ims',
    view: mview('m3', { pos: [2.9, 1.9, 4.8], target: [1.0, 0.8, 0] }, 'ims', [
      { text: 'Zarlar arası boşluk', at: 'ims', dir: [0.8, -0.9], len: 70 },
    ]),
  },
  {
    title: PART_INFO.inner!.title,
    text: PART_INFO.inner!.text,
    part: 'inner',
    view: mview('m4', { pos: [1.2, 0.6, 3.6], target: [0.3, -0.1, -0.8] }, 'inner', [
      { text: 'İç zar', at: 'inner', dir: [-1, -0.1], len: 70 },
    ]),
  },
  {
    title: PART_INFO.crista!.title,
    text: PART_INFO.crista!.text,
    part: 'crista',
    view: mview('m5', { pos: [-1.0, 1.7, 5.0], target: [-0.1, 0.1, -0.2] }, 'crista', [
      { text: 'Krista', at: 'crista', dir: [0.9, -0.8], len: 70 },
    ]),
  },
  {
    title: PART_INFO.matrix!.title,
    text: PART_INFO.matrix!.text,
    part: 'matrix',
    view: mview('m6', { pos: [0.6, 0.5, 5.6], target: [0, 0, 0] }, 'matrix', [
      { text: 'Matriks', at: 'matrix', dir: [0.7, 1], len: 70 },
      { text: 'DNA', at: 'dna', dir: [-1, -0.7], len: 60 },
      { text: 'Ribozomlar', at: 'ribo', dir: [1, -0.6], len: 60 },
    ]),
  },
  {
    title: 'Özet',
    text: 'Glikoliz mitokondride değil, sitoplazmada gerçekleşir. Pirüvatın oksidasyonu ve Krebs döngüsü matrikste, elektron taşıma sistemi ise iç zarda gerçekleşir.',
    view: mview('m7', MITO_CAM, null, []),
  },
];
