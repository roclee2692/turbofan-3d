import * as THREE from 'three';
import type { PartId } from '../data/parts';

export type Role =
  | 'n1Rotor'
  | 'n1Disc'
  | 'n2Rotor'
  | 'n2Disc'
  | 'n1Turbine'
  | 'n2Turbine'
  | 'stator'
  | 'hotStator'
  | 'casing'
  | 'cowl'
  | 'nacelle'
  | 'combustor'
  | 'cone'
  | 'shaftN1'
  | 'shaftN2'
  | 'spinner'
  | 'bearing';

export type ColorMode = 'system' | 'real';
export type SectionMode = 'off' | 'quarter' | 'half';

interface RoleDef {
  /** 分系统着色 */
  sys: string;
  /** 真实材质 */
  real: string;
  m: number;
  r: number;
  rm?: number;
  rr?: number;
  /** 透明机匣模式下变为半透明 */
  ghost?: boolean;
}

const ROLES: Record<Role, RoleDef> = {
  n1Rotor: { sys: '#d6a24a', real: '#b9bfc7', m: 0.88, r: 0.3, rm: 0.92, rr: 0.26 },
  n1Disc: { sys: '#b4853a', real: '#9ea5ae', m: 0.85, r: 0.36 },
  n2Rotor: { sys: '#4f90e6', real: '#acb2bb', m: 0.88, r: 0.3, rm: 0.92, rr: 0.26 },
  n2Disc: { sys: '#3c73c0', real: '#939aa3', m: 0.85, r: 0.36 },
  n1Turbine: { sys: '#d8a34c', real: '#8f8276', m: 0.85, r: 0.34 },
  n2Turbine: { sys: '#5595ea', real: '#7f6e62', m: 0.85, r: 0.36 },
  stator: { sys: '#8b9cb1', real: '#a0a8b2', m: 0.82, r: 0.36 },
  hotStator: { sys: '#9aa5b4', real: '#86796e', m: 0.8, r: 0.4 },
  casing: { sys: '#4d5e74', real: '#9aa2ac', m: 0.75, r: 0.38, ghost: true },
  cowl: { sys: '#53647a', real: '#c3c8ce', m: 0.6, r: 0.38, rm: 0.7, rr: 0.32, ghost: true },
  nacelle: { sys: '#3f5068', real: '#d7dbe0', m: 0.45, r: 0.4, rm: 0.12, rr: 0.42, ghost: true },
  combustor: { sys: '#e07a3a', real: '#a8795a', m: 0.72, r: 0.38 },
  cone: { sys: '#76869a', real: '#7a7570', m: 0.8, r: 0.36 },
  shaftN1: { sys: '#e3b45a', real: '#c3c8cf', m: 0.9, r: 0.24 },
  shaftN2: { sys: '#5e9df0', real: '#b2b8c0', m: 0.9, r: 0.24 },
  spinner: { sys: '#d6a24a', real: '#2c3138', m: 0.75, r: 0.3, rm: 0.35, rr: 0.32 },
  bearing: { sys: '#d4dce6', real: '#d4dce6', m: 0.95, r: 0.18 },
};

/** 剖切平面：两平面同时为负的区域被切除（clipIntersection） */
export const clipPlanes = [
  new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6),
  new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6),
];
/** 剖切开启时，背面（即被切开露出的内部）着色为切面色 */
export const cutUniform = { value: 0 };

export interface MatEntry {
  mat: THREE.MeshStandardMaterial;
  role: Role;
  part: PartId;
  ghost: boolean;
}

export const registry: MatEntry[] = [];
const cache = new Map<string, THREE.MeshStandardMaterial>();

function patch(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uCut = cutUniform;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uCut;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nif (uCut > 0.5 && !gl_FrontFacing) diffuseColor.rgb = vec3(0.80, 0.32, 0.25);',
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nif (uCut > 0.5 && !gl_FrontFacing) roughnessFactor = 0.62;',
      )
      .replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\nif (uCut > 0.5 && !gl_FrontFacing) metalnessFactor = 0.08;',
      );
  };
  m.customProgramCacheKey = () => 'turbofan-cut-v1';
}

export function getMat(part: PartId, role: Role): THREE.MeshStandardMaterial {
  const key = `${part}:${role}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const def = ROLES[role];
  const mat = new THREE.MeshStandardMaterial({
    color: def.sys,
    metalness: def.m,
    roughness: def.r,
    side: THREE.DoubleSide,
    clippingPlanes: clipPlanes,
    clipIntersection: true,
    envMapIntensity: 1.1,
  });
  patch(mat);
  cache.set(key, mat);
  registry.push({ mat, role, part, ghost: !!def.ghost });
  return mat;
}

export function setColorMode(mode: ColorMode) {
  for (const e of registry) {
    const d = ROLES[e.role];
    e.mat.color.set(mode === 'system' ? d.sys : d.real);
    e.mat.metalness = mode === 'system' ? d.m : (d.rm ?? d.m);
    e.mat.roughness = mode === 'system' ? d.r : (d.rr ?? d.r);
  }
}

export const GHOST_OPACITY = 0.1;

export function setGhost(on: boolean) {
  for (const e of registry) {
    if (!e.ghost) continue;
    e.mat.transparent = on;
    e.mat.opacity = on ? GHOST_OPACITY : 1;
    e.mat.depthWrite = !on;
    e.mat.needsUpdate = true;
  }
}

export function setSection(mode: SectionMode) {
  const [py, pz] = clipPlanes;
  if (mode === 'off') {
    py.constant = 1e6;
    pz.constant = 1e6;
  } else if (mode === 'quarter') {
    py.constant = 0;
    pz.constant = 0;
  } else {
    py.constant = -1e6;
    pz.constant = 0;
  }
  cutUniform.value = mode === 'off' ? 0 : 1;
}

/** 点是否位于当前剖切掉的区域（用于拾取时跳过被切除的部分） */
export function isClipped(p: THREE.Vector3) {
  return clipPlanes.every((pl) => pl.distanceToPoint(p) < 0);
}
