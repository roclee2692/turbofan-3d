import { Html } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import { PARTS, SYSTEMS } from '../data/parts';
import { useStore } from '../store';

const noRaycast = () => undefined;

/** 跟随模型的三维标注：引线 + 落点 + 可点击标签 */
export function Labels() {
  const labelMode = useStore((s) => s.labelMode);
  const isolate = useStore((s) => s.isolate);
  const flowOn = useStore((s) => s.flowOn);
  const selected = useStore((s) => s.selected);
  const hovered = useStore((s) => s.hovered);
  const select = useStore((s) => s.select);
  const setHovered = useStore((s) => s.setHovered);

  const visible = useMemo(
    () =>
      PARTS.filter(
        (p) =>
          labelMode !== 'off' &&
          (labelMode === 'all' || p.main || p.id === selected) &&
          (!isolate || isolate === p.id) &&
          (p.id !== 'airflow' || flowOn),
      ),
    [labelMode, isolate, flowOn, selected],
  );

  const lineGeo = useMemo(() => {
    const pts: number[] = [];
    for (const p of visible) pts.push(...p.anchor, ...p.label);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [visible]);

  const dotGeo = useMemo(() => new THREE.SphereGeometry(0.03, 12, 10), []);

  return (
    <group>
      <lineSegments geometry={lineGeo} raycast={noRaycast} renderOrder={30}>
        <lineBasicMaterial color="#6fe6ff" transparent opacity={0.55} depthTest={false} depthWrite={false} />
      </lineSegments>
      {visible.map((p) => {
        const idx = PARTS.indexOf(p) + 1;
        const active = selected === p.id;
        const hot = hovered === p.id;
        return (
          <group key={p.id}>
            <mesh position={p.anchor} geometry={dotGeo} raycast={noRaycast} renderOrder={31}>
              <meshBasicMaterial
                color={active ? '#ffffff' : '#6fe6ff'}
                depthTest={false}
                depthWrite={false}
                transparent
                toneMapped={false}
              />
            </mesh>
            <Html position={p.label} center zIndexRange={[9, 0]} className="tag-wrap">
              <button
                className={`tag${active ? ' is-active' : ''}${hot ? ' is-hot' : ''}`}
                onClick={() => select(p.id, true)}
                onPointerEnter={() => setHovered(p.id, null)}
                onPointerLeave={() => setHovered(null)}
                title={`${p.name} · ${p.en}`}
              >
                <span className="tag-num" style={{ borderColor: SYSTEMS[p.system].color }}>
                  {idx}
                </span>
                {p.name}
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
}
