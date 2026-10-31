import { Canvas } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { DEFAULT_VIEW, SceneContent } from './engine/Scene';
import { useStore } from './store';
import { Toolbar } from './ui/Toolbar';
import { HoverTip, InfoPanel, Legend, PartIndex, RotorPanel, Toast } from './ui/Panels';

function useKeyboard() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const s = useStore.getState();
      if (e.key === 'Escape') s.clear();
      else if (e.key === 'ArrowRight') s.step(1);
      else if (e.key === 'ArrowLeft') s.step(-1);
      else if (e.key === 'r' || e.key === 'R') s.resetView();
      else if (e.key === ' ' && t?.tagName !== 'BUTTON') {
        e.preventDefault();
        s.toggleRotation();
      } else return;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export default function App() {
  useKeyboard();
  return (
    <div className="app">
      <Canvas
        className="stage"
        dpr={[1, 2]}
        camera={{ position: [...DEFAULT_VIEW.pos], fov: 38, near: 0.1, far: 200 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl, scene, camera }) => {
          // 开发期性能探针：派发 tf-bench 事件后把单帧渲染耗时写到 body[data-tf-bench]
          if (import.meta.env.DEV)
            window.addEventListener('tf-bench', () => {
              const ctx = gl.getContext();
              gl.render(scene, camera);
              ctx.finish();
              const t0 = performance.now();
              for (let i = 0; i < 20; i++) gl.render(scene, camera);
              ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, new Uint8Array(4));
              document.body.dataset.tfBench = JSON.stringify({
                msPerFrame: +((performance.now() - t0) / 20).toFixed(2),
                calls: gl.info.render.calls,
                triangles: gl.info.render.triangles,
                size: [gl.domElement.width, gl.domElement.height],
              });
            });
          gl.localClippingEnabled = true;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
        }}
      >
        <SceneContent />
      </Canvas>
      <Toolbar />
      <InfoPanel />
      <PartIndex />
      <Legend />
      <RotorPanel />
      <HoverTip />
      <Toast />
    </div>
  );
}
