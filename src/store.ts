import { create } from 'zustand';
import { PART_MAP, PART_ORDER, type PartId } from './data/parts';
import type { ColorMode } from './engine/materials';

export type ViewMode = 'solid' | 'xray' | 'section';
export type SectionType = 'quarter' | 'half';
export type LabelMode = 'main' | 'all' | 'off';

interface Toast {
  id: number;
  text: string;
}

interface State {
  selected: PartId | null;
  hovered: PartId | null;
  hoverPos: { x: number; y: number } | null;
  isolate: PartId | null;
  labelMode: LabelMode;
  viewMode: ViewMode;
  sectionType: SectionType;
  colorMode: ColorMode;
  n1On: boolean;
  n2On: boolean;
  /** 目标转速，百分比 */
  n1Target: number;
  n2Target: number;
  flowOn: boolean;
  autoOrbit: boolean;
  focusId: PartId | null;
  focusNonce: number;
  resetNonce: number;
  toast: Toast | null;

  select: (id: PartId | null, focus?: boolean) => void;
  step: (delta: 1 | -1) => void;
  focus: (id: PartId) => void;
  setHovered: (id: PartId | null, pos?: { x: number; y: number } | null) => void;
  toggleIsolate: () => void;
  cycleLabels: () => void;
  setViewMode: (m: ViewMode) => void;
  setSectionType: (t: SectionType) => void;
  toggleColorMode: () => void;
  toggleRotation: () => void;
  setN1On: (v: boolean) => void;
  setN2On: (v: boolean) => void;
  setN1Target: (v: number) => void;
  setN2Target: (v: number) => void;
  toggleFlow: () => void;
  toggleOrbit: () => void;
  resetView: () => void;
  showToast: (text: string) => void;
  clear: () => void;
}

/** 实际转速（百分比），每帧按转子惯性逼近目标值；不放进 React 状态以免逐帧重渲染 */
export const live = { n1: 0, n2: 0 };

let toastSeq = 0;

export const useStore = create<State>((set, get) => ({
  selected: null,
  hovered: null,
  hoverPos: null,
  isolate: null,
  labelMode: 'main',
  viewMode: 'section',
  sectionType: 'quarter',
  colorMode: 'system',
  n1On: true,
  n2On: true,
  n1Target: 62,
  n2Target: 78,
  flowOn: true,
  autoOrbit: false,
  focusId: null,
  focusNonce: 0,
  resetNonce: 0,
  toast: null,

  select: (id, focus = false) => {
    const s = get();
    const patch: Partial<State> = { selected: id };
    if (id && s.isolate && s.isolate !== id) patch.isolate = id;
    if (id && focus) {
      patch.focusId = id;
      patch.focusNonce = s.focusNonce + 1;
    }
    if (id && PART_MAP[id].internal && s.viewMode === 'solid') {
      patch.viewMode = 'xray';
      set(patch);
      get().showToast('该部件位于机匣内部，已切换为透明机匣');
      return;
    }
    if (id === 'airflow' && !s.flowOn) patch.flowOn = true;
    set(patch);
  },
  step: (delta) => {
    const s = get();
    const i = s.selected ? PART_ORDER.indexOf(s.selected) : delta > 0 ? -1 : 0;
    const next = PART_ORDER[(i + delta + PART_ORDER.length) % PART_ORDER.length];
    s.select(next, true);
  },
  focus: (id) => set((s) => ({ focusId: id, focusNonce: s.focusNonce + 1 })),
  setHovered: (id, pos = null) => set({ hovered: id, hoverPos: id ? pos : null }),
  toggleIsolate: () => {
    const s = get();
    if (s.isolate) set({ isolate: null });
    else if (s.selected) {
      set({ isolate: s.selected, focusId: s.selected, focusNonce: s.focusNonce + 1 });
      if (s.selected === 'airflow' && !s.flowOn) set({ flowOn: true });
    }
  },
  cycleLabels: () =>
    set((s) => ({ labelMode: s.labelMode === 'main' ? 'all' : s.labelMode === 'all' ? 'off' : 'main' })),
  setViewMode: (m) => set({ viewMode: m }),
  setSectionType: (t) => set({ sectionType: t, viewMode: 'section' }),
  toggleColorMode: () => set((s) => ({ colorMode: s.colorMode === 'system' ? 'real' : 'system' })),
  toggleRotation: () =>
    set((s) => {
      const on = !(s.n1On || s.n2On);
      return { n1On: on, n2On: on };
    }),
  setN1On: (v) => set({ n1On: v }),
  setN2On: (v) => set({ n2On: v }),
  setN1Target: (v) => set({ n1Target: v }),
  setN2Target: (v) => set({ n2Target: v }),
  toggleFlow: () => set((s) => ({ flowOn: !s.flowOn })),
  toggleOrbit: () => set((s) => ({ autoOrbit: !s.autoOrbit })),
  resetView: () => set((s) => ({ resetNonce: s.resetNonce + 1 })),
  showToast: (text) => {
    const id = ++toastSeq;
    set({ toast: { id, text } });
    window.setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 2600);
  },
  clear: () => set({ selected: null, isolate: null }),
}));
