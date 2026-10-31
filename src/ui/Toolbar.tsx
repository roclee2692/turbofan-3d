import { useEffect, useState } from 'react';
import { useStore, type ViewMode } from '../store';

const LABEL_TEXT = { main: '主要', all: '全部', off: '关' } as const;
const VIEWS: { id: ViewMode; text: string }[] = [
  { id: 'solid', text: '外观' },
  { id: 'xray', text: '透明机匣' },
  { id: 'section', text: '剖切' },
];

export function Toolbar() {
  const s = useStore();
  const rotating = s.n1On || s.n2On;
  const [fs, setFs] = useState(false);

  useEffect(() => {
    const on = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => s.showToast('浏览器拒绝了全屏请求'));
  };

  return (
    <header className="topbar">
      <div className="brand">
        <div className="logo">
          TURBO
          <br />
          FAN
        </div>
        <div>
          <h1>涡扇发动机结构 · 三维交互学习</h1>
          <p>左键拖拽旋转 · 滚轮缩放 · 右键 / Shift 平移 · 单击部件查看说明</p>
        </div>
      </div>
      <nav className="tools" aria-label="视图工具">
        <button className="pill" onClick={s.cycleLabels} title="切换标注：主要 → 全部 → 关">
          标注：<b>{LABEL_TEXT[s.labelMode]}</b>
        </button>
        <div className="seg" role="group" aria-label="显示模式">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              className={s.viewMode === v.id ? 'on' : ''}
              onClick={() => s.setViewMode(v.id)}
              aria-pressed={s.viewMode === v.id}
            >
              {v.text}
            </button>
          ))}
        </div>
        {s.viewMode === 'section' && (
          <div className="seg" role="group" aria-label="剖切方式">
            <button className={s.sectionType === 'quarter' ? 'on' : ''} onClick={() => s.setSectionType('quarter')}>
              1/4 剖
            </button>
            <button className={s.sectionType === 'half' ? 'on' : ''} onClick={() => s.setSectionType('half')}>
              1/2 剖
            </button>
          </div>
        )}
        <button className="pill" onClick={s.toggleColorMode} title="分系统着色 / 真实材质">
          着色：<b>{s.colorMode === 'system' ? '分系统' : '真实材质'}</b>
        </button>
        <button className={`pill${rotating ? ' lit' : ''}`} onClick={s.toggleRotation} title="空格键">
          转子旋转：<b>{rotating ? '开' : '关'}</b>
        </button>
        <button className={`pill${s.flowOn ? ' lit' : ''}`} onClick={s.toggleFlow}>
          气流：<b>{s.flowOn ? '开' : '关'}</b>
        </button>
        <button className={`pill${s.autoOrbit ? ' lit' : ''}`} onClick={s.toggleOrbit}>
          自动环绕：<b>{s.autoOrbit ? '开' : '关'}</b>
        </button>
        <button className="pill" onClick={s.resetView} title="R 键">
          重置视角
        </button>
        <button className="pill icon" onClick={toggleFullscreen} title={fs ? '退出全屏' : '全屏'} aria-label="全屏">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
            {fs ? (
              <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
            ) : (
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            )}
          </svg>
        </button>
      </nav>
    </header>
  );
}
