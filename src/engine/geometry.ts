import * as THREE from 'three';

/** 子午面上的点：[轴向 x, 半径 r] */
export type Pt = [number, number];

/** 单调三次 Hermite 插值（Fritsch–Carlson），用于平滑流道曲线且不产生过冲 */
export function makeCurve(pts: Pt[]): (x: number) => number {
  const n = pts.length;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m: number[] = [d[0]];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h * m[i + 1]
    );
  };
}

export function sampleCurve(f: (x: number) => number, x0: number, x1: number, n: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    out.push([x, f(x)]);
  }
  return out;
}

/** 沿曲线 f 的薄壁壳：外表面 f(x)，内表面 f(x) - t(x) */
export function radialShell(
  f: (x: number) => number,
  x0: number,
  x1: number,
  t: number | ((x: number) => number),
  n = 40,
): Pt[] {
  const th = typeof t === 'number' ? () => t : t;
  const outer = sampleCurve(f, x0, x1, n);
  const inner = sampleCurve((x) => Math.max(0, f(x) - th(x)), x0, x1, n).reverse();
  return [...outer, ...inner];
}

/** 轮盘截面：轮缘 + 辐板 + 轮毂（关于 x 对称），剖切时能看到真实的盘形 */
export function discProfile(x: number, rBore: number, rRim: number, wRim: number, wWeb: number, wBore: number): Pt[] {
  const h = (w: number) => w / 2;
  return [
    [x - h(wBore), rBore],
    [x + h(wBore), rBore],
    [x + h(wBore), rBore + 0.035],
    [x + h(wWeb), rBore + 0.065],
    [x + h(wWeb), rRim - 0.045],
    [x + h(wRim), rRim - 0.02],
    [x + h(wRim), rRim],
    [x - h(wRim), rRim],
    [x - h(wRim), rRim - 0.02],
    [x - h(wWeb), rRim - 0.045],
    [x - h(wWeb), rBore + 0.065],
    [x - h(wBore), rBore + 0.035],
  ];
}

export function rectProfile(x0: number, x1: number, r0: number, r1: number): Pt[] {
  return [
    [x0, r0],
    [x1, r0],
    [x1, r1],
    [x0, r1],
  ];
}

/**
 * 把闭合子午截面绕 X 轴回转成实体。
 * 每段单独生成法线，夹角小于 smoothDeg 的相邻段平滑过渡，否则保留硬边；
 * 法线与三角形绕序都朝外，剖切时背面可以着色成“切面”。
 */
export function revolve(profile: Pt[], segments = 96, smoothDeg = 38): THREE.BufferGeometry {
  const n = profile.length;
  const smooth = Math.cos((smoothDeg * Math.PI) / 180);
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [x0, r0] = profile[i];
    const [x1, r1] = profile[(i + 1) % n];
    area += x0 * r1 - x1 * r0;
  }
  const outwardSign = area >= 0 ? 1 : -1;
  const segN: Pt[] = [];
  const segLen: number[] = [];
  for (let i = 0; i < n; i++) {
    const [x0, r0] = profile[i];
    const [x1, r1] = profile[(i + 1) % n];
    const len = Math.hypot(x1 - x0, r1 - r0);
    segLen.push(len);
    const dx = (x1 - x0) / (len || 1);
    const dr = (r1 - r0) / (len || 1);
    segN.push(outwardSign > 0 ? [dr, -dx] : [-dr, dx]);
  }
  const blend = (a: Pt, b: Pt): Pt => {
    if (a[0] * b[0] + a[1] * b[1] < smooth) return a;
    const x = a[0] + b[0];
    const r = a[1] + b[1];
    const l = Math.hypot(x, r) || 1;
    return [x / l, r / l];
  };
  const prevValid = (i: number) => {
    for (let k = 1; k < n; k++) {
      const j = (i - k + n) % n;
      if (segLen[j] > 1e-7) return j;
    }
    return i;
  };
  const nextValid = (i: number) => {
    for (let k = 1; k < n; k++) {
      const j = (i + k) % n;
      if (segLen[j] > 1e-7) return j;
    }
    return i;
  };

  const cos: number[] = [];
  const sin: number[] = [];
  for (let j = 0; j <= segments; j++) {
    const t = (j / segments) * Math.PI * 2;
    cos.push(Math.cos(t));
    sin.push(Math.sin(t));
  }
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();
  const vd = new THREE.Vector3();

  for (let i = 0; i < n; i++) {
    const a = profile[i];
    const b = profile[(i + 1) % n];
    if (segLen[i] < 1e-7) continue;
    if (a[1] < 1e-7 && b[1] < 1e-7) continue;
    const ns = segN[i];
    const nA = blend(ns, segN[prevValid(i)]);
    const nB = blend(ns, segN[nextValid(i)]);
    const base = pos.length / 3;
    for (const [p, nn] of [
      [a, nA],
      [b, nB],
    ] as [Pt, Pt][]) {
      for (let j = 0; j <= segments; j++) {
        pos.push(p[0], p[1] * cos[j], p[1] * sin[j]);
        nor.push(nn[0], nn[1] * cos[j], nn[1] * sin[j]);
      }
    }
    // 用四边形的 Newell 法线检查绕序（一端退化到轴上时也可靠）
    va.set(a[0], a[1], 0);
    vb.set(b[0], b[1], 0);
    vc.set(b[0], b[1] * cos[1], b[1] * sin[1]);
    vd.set(a[0], a[1] * cos[1], a[1] * sin[1]);
    const geomN = new THREE.Vector3().subVectors(vc, va).cross(new THREE.Vector3().subVectors(vd, vb));
    const half = Math.PI / segments;
    const flip = geomN.x * ns[0] + geomN.y * ns[1] * Math.cos(half) + geomN.z * ns[1] * Math.sin(half) < 0;
    const row = segments + 1;
    for (let j = 0; j < segments; j++) {
      const a0 = base + j;
      const a1 = a0 + 1;
      const b0 = base + row + j;
      const b1 = b0 + 1;
      if (!flip) idx.push(a0, b0, b1, a0, b1, a1);
      else idx.push(a0, b1, b0, a0, a1, b1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

export interface BladeSpec {
  rHub: number;
  rTip: number;
  /** 弦长 [叶根, 叶尖] */
  chord: [number, number];
  /** 安装角（弦线与发动机轴线夹角，度）[叶根, 叶尖] */
  stagger: [number, number];
  /** 相对厚度 [叶根, 叶尖] */
  thick: [number, number];
  /** 相对弯度 [叶根, 叶尖] */
  camber: [number, number];
  /** 1：转子方向；-1：镜像（静子） */
  dir?: 1 | -1;
  /** 叶尖轴向后掠量 */
  sweep?: number;
  /** 叶尖周向倾斜量 */
  lean?: number;
  span?: number;
  chordN?: number;
}

/**
 * 参数化叶片：沿展向放样 NACA 型厚度分布 + 抛物线弯度的叶型，逐截面扭转。
 * 叶片沿 +Y 径向伸展，轴向为 X，周向为 Z。
 */
export function bladeGeometry(s: BladeSpec): THREE.BufferGeometry {
  const S = s.span ?? 4;
  const M = s.chordN ?? 6;
  const dir = s.dir ?? 1;
  const sweep = s.sweep ?? 0;
  const lean = s.lean ?? 0;
  const lerp = (v: [number, number], t: number) => v[0] + (v[1] - v[0]) * t;
  const K = 2 * M;
  const rings: number[][] = [];

  for (let j = 0; j <= S; j++) {
    const t = j / S;
    const r = s.rHub + (s.rTip - s.rHub) * t;
    const c = lerp(s.chord, t);
    const beta = (lerp(s.stagger, t) * Math.PI) / 180;
    const th = lerp(s.thick, t) * c;
    const m = lerp(s.camber, t) * c;
    const cdx = Math.cos(beta);
    const cdz = -dir * Math.sin(beta);
    const ndx = dir * Math.sin(beta);
    const ndz = Math.cos(beta);
    const yt = (u: number) =>
      5 * th * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
    const yc = (u: number) => -m * 4 * u * (1 - u);
    const ring: number[] = [];
    const push = (u: number, v: number) => {
      const a = (u - 0.5) * c;
      ring.push(a * cdx + v * ndx + sweep * t * t, r, a * cdz + v * ndz + lean * t);
    };
    for (let i = 0; i <= M; i++) {
      const u = (1 - Math.cos((Math.PI * i) / M)) / 2;
      push(u, yc(u) + yt(u));
    }
    for (let i = M - 1; i >= 1; i--) {
      const u = (1 - Math.cos((Math.PI * i) / M)) / 2;
      push(u, yc(u) - yt(u));
    }
    rings.push(ring);
  }

  const pos: number[] = [];
  const idx: number[] = [];
  for (const ring of rings) pos.push(...ring);
  for (let j = 0; j < S; j++) {
    for (let k = 0; k < K; k++) {
      const a = j * K + k;
      const b = j * K + ((k + 1) % K);
      const c = (j + 1) * K + ((k + 1) % K);
      const d = (j + 1) * K + k;
      idx.push(a, b, c, a, c, d);
    }
  }
  // 叶根、叶尖端面使用独立顶点，保证边缘硬朗
  const cap = (ring: number[], reverse: boolean) => {
    const start = pos.length / 3;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let k = 0; k < K; k++) {
      cx += ring[k * 3];
      cy += ring[k * 3 + 1];
      cz += ring[k * 3 + 2];
    }
    pos.push(...ring, cx / K, cy / K, cz / K);
    const center = start + K;
    for (let k = 0; k < K; k++) {
      const a = start + k;
      const b = start + ((k + 1) % K);
      if (reverse) idx.push(center, b, a);
      else idx.push(center, a, b);
    }
  };
  cap(rings[0], true);
  cap(rings[S], false);

  // 用有符号体积统一为外法线绕序
  let vol = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3;
    const b = idx[i + 1] * 3;
    const c = idx[i + 2] * 3;
    const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
    const bx = pos[b], by = pos[b + 1], bz = pos[b + 2];
    const cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];
    vol += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  if (vol < 0) {
    for (let i = 0; i < idx.length; i += 3) {
      const tmp = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = tmp;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
