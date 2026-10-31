import * as THREE from 'three';
import type { PartId } from '../data/parts';
import { isClipped } from './materials';

/** 参与拾取的根节点（发动机本体、气流箭头） */
export const pickRoots = new Set<THREE.Object3D>();

const raycaster = new THREE.Raycaster();

function partOf(o: THREE.Object3D | null): { id: PartId; chainVisible: boolean } | null {
  let visible = true;
  let id: PartId | null = null;
  while (o) {
    if (!o.visible) visible = false;
    if (!id && o.userData.partId) id = o.userData.partId as PartId;
    o = o.parent;
  }
  return id ? { id, chainVisible: visible } : null;
}

export interface PickOptions {
  section: boolean;
  ghost: boolean;
}

/**
 * 依次检查射线命中：跳过不可见对象、被剖切掉的区域，以及透明机匣模式下的半透明外壳，
 * 使用户总能点到“看得见”的那个部件。
 */
export function pick(ndc: THREE.Vector2, camera: THREE.Camera, opts: PickOptions): PartId | null {
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects([...pickRoots], true);
  for (const h of hits) {
    const info = partOf(h.object);
    if (!info || !info.chainVisible) continue;
    if (opts.section && isClipped(h.point)) continue;
    if (opts.ghost) {
      const mat = (h.object as THREE.Mesh).material as THREE.Material | undefined;
      if (mat && mat.transparent && mat.opacity < 0.5 && info.id !== 'airflow') continue;
    }
    return info.id;
  }
  return null;
}
