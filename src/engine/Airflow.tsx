import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { live, useStore } from '../store';
import { bypassInner, bypassOuter, coreInner, coreOuter } from './flowpath';
import { pickRoots } from './pick';

const noRaycast = () => undefined;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

interface LineDef {
  kind: 0 | 1;
  f: number;
  theta: number;
  phase: number;
}

/** 生成一条流线：沿流管按相对位置 f 取半径，叠加少量旋流 */
function streamline(def: LineDef) {
  const pts: THREE.Vector3[] = [];
  const x0 = -5.7;
  const x1 = def.kind === 0 ? 4.9 : 3.9;
  const N = 140;
  for (let i = 0; i <= N; i++) {
    const x = x0 + ((x1 - x0) * i) / N;
    let r: number;
    let swirl: number;
    if (def.kind === 0) {
      const lo = coreInner(x) + 0.03;
      const hi = coreOuter(x) - 0.02;
      r = lo + (0.1 + 0.8 * def.f) * Math.max(0, hi - lo);
      swirl = 0.12 * smooth(-3.1, -2.9, x) + 0.35 * smooth(-2.6, -0.1, x) - 0.25 * smooth(0.9, 2.3, x);
    } else {
      const lo = bypassInner(x) + 0.02;
      const hi = bypassOuter(x) - 0.02;
      r = lo + (0.08 + 0.84 * def.f) * Math.max(0, hi - lo);
      swirl = 0.16 * smooth(-3.1, -2.9, x) - 0.12 * smooth(-2.4, -2.15, x);
    }
    const th = def.theta + swirl;
    pts.push(new THREE.Vector3(x, r * Math.cos(th), r * Math.sin(th)));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 300, def.kind === 0 ? 0.009 : 0.011, 5, false);
  const count = geo.attributes.position.count;
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(new Float32Array(count).fill(def.phase), 1));
  geo.setAttribute('aKind', new THREE.Float32BufferAttribute(new Float32Array(count).fill(def.kind), 1));
  return geo;
}

const vert = /* glsl */ `
attribute float aPhase;
attribute float aKind;
varying vec2 vUv;
varying float vX;
varying float vPhase;
varying float vKind;
void main() {
  vUv = uv;
  vX = position.x;
  vPhase = aPhase;
  vKind = aKind;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const frag = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform float uBoost;
varying vec2 vUv;
varying float vX;
varying float vPhase;
varying float vKind;
void main() {
  float density = vKind < 0.5 ? 7.0 : 6.0;
  float s = fract(vUv.x * density - uTime + vPhase);
  float pulse = pow(s, 4.0) * smoothstep(1.0, 0.93, s);
  vec3 cold = vec3(0.25, 0.88, 1.0);
  vec3 col;
  if (vKind < 0.5) {
    vec3 compressed = vec3(0.75, 0.95, 1.0);
    vec3 fire = vec3(1.0, 0.42, 0.10);
    vec3 exhaust = vec3(1.0, 0.68, 0.32);
    col = mix(cold, compressed, smoothstep(-2.8, -0.1, vX));
    col = mix(col, fire, smoothstep(0.05, 0.45, vX));
    col = mix(col, exhaust, smoothstep(1.0, 3.2, vX));
  } else {
    col = vec3(0.30, 0.78, 1.0);
  }
  float fade = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
  float a = (0.07 + 0.85 * pulse) * fade * uOpacity * uBoost;
  gl_FragColor = vec4(col * (0.6 + 1.2 * pulse), a);
}`;

function arrowGeometry(len: number, radius: number) {
  const shaft = new THREE.CylinderGeometry(radius * 0.38, radius * 0.38, len * 0.68, 12);
  shaft.rotateZ(-Math.PI / 2);
  shaft.translate(len * 0.34, 0, 0);
  const head = new THREE.ConeGeometry(radius, len * 0.32, 20);
  head.rotateZ(-Math.PI / 2);
  head.translate(len * 0.84, 0, 0);
  return mergeGeometries([shaft, head])!;
}

export function Airflow() {
  const flowOn = useStore((s) => s.flowOn);
  const isolate = useStore((s) => s.isolate);
  const selected = useStore((s) => s.selected);
  const hovered = useStore((s) => s.hovered);
  const arrowsRef = useRef<THREE.Group | null>(null);
  const t = useRef(0);

  const { geometry, material } = useMemo(() => {
    const defs: LineDef[] = [];
    const coreN = 10;
    for (let i = 0; i < coreN; i++) {
      for (const f of [0.25, 0.75]) {
        defs.push({ kind: 0, f, theta: (i / coreN) * Math.PI * 2 + f * 0.3, phase: Math.random() });
      }
    }
    const bypassN = 10;
    for (let i = 0; i < bypassN; i++) {
      for (const f of [0.28, 0.78]) {
        defs.push({ kind: 1, f, theta: (i / bypassN) * Math.PI * 2 + f * 0.25, phase: Math.random() });
      }
    }
    const geometry = mergeGeometries(defs.map(streamline))!;
    const material = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uBoost: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { geometry, material };
  }, []);

  const arrows = useMemo(() => {
    const cold = new THREE.MeshBasicMaterial({ color: '#3fe0ff', toneMapped: false, transparent: true, opacity: 0.95 });
    const hot = new THREE.MeshBasicMaterial({ color: '#ff8a3d', toneMapped: false, transparent: true, opacity: 0.95 });
    const big = arrowGeometry(0.9, 0.09);
    const small = arrowGeometry(0.6, 0.065);
    return [
      { geo: big, mat: cold, pos: [-5.45, 0, 0] as const, base: -5.45 },
      { geo: small, mat: cold, pos: [-5.3, -1.3, 0] as const, base: -5.3 },
      { geo: small, mat: cold, pos: [-5.3, 1.3, 0] as const, base: -5.3 },
      { geo: small, mat: cold, pos: [1.0, -1.38, 0] as const, base: 1.0 },
      { geo: small, mat: cold, pos: [1.0, 1.38, 0] as const, base: 1.0 },
      { geo: big, mat: hot, pos: [3.95, 0, 0] as const, base: 3.95 },
    ];
  }, []);

  useFrame((state, dt) => {
    const speed = live.n1 / 100;
    t.current += dt * (0.15 + 0.85 * speed) * speed * 1.4;
    material.uniforms.uTime.value = t.current;
    const target = selected === 'airflow' || hovered === 'airflow' ? 1.6 : 1;
    material.uniforms.uBoost.value += (target - material.uniforms.uBoost.value) * 0.15;
    const g = arrowsRef.current;
    if (g) {
      g.children.forEach((c, i) => {
        c.position.x = arrows[i].base + Math.sin(state.clock.elapsedTime * 2.2 + i) * 0.08 * (0.3 + speed);
      });
    }
  });

  const visible = flowOn && (!isolate || isolate === 'airflow');
  return (
    <group visible={visible}>
      <mesh geometry={geometry} material={material} raycast={noRaycast} renderOrder={5} frustumCulled={false} />
      <group
        ref={(g) => {
          arrowsRef.current = g;
          if (g) pickRoots.add(g);
        }}
        userData={{ partId: 'airflow' }}
      >
        {arrows.map((a, i) => (
          <mesh key={i} geometry={a.geo} material={a.mat} position={a.pos as unknown as [number, number, number]} />
        ))}
      </group>
    </group>
  );
}
