import { CameraControls, Environment, Grid, Lightformer } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PART_MAP } from '../data/parts';
import { live, useStore } from '../store';
import { Airflow } from './Airflow';
import { getEngine } from './build';
import { COWL, NAC_IN, NAC_OUT, nozzleOut } from './flowpath';
import { Labels } from './Labels';
import { GHOST_OPACITY, registry, setColorMode, setGhost, setSection } from './materials';
import { pick, pickRoots } from './pick';

/** 竖屏/窄屏时视野水平方向变窄，按宽高比拉远默认机位，保证整机可见 */
function defaultCamera(aspect: number) {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1.6;
  const k = Math.max(1, Math.pow(1.6 / a, 0.85));
  const [px, py, pz] = DEFAULT_VIEW.pos;
  const [tx, ty, tz] = DEFAULT_VIEW.target;
  return [tx + (px - tx) * k, ty + (py - ty) * k, tz + (pz - tz) * k, tx, ty, tz] as const;
}

export const DEFAULT_VIEW = { pos: [-6.9, 4.3, 11.4] as const, target: [-0.4, -0.15, 0] as const };

/** 转子惯性：实际转速按一阶滞后逼近目标值；N2 响应更快 */
const N1_MAX_REV_S = 1.0;
const N2_MAX_REV_S = 2.3;

function EngineModel() {
  const engine = useMemo(() => getEngine(), []);
  const isolate = useStore((s) => s.isolate);

  useEffect(() => {
    pickRoots.add(engine.root);
    return () => {
      pickRoots.delete(engine.root);
    };
  }, [engine]);

  useEffect(() => {
    engine.partGroups.forEach((groups, id) => groups.forEach((g) => (g.visible = !isolate || isolate === id)));
  }, [engine, isolate]);

  useFrame((state, dt) => {
    const s = useStore.getState();
    const d = Math.min(dt, 0.05);
    const t1 = s.n1On ? s.n1Target : 0;
    const t2 = s.n2On ? s.n2Target : 0;
    live.n1 += (t1 - live.n1) * (1 - Math.exp(-d / 1.4));
    live.n2 += (t2 - live.n2) * (1 - Math.exp(-d / 0.8));
    if (Math.abs(live.n1 - t1) < 0.01) live.n1 = t1;
    if (Math.abs(live.n2 - t2) < 0.01) live.n2 = t2;
    engine.n1.rotation.x += (live.n1 / 100) * N1_MAX_REV_S * Math.PI * 2 * d;
    engine.n2.rotation.x += (live.n2 / 100) * N2_MAX_REV_S * Math.PI * 2 * d;

    // 燃烧强度跟随核心机转速，带轻微闪烁
    const burn = Math.min(1, Math.max(0, (live.n2 - 15) / 45));
    const time = state.clock.elapsedTime;
    const flicker = 0.85 + 0.1 * Math.sin(time * 23.0) + 0.05 * Math.sin(time * 41.0 + 1.3);
    engine.flame[0].opacity = 0.55 * burn * flicker;
    engine.flame[1].opacity = 0.6 * burn * (0.9 + 0.1 * Math.sin(time * 31.0));
  });

  return <primitive object={engine.root} />;
}

/** 选中/悬停高亮：逐帧调整对应部件材质的自发光 */
function MaterialFx() {
  const viewMode = useStore((s) => s.viewMode);
  const sectionType = useStore((s) => s.sectionType);
  const colorMode = useStore((s) => s.colorMode);

  useEffect(() => {
    setGhost(viewMode === 'xray');
    setSection(viewMode === 'section' ? sectionType : 'off');
  }, [viewMode, sectionType]);

  useEffect(() => setColorMode(colorMode), [colorMode]);

  const cyan = useMemo(() => new THREE.Color('#38d9ff'), []);
  useFrame((state) => {
    const { selected, hovered, viewMode: vm } = useStore.getState();
    const t = state.clock.elapsedTime;
    for (const e of registry) {
      const sel = e.part === selected;
      const hov = e.part === hovered;
      const k = sel ? 0.2 + 0.1 * Math.sin(t * 4) : hov ? 0.13 : 0;
      e.mat.emissive.copy(cyan).multiplyScalar(k);
      if (e.ghost && vm === 'xray') e.mat.opacity = sel ? 0.3 : hov ? 0.2 : GHOST_OPACITY;
    }
  });
  return null;
}

/** 自定义拾取：区分点击与拖拽，悬停时更新指针样式与提示 */
function Picker() {
  const { camera, gl } = useThree();
  const ndc = useRef(new THREE.Vector2());
  const client = useRef({ x: 0, y: 0 });
  const dirty = useRef(false);
  const inside = useRef(false);
  const down = useRef<{ x: number; y: number; b: number } | null>(null);

  useEffect(() => {
    const el = gl.domElement;
    const setNdc = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      ndc.current.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      client.current = { x: e.clientX, y: e.clientY };
    };
    const opts = () => {
      const s = useStore.getState();
      return { section: s.viewMode === 'section', ghost: s.viewMode === 'xray' };
    };
    const onMove = (e: PointerEvent) => {
      setNdc(e);
      inside.current = true;
      dirty.current = true;
    };
    const onLeave = () => {
      inside.current = false;
      useStore.getState().setHovered(null);
      el.style.cursor = '';
    };
    const onDown = (e: PointerEvent) => {
      down.current = { x: e.clientX, y: e.clientY, b: e.button };
    };
    const onUp = (e: PointerEvent) => {
      const d = down.current;
      down.current = null;
      if (!d || d.b !== 0 || e.shiftKey) return;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) return;
      setNdc(e);
      const id = pick(ndc.current, camera, opts());
      if (id) useStore.getState().select(id, true);
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
    };
  }, [camera, gl]);

  useFrame(() => {
    if (!dirty.current || !inside.current) return;
    dirty.current = false;
    if (down.current) return; // 拖拽中不做悬停拾取
    const s = useStore.getState();
    const id = pick(ndc.current, camera, { section: s.viewMode === 'section', ghost: s.viewMode === 'xray' });
    if (id !== s.hovered || id) s.setHovered(id, { ...client.current });
    gl.domElement.style.cursor = id ? 'pointer' : '';
  });
  return null;
}

function Controls() {
  const ref = useRef<CameraControls>(null);
  const size = useThree((s) => s.size);
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const focusNonce = useStore((s) => s.focusNonce);
  const resetNonce = useStore((s) => s.resetNonce);
  const dragging = useRef(false);
  const lastUser = useRef(0);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.setLookAt(...defaultCamera(sizeRef.current.width / sizeRef.current.height), false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ACTION = (c.constructor as any).ACTION;
    c.mouseButtons.left = ACTION.ROTATE;
    c.mouseButtons.right = ACTION.TRUCK;
    c.mouseButtons.wheel = ACTION.DOLLY;
    const onKey = (e: KeyboardEvent) => {
      c.mouseButtons.left = e.shiftKey ? ACTION.TRUCK : ACTION.ROTATE;
    };
    const start = () => {
      dragging.current = true;
    };
    const end = () => {
      dragging.current = false;
      lastUser.current = performance.now();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    c.addEventListener('controlstart', start);
    c.addEventListener('controlend', end);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      c.removeEventListener('controlstart', start);
      c.removeEventListener('controlend', end);
    };
  }, []);

  useEffect(() => {
    const c = ref.current;
    const id = useStore.getState().focusId;
    if (!c || !id || focusNonce === 0) return;
    const [cx, r] = PART_MAP[id].focus;
    const fitR = r * 1.22;
    c.fitToSphere(new THREE.Sphere(new THREE.Vector3(cx, 0, 0), fitR), true);
    // 左侧说明卡比右侧索引宽：把目标在屏幕上往右挪到两侧面板之间的空白处
    const { width, height } = sizeRef.current;
    const dxPx = width > 760 ? (372 - 280) / 2 + 40 : 0;
    const worldPerPx = (2 * fitR) / Math.min(width, height);
    c.setFocalOffset(-dxPx * worldPerPx, 0, 0, true);
  }, [focusNonce]);

  useEffect(() => {
    if (resetNonce === 0) return;
    ref.current?.setLookAt(...defaultCamera(sizeRef.current.width / sizeRef.current.height), true);
    ref.current?.setFocalOffset(0, 0, 0, true);
  }, [resetNonce]);

  useFrame((_, dt) => {
    const c = ref.current;
    if (!c || !useStore.getState().autoOrbit || dragging.current) return;
    if (performance.now() - lastUser.current < 1200) return;
    c.rotate(Math.min(dt, 0.05) * 0.22, 0, false);
  });

  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={1.2}
      maxDistance={28}
      dollyToCursor
      smoothTime={0.32}
      draggingSmoothTime={0.08}
    />
  );
}

/** 透明机匣模式下的轮廓环，帮助辨认外壳位置 */
function GhostRings() {
  const viewMode = useStore((s) => s.viewMode);
  const isolate = useStore((s) => s.isolate);
  const lines = useMemo(() => {
    const stations: [number, number][] = [
      [-3.96, 1.83],
      [-3.0, NAC_OUT(-3.0)],
      [-3.0, NAC_IN(-3.0)],
      [-1.6, NAC_OUT(-1.6)],
      [0.6, 1.645],
      [-2.66, 0.985],
      [-1.0, COWL(-1.0)],
      [0.6, COWL(0.6)],
      [2.25, 0.97],
      [3.02, nozzleOut(3.02)],
    ];
    const mat = new THREE.LineBasicMaterial({ color: '#59dcff', transparent: true, opacity: 0.35, depthWrite: false });
    return stations.map(([x, r]) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 128; i++) {
        const a = (i / 128) * Math.PI * 2;
        pts.push(new THREE.Vector3(x, r * Math.cos(a), r * Math.sin(a)));
      }
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
      l.raycast = () => undefined;
      return l;
    });
  }, []);
  return (
    <group visible={viewMode === 'xray' && !isolate}>
      {lines.map((l, i) => (
        <primitive key={i} object={l} />
      ))}
    </group>
  );
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight position={[-6, 9, 7]} intensity={1.8} />
      <directionalLight position={[7, -3, -6]} intensity={0.7} color="#8fb4ff" />
      <directionalLight position={[2, 2, 9]} intensity={0.5} color="#cfe8ff" />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#0a1220']} />
        <Lightformer form="rect" intensity={3} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[14, 3, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[-8, 1, 4]} rotation-y={Math.PI / 2.5} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={1.4} position={[8, 0, -4]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} color="#9fc4ff" />
        <Lightformer form="ring" intensity={2.2} position={[0, 2, 9]} scale={3} color="#e8f4ff" />
        <Lightformer form="rect" intensity={0.8} position={[0, -6, 0]} rotation-x={-Math.PI / 2} scale={[14, 4, 1]} color="#3a6fa8" />
      </Environment>
    </>
  );
}

export function SceneContent() {
  return (
    <>
      <Lights />
      <EngineModel />
      <Airflow />
      <GhostRings />
      <Labels />
      <MaterialFx />
      <Picker />
      <Controls />
      <Grid
        position={[0, -3.6, 0]}
        args={[40, 40]}
        cellSize={0.5}
        cellThickness={0.6}
        cellColor="#16304a"
        sectionSize={2.5}
        sectionThickness={1}
        sectionColor="#1f4f78"
        fadeDistance={26}
        fadeStrength={1.6}
        infiniteGrid
      />
    </>
  );
}
