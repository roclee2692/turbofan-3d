import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PartId } from '../data/parts';
import { bladeGeometry, discProfile, radialShell, rectProfile, revolve, sampleCurve, type BladeSpec, type Pt } from './geometry';
import {
  CASE,
  CONE_START,
  CONE_TIP,
  COWL,
  HUB,
  NACELLE_EXIT,
  NACELLE_LIP,
  NAC_IN,
  NAC_OUT,
  NOZZLE_EXIT,
  SPINNER_BASE,
  SPINNER_TIP,
  TIP,
  coneR,
  nozzleIn,
  nozzleOut,
  spinnerR,
} from './flowpath';
import { clipPlanes, getMat, type Role } from './materials';

export interface EngineBuild {
  root: THREE.Group;
  /** 低压转子：风扇、增压级、低压涡轮、低压轴 */
  n1: THREE.Group;
  /** 高压转子：高压压气机、高压涡轮、高压轴 */
  n2: THREE.Group;
  flame: THREE.MeshBasicMaterial[];
  partGroups: Map<PartId, THREE.Group[]>;
}

const noRaycast = () => undefined;

export const HPC_STAGES = 9;
export const LPT_STAGES = 5;
export const LPC_ROTORS = [-2.5, -2.27, -2.04];
export const hpcRotorX = (k: number) => -1.47 + 0.165 * k;
export const lptStatorX = (k: number) => 1.4 + 0.18 * k;

let cached: EngineBuild | null = null;
export function getEngine(): EngineBuild {
  if (!cached) cached = buildEngine();
  return cached;
}

function buildEngine(): EngineBuild {
  const root = new THREE.Group();
  root.name = 'engine';
  const n1 = new THREE.Group();
  n1.name = 'N1';
  const n2 = new THREE.Group();
  n2.name = 'N2';
  const st = new THREE.Group();
  st.name = 'static';
  root.add(n1, n2, st);

  const partGroups = new Map<PartId, THREE.Group[]>();
  const groupCache = new Map<string, THREE.Group>();
  const G = (spool: THREE.Group, part: PartId) => {
    const key = `${spool.name}:${part}`;
    let g = groupCache.get(key);
    if (!g) {
      g = new THREE.Group();
      g.userData.partId = part;
      spool.add(g);
      groupCache.set(key, g);
      const list = partGroups.get(part);
      if (list) list.push(g);
      else partGroups.set(part, [g]);
    }
    return g;
  };

  const lathe = (spool: THREE.Group, part: PartId, role: Role, profile: Pt[], seg = 128) => {
    const m = new THREE.Mesh(revolve(profile, seg), getMat(part, role));
    G(spool, part).add(m);
    return m;
  };

  const instanced = (
    spool: THREE.Group,
    part: PartId,
    role: Role,
    geo: THREE.BufferGeometry,
    count: number,
    x = 0,
    phase = 0,
  ) => {
    const im = new THREE.InstancedMesh(geo, getMat(part, role), count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3(x, 0, 0);
    const s = new THREE.Vector3(1, 1, 1);
    const ax = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i < count; i++) {
      q.setFromAxisAngle(ax, phase + (i / count) * Math.PI * 2);
      m.compose(p, q, s);
      im.setMatrixAt(i, m);
    }
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    G(spool, part).add(im);
    return im;
  };

  const row = (spool: THREE.Group, part: PartId, role: Role, spec: BladeSpec, x: number, count: number, phase = 0) =>
    instanced(spool, part, role, bladeGeometry(spec), count, x, phase);

  const torus = (spool: THREE.Group, part: PartId, role: Role, x: number, r: number, tube: number) => {
    const geo = new THREE.TorusGeometry(r, tube, 10, 128);
    geo.rotateY(Math.PI / 2);
    geo.translate(x, 0, 0);
    const m = new THREE.Mesh(geo, getMat(part, role));
    G(spool, part).add(m);
    return m;
  };

  const flange = (part: PartId, x: number, h = 0.045) => {
    const r = CASE(x) + 0.022;
    lathe(st, part, 'casing', rectProfile(x - 0.014, x + 0.014, r - 0.004, r + h), 128);
  };

  const bearing = (spool: THREE.Group, part: PartId, x: number, rIn: number, rOut: number) => {
    lathe(spool, part, 'bearing', rectProfile(x - 0.022, x + 0.022, rIn, rIn + 0.012), 64);
    lathe(spool, part, 'bearing', rectProfile(x - 0.022, x + 0.022, rOut - 0.012, rOut), 64);
    const rb = (rOut - rIn) / 2 - 0.012;
    const rm = (rIn + rOut) / 2;
    const count = Math.max(8, Math.floor((Math.PI * 2 * rm) / (rb * 2.6)));
    const ball = new THREE.SphereGeometry(rb, 12, 10);
    ball.translate(0, rm, 0);
    instanced(spool, part, 'bearing', ball, count, x);
  };

  /* ───────────── 低压转子 N1 ───────────── */

  // 1 整流锥
  lathe(n1, 'spinner', 'spinner', [
    [SPINNER_TIP, 0],
    ...sampleCurve(spinnerR, SPINNER_TIP, SPINNER_BASE, 48).slice(1),
    [SPINNER_BASE, 0.3],
    [SPINNER_BASE, 0],
  ]);

  // 2 风扇：轮毂、轮盘、宽弦后掠叶片
  lathe(n1, 'fan', 'n1Disc', radialShell(HUB, -3.2, -2.75, 0.03, 24));
  lathe(n1, 'fan', 'n1Disc', discProfile(-3.0, 0.13, 0.455, 0.34, 0.06, 0.12));
  row(
    n1,
    'fan',
    'n1Rotor',
    {
      rHub: HUB(-3.0) - 0.012,
      rTip: 1.765,
      chord: [0.4, 0.6],
      stagger: [24, 60],
      thick: [0.11, 0.028],
      camber: [0.09, 0.03],
      sweep: 0.07,
      lean: 0.06,
      span: 22,
      chordN: 14,
    },
    -3.0,
    24,
  );

  // 6 低压压气机（增压级）转子
  lathe(n1, 'lpc', 'n1Disc', radialShell(HUB, -2.75, -1.98, 0.025, 32));
  LPC_ROTORS.forEach((x, k) => {
    lathe(n1, 'lpc', 'n1Disc', discProfile(x, 0.42, HUB(x) - 0.02, 0.06, 0.02, 0.045), 96);
    row(
      n1,
      'lpc',
      'n1Rotor',
      {
        rHub: HUB(x) - 0.01,
        rTip: TIP(x) - 0.008,
        chord: [0.105, 0.115],
        stagger: [36, 52],
        thick: [0.08, 0.05],
        camber: [0.07, 0.04],
        span: 5,
        chordN: 7,
      },
      x,
      48,
      k * 0.05,
    );
  });

  // 12 低压轴
  lathe(n1, 'lpShaft', 'shaftN1', rectProfile(-3.12, 2.48, 0.085, 0.12), 64);
  lathe(n1, 'lpShaft', 'shaftN1', rectProfile(-3.08, -3.04, 0.12, 0.16), 64);
  lathe(n1, 'lpShaft', 'shaftN1', rectProfile(2.38, 2.42, 0.12, 0.155), 64);

  // 10 低压涡轮转子
  lathe(n1, 'lpt', 'n1Disc', radialShell(HUB, 1.33, 2.25, 0.02, 32));
  lathe(n1, 'lpt', 'n1Disc', [
    [2.18, 0.235],
    [2.22, 0.235],
    [2.45, 0.12],
    [2.41, 0.12],
  ]);
  for (let k = 0; k < LPT_STAGES; k++) {
    const x = lptStatorX(k) + 0.088;
    lathe(n1, 'lpt', 'n1Disc', discProfile(x, 0.22, HUB(x) - 0.015, 0.06, 0.018, 0.05), 96);
    row(
      n1,
      'lpt',
      'n1Turbine',
      {
        rHub: HUB(x) - 0.008,
        rTip: TIP(x) - 0.016,
        chord: [0.075, 0.075],
        stagger: [30, 42],
        thick: [0.15, 0.11],
        camber: [0.17, 0.15],
        span: 5,
        chordN: 7,
      },
      x,
      66 + 4 * k,
      k * 0.03,
    );
    // 叶冠
    lathe(n1, 'lpt', 'n1Turbine', rectProfile(x - 0.034, x + 0.034, TIP(x) - 0.018, TIP(x) - 0.005), 128);
  }

  /* ───────────── 高压转子 N2 ───────────── */

  // 11 高压轴
  lathe(n2, 'hpShaft', 'shaftN2', rectProfile(-1.62, 1.32, 0.17, 0.205), 64);
  lathe(n2, 'hpShaft', 'shaftN2', rectProfile(-1.6, -1.56, 0.205, 0.25), 64);

  // 7 高压压气机转子：鼓筒 + 逐级轮盘 + 叶片
  lathe(n2, 'hpc', 'n2Disc', radialShell(HUB, -1.55, -0.04, 0.02, 48));
  for (let k = 0; k < HPC_STAGES; k++) {
    const x = hpcRotorX(k);
    const t = k / (HPC_STAGES - 1);
    lathe(n2, 'hpc', 'n2Disc', discProfile(x, 0.215, HUB(x) - 0.015, 0.045, 0.014, 0.04), 96);
    row(
      n2,
      'hpc',
      'n2Rotor',
      {
        rHub: HUB(x) - 0.008,
        rTip: TIP(x) - 0.008,
        chord: [0.085 - 0.03 * t, 0.085 - 0.03 * t],
        stagger: [38, 54],
        thick: [0.07, 0.045],
        camber: [0.06, 0.04],
        span: 4,
        chordN: 6,
      },
      x,
      36 + 3 * k,
      k * 0.07,
    );
  }

  // 9 高压涡轮转子
  [1.02, 1.205].forEach((x, k) => {
    lathe(n2, 'hpt', 'n2Disc', discProfile(x, 0.215, 0.505, 0.075, 0.03, 0.08), 96);
    row(
      n2,
      'hpt',
      'n2Turbine',
      {
        rHub: 0.505,
        rTip: TIP(x) - 0.008,
        chord: [0.066, 0.066],
        stagger: [30, 36],
        thick: [0.22, 0.16],
        camber: [0.2, 0.17],
        span: 4,
        chordN: 7,
      },
      x,
      50 + 4 * k,
    );
  });
  lathe(n2, 'hpt', 'n2Disc', rectProfile(1.055, 1.17, 0.46, 0.48), 96);

  /* ───────────── 静子件 ───────────── */

  // 3 短舱：唇口、进气道/风扇机匣内筒、外蒙皮、尾缘
  {
    const lip: Pt[] = [];
    for (let i = 0; i <= 24; i++) {
      const phi = Math.PI - (i / 24) * Math.PI;
      lip.push([NACELLE_LIP - 0.06 * Math.sin(phi), 1.83 - 0.11 * Math.cos(phi)]);
    }
    const lipEnd = -3.62;
    lathe(st, 'nacelle', 'nacelle', [
      ...sampleCurve(NAC_IN, NACELLE_LIP, lipEnd, 10).reverse().slice(0, -1),
      ...lip.reverse(),
      ...sampleCurve(NAC_OUT, NACELLE_LIP, lipEnd, 10).slice(1),
      [lipEnd, NAC_OUT(lipEnd) - 0.025],
      [lipEnd, NAC_IN(lipEnd) + 0.035],
    ]);
    // 风扇机匣段加厚（包容环）
    const caseT = (x: number) => 0.035 + 0.075 * Math.exp(-(((x + 2.98) / 0.3) ** 4));
    const inner = sampleCurve(NAC_IN, lipEnd, 0.35, 80);
    const outer = sampleCurve((x) => NAC_IN(x) + caseT(x), lipEnd, 0.35, 80).reverse();
    lathe(st, 'nacelle', 'nacelle', [...inner, ...outer]);
    lathe(st, 'nacelle', 'nacelle', radialShell(NAC_OUT, lipEnd, 0.35, 0.025, 60));
    lathe(st, 'nacelle', 'nacelle', [
      ...sampleCurve(NAC_IN, 0.35, NACELLE_EXIT, 6),
      ...sampleCurve(NAC_OUT, 0.35, NACELLE_EXIT, 6).reverse(),
    ]);
    // 隔框
    lathe(st, 'nacelle', 'nacelle', rectProfile(-2.4, -2.37, NAC_IN(-2.4) + 0.03, NAC_OUT(-2.4) - 0.02), 128);
  }

  // 4 风扇出口导流叶片
  row(
    st,
    'ogv',
    'stator',
    {
      rHub: COWL(-2.28) - 0.015,
      rTip: NAC_IN(-2.28) + 0.012,
      chord: [0.17, 0.19],
      stagger: [14, 18],
      thick: [0.09, 0.08],
      camber: [0.09, 0.08],
      dir: -1,
      span: 8,
      chordN: 8,
    },
    -2.28,
    40,
  );

  // 5 外涵道内壁：分流环 + 核心机整流罩
  lathe(st, 'bypass', 'cowl', [
    [-2.665, 0.985],
    ...sampleCurve(COWL, -2.62, -2.45, 10),
    [-2.45, CASE(-2.45)],
    ...sampleCurve(CASE, -2.45, -2.62, 8).slice(1),
  ]);
  lathe(st, 'bypass', 'cowl', radialShell(COWL, -2.45, CONE_START, 0.025, 80));

  // 6 增压级静子、机匣、鹅颈过渡段与支板
  LPC_ROTORS.forEach((xr, k) => {
    const x = xr + 0.105;
    row(
      st,
      'lpc',
      'stator',
      {
        rHub: HUB(x) + 0.006,
        rTip: TIP(x) + 0.006,
        chord: [0.09, 0.095],
        stagger: [20, 26],
        thick: [0.08, 0.08],
        camber: [0.07, 0.07],
        dir: -1,
        span: 4,
        chordN: 6,
      },
      x,
      56,
      k * 0.04,
    );
  });
  lathe(st, 'lpc', 'casing', radialShell((x) => CASE(x) + 0.022, -2.45, -1.55, 0.022, 40));
  lathe(st, 'lpc', 'stator', radialShell(HUB, -1.98, -1.55, 0.02, 24));
  row(
    st,
    'lpc',
    'stator',
    {
      rHub: HUB(-1.76) - 0.02,
      rTip: CASE(-1.76) + 0.01,
      chord: [0.14, 0.14],
      stagger: [0, 0],
      thick: [0.2, 0.2],
      camber: [0, 0],
      span: 3,
      chordN: 8,
    },
    -1.76,
    8,
    Math.PI / 8,
  );
  flange('lpc', -2.45);

  // 7 高压压气机静子、机匣、可调静子作动环
  for (let k = 0; k < HPC_STAGES; k++) {
    const x = hpcRotorX(k) + 0.083;
    const t = k / (HPC_STAGES - 1);
    row(
      st,
      'hpc',
      'stator',
      {
        rHub: HUB(x) + 0.006,
        rTip: TIP(x) + 0.006,
        chord: [0.068 - 0.022 * t, 0.068 - 0.022 * t],
        stagger: [22, 28],
        thick: [0.07, 0.07],
        camber: [0.06, 0.06],
        dir: -1,
        span: 3,
        chordN: 6,
      },
      x,
      44 + 4 * k,
      k * 0.05,
    );
    if (k < 4) torus(st, 'hpc', 'stator', x, CASE(x) + 0.062, 0.009);
  }
  lathe(st, 'hpc', 'casing', radialShell((x) => CASE(x) + 0.022, -1.55, -0.1, 0.022, 48));
  flange('hpc', -1.55);

  // 8 燃烧室
  {
    lathe(st, 'combustor', 'casing', radialShell((x) => CASE(x) + 0.022, -0.1, 0.9, 0.022, 48));
    flange('combustor', -0.1, 0.06);
    // 内机匣
    lathe(st, 'combustor', 'stator', [
      [-0.04, 0.515],
      [0.08, 0.45],
      [0.86, 0.44],
      [0.91, 0.515],
      [0.91, 0.495],
      [0.86, 0.42],
      [0.08, 0.43],
      [-0.04, 0.495],
    ]);
    // 火焰筒外壁、内壁
    lathe(st, 'combustor', 'combustor', [
      [0.15, 0.665],
      [0.22, 0.705],
      [0.5, 0.708],
      [0.84, 0.69],
      [0.84, 0.678],
      [0.5, 0.696],
      [0.22, 0.693],
      [0.15, 0.653],
    ]);
    lathe(st, 'combustor', 'combustor', [
      [0.15, 0.525],
      [0.22, 0.49],
      [0.5, 0.488],
      [0.84, 0.502],
      [0.84, 0.514],
      [0.5, 0.5],
      [0.22, 0.502],
      [0.15, 0.537],
    ]);
    // 头部帽罩
    lathe(st, 'combustor', 'combustor', [
      [0.09, 0.597],
      [0.15, 0.52],
      [0.175, 0.52],
      [0.175, 0.708],
      [0.15, 0.7],
    ]);
    // 旋流器 ×20
    const sw = new THREE.TorusGeometry(0.032, 0.01, 8, 24);
    sw.rotateY(Math.PI / 2);
    sw.translate(0.18, 0.6, 0);
    instanced(st, 'combustor', 'combustor', sw, 20);
    // 燃油喷嘴 ×20 与燃油总管
    const stem = new THREE.CylinderGeometry(0.015, 0.015, 0.3, 10);
    stem.translate(0.09, 0.745, 0);
    const tip = new THREE.CylinderGeometry(0.02, 0.024, 0.07, 12);
    tip.rotateZ(-Math.PI / 2);
    tip.translate(0.13, 0.597, 0);
    const elbow = new THREE.SphereGeometry(0.02, 12, 8);
    elbow.translate(0.09, 0.597, 0);
    const pad = new THREE.CylinderGeometry(0.04, 0.04, 0.016, 16);
    pad.translate(0.09, 0.832, 0);
    const nozzle = mergeGeometries([stem, tip, elbow, pad]);
    if (nozzle) instanced(st, 'combustor', 'combustor', nozzle, 20);
    torus(st, 'combustor', 'combustor', 0.09, 0.895, 0.016);
  }
  const flameMats: THREE.MeshBasicMaterial[] = [];
  {
    const mk = (color: string, opacity: number, profile: Pt[]) => {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        clippingPlanes: clipPlanes,
        clipIntersection: true,
      });
      const m = new THREE.Mesh(revolve(profile, 96), mat);
      m.raycast = noRaycast;
      m.renderOrder = 2;
      G(st, 'combustor').add(m);
      flameMats.push(mat);
    };
    mk('#ff6a1f', 0.5, [
      [0.19, 0.6],
      [0.3, 0.52],
      [0.6, 0.508],
      [0.82, 0.55],
      [0.83, 0.6],
      [0.82, 0.65],
      [0.6, 0.682],
      [0.3, 0.68],
    ]);
    mk('#ffd27a', 0.55, [
      [0.2, 0.6],
      [0.3, 0.56],
      [0.5, 0.56],
      [0.62, 0.6],
      [0.5, 0.64],
      [0.3, 0.64],
    ]);
  }

  // 9 高压涡轮导向器与机匣
  [0.935, 1.115].forEach((x, k) => {
    row(
      st,
      'hpt',
      'hotStator',
      {
        rHub: 0.506,
        rTip: TIP(x) + 0.006,
        chord: [0.078, 0.078],
        stagger: [50, 50],
        thick: [0.24, 0.24],
        camber: [0.2, 0.2],
        dir: -1,
        span: 4,
        chordN: 7,
      },
      x,
      30 + 4 * k,
    );
  });
  lathe(st, 'hpt', 'hotStator', rectProfile(0.9, 1.15, 0.49, 0.506), 96);
  lathe(st, 'hpt', 'casing', radialShell((x) => CASE(x) + 0.022, 0.9, 1.33, 0.022, 24));
  flange('hpt', 0.9);

  // 10 低压涡轮导向叶片与机匣
  for (let k = 0; k < LPT_STAGES; k++) {
    const x = lptStatorX(k);
    row(
      st,
      'lpt',
      'hotStator',
      {
        rHub: HUB(x) + 0.004,
        rTip: TIP(x) + 0.006,
        chord: [0.085, 0.085],
        stagger: [44, 48],
        thick: [0.16, 0.16],
        camber: [0.15, 0.15],
        dir: -1,
        span: 4,
        chordN: 7,
      },
      x,
      60 + 4 * k,
      k * 0.02,
    );
  }
  lathe(st, 'lpt', 'casing', radialShell((x) => CASE(x) + 0.022, 1.33, CONE_START, 0.022, 40));
  flange('lpt', 1.33);
  flange('lpt', CONE_START - 0.014);

  // 13 排气锥与涡轮后机匣支板
  lathe(st, 'cone', 'cone', radialShell(coneR, CONE_START, CONE_TIP, 0.02, 48));
  row(
    st,
    'cone',
    'cone',
    {
      rHub: coneR(2.36) - 0.02,
      rTip: nozzleIn(2.36) + 0.01,
      chord: [0.16, 0.16],
      stagger: [0, 0],
      thick: [0.18, 0.18],
      camber: [0, 0],
      span: 3,
      chordN: 8,
    },
    2.36,
    10,
  );

  // 14 尾喷管
  lathe(st, 'nozzle', 'cowl', [
    ...sampleCurve(nozzleOut, CONE_START, NOZZLE_EXIT, 12),
    ...sampleCurve(nozzleIn, CONE_START, NOZZLE_EXIT, 12).reverse(),
  ]);

  // 轴承：随所支承的转子轴归类
  bearing(st, 'lpShaft', -2.88, 0.12, 0.175);
  bearing(st, 'hpShaft', -1.66, 0.205, 0.265);
  bearing(st, 'lpShaft', 1.27, 0.12, 0.168);
  bearing(st, 'lpShaft', 2.5, 0.12, 0.175);

  return { root, n1, n2, flame: flameMats, partGroups };
}
