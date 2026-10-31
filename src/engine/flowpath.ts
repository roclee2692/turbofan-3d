import { makeCurve } from './geometry';

/**
 * 发动机子午流道（单位：米量级的示意尺寸）。发动机轴线为 X，进气在 -X 方向。
 * 所有部件、叶片排和流线都从这里取半径，保证结构彼此吻合。
 */

export const SPINNER_TIP = -3.78;
export const SPINNER_BASE = -3.2;
export const SPLITTER_X = -2.62;
export const CONE_START = 2.25;
export const CONE_TIP = 3.65;
export const NOZZLE_EXIT = 3.02;
export const NACELLE_LIP = -3.9;
export const NACELLE_EXIT = 0.6;

/** 内涵流道内壁（轮毂） */
export const HUB = makeCurve([
  [-3.2, 0.46],
  [-2.95, 0.49],
  [-2.75, 0.6],
  [-2.5, 0.655],
  [-1.97, 0.7],
  [-1.75, 0.6],
  [-1.55, 0.45],
  [-0.6, 0.49],
  [-0.05, 0.52],
  [0.1, 0.49],
  [0.85, 0.49],
  [0.93, 0.52],
  [1.3, 0.53],
  [1.4, 0.545],
  [2.25, 0.58],
]);

/** 内涵流道外壁（叶尖） */
export const TIP = makeCurve([
  [-2.62, 0.965],
  [-2.5, 0.95],
  [-1.97, 0.9],
  [-1.75, 0.82],
  [-1.55, 0.71],
  [-0.6, 0.645],
  [-0.05, 0.6],
  [0.1, 0.69],
  [0.85, 0.69],
  [0.93, 0.665],
  [1.3, 0.69],
  [1.38, 0.72],
  [2.25, 0.86],
]);

/** 核心机匣内表面（燃烧室段外扩为燃烧室机匣） */
export const CASE = makeCurve([
  [-2.62, 0.975],
  [-2.5, 0.962],
  [-1.97, 0.912],
  [-1.75, 0.832],
  [-1.55, 0.722],
  [-0.6, 0.657],
  [-0.12, 0.615],
  [0.04, 0.8],
  [0.86, 0.8],
  [0.97, 0.677],
  [1.3, 0.702],
  [1.38, 0.732],
  [2.25, 0.872],
]);

/** 核心机整流罩外表面 = 外涵道内壁 */
export const COWL = makeCurve([
  [-2.62, 0.995],
  [-2.45, 1.09],
  [-2.15, 1.14],
  [-1.0, 1.125],
  [0.6, 1.03],
  [2.25, 0.97],
]);

/** 短舱内壁（进气道 + 风扇机匣 + 外涵道外壁） */
export const NAC_IN = makeCurve([
  [-3.9, 1.72],
  [-3.7, 1.705],
  [-3.4, 1.76],
  [-3.25, 1.785],
  [-2.2, 1.785],
  [-1.0, 1.73],
  [0.6, 1.62],
]);

/** 短舱外壁 */
export const NAC_OUT = makeCurve([
  [-3.9, 1.94],
  [-3.6, 2.03],
  [-2.9, 2.07],
  [-1.6, 2.0],
  [-0.4, 1.86],
  [0.6, 1.67],
]);

export function spinnerR(x: number) {
  if (x <= SPINNER_TIP) return 0;
  if (x >= SPINNER_BASE) return 0.46;
  const t = (SPINNER_BASE - x) / (SPINNER_BASE - SPINNER_TIP);
  return 0.46 * Math.pow(Math.max(0, 1 - Math.pow(t, 1.6)), 0.75);
}

export function coneR(x: number) {
  if (x <= CONE_START) return 0.58;
  if (x >= CONE_TIP) return 0;
  const t = (x - CONE_START) / (CONE_TIP - CONE_START);
  return 0.58 * Math.pow(Math.max(0, 1 - Math.pow(t, 1.7)), 0.8);
}

export function nozzleIn(x: number) {
  const t = Math.min(1, Math.max(0, (x - CONE_START) / (NOZZLE_EXIT - CONE_START)));
  return 0.872 + (0.735 - 0.872) * t;
}

export function nozzleOut(x: number) {
  const t = Math.min(1, Math.max(0, (x - CONE_START) / (NOZZLE_EXIT - CONE_START)));
  return 0.97 + (0.765 - 0.97) * t;
}

/** 内涵流管内边界（含进气锥、尾锥） */
export function coreInner(x: number) {
  if (x < SPINNER_BASE) return spinnerR(x);
  if (x <= CONE_START) return HUB(x);
  return coneR(x);
}

/** 内涵流管外边界（含喷口后的射流收缩） */
export function coreOuter(x: number) {
  if (x < SPLITTER_X) return 0.965;
  if (x <= CONE_START) return TIP(x);
  if (x <= NOZZLE_EXIT) return nozzleIn(x);
  return 0.735 - (x - NOZZLE_EXIT) * 0.06;
}

/** 外涵流管内边界 */
export function bypassInner(x: number) {
  if (x < SPLITTER_X) return 1.0;
  if (x <= CONE_START) return COWL(x);
  if (x <= NOZZLE_EXIT) return nozzleOut(x);
  return 0.765;
}

/** 外涵流管外边界 */
export function bypassOuter(x: number) {
  if (x < NACELLE_LIP) return 1.7;
  if (x <= NACELLE_EXIT) return NAC_IN(x) - 0.01;
  return 1.61 - (x - NACELLE_EXIT) * 0.08;
}
