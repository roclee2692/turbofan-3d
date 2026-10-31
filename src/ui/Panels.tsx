import { useEffect, useState } from 'react';
import { PARTS, PART_MAP, SYSTEMS, type SystemKey } from '../data/parts';
import { live, useStore } from '../store';

/** 右侧：零部件索引 */
export function PartIndex() {
  const selected = useStore((s) => s.selected);
  const hovered = useStore((s) => s.hovered);
  const select = useStore((s) => s.select);
  const setHovered = useStore((s) => s.setHovered);
  const [open, setOpen] = useState(() => window.innerWidth > 760);

  return (
    <aside className={`index panel${open ? '' : ' collapsed'}`}>
      <div className="panel-head">
        <span>零部件索引</span>
        <span className="muted">共 {PARTS.length} 项</span>
        <button className="mini" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? '收起' : '展开'}
        </button>
      </div>
      {open && (
        <ol className="index-list">
          {PARTS.map((p, i) => (
            <li key={p.id}>
              <button
                className={`${selected === p.id ? 'on' : ''}${hovered === p.id ? ' hot' : ''}`}
                onClick={() => select(p.id, true)}
                onMouseEnter={() => setHovered(p.id, null)}
                onMouseLeave={() => setHovered(null)}
              >
                <span className="num">{i + 1}</span>
                <span className="name">{p.name}</span>
                <span className="dot" style={{ background: SYSTEMS[p.system].color }} />
              </button>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}

/** 左侧：部件说明卡 */
export function InfoPanel() {
  const selected = useStore((s) => s.selected);
  const isolate = useStore((s) => s.isolate);
  const select = useStore((s) => s.select);
  const focus = useStore((s) => s.focus);
  const step = useStore((s) => s.step);
  const toggleIsolate = useStore((s) => s.toggleIsolate);
  const clear = useStore((s) => s.clear);
  if (!selected) return null;
  const p = PART_MAP[selected];
  const idx = PARTS.indexOf(p) + 1;
  const sys = SYSTEMS[p.system];

  return (
    <section className="info panel" aria-live="polite">
      <div className="info-head">
        <span className="info-num" style={{ borderColor: sys.color, color: sys.color }}>
          {idx}
        </span>
        <div className="info-title">
          <h2>{p.name}</h2>
          <div className="en">{p.en}</div>
        </div>
        <button className="mini close" onClick={() => select(null)} aria-label="关闭说明">
          ×
        </button>
      </div>
      <div className="chip" style={{ color: sys.color, borderColor: sys.color }}>
        {sys.name.split('（')[0]}
      </div>
      <p className="summary">{p.summary}</p>
      <h3>功能</h3>
      <p>{p.func}</p>
      <h3>工作原理</h3>
      <p>{p.principle}</p>
      <dl className="facts">
        {p.facts.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="info-actions">
        <button className="pill" onClick={() => focus(p.id)}>
          聚焦
        </button>
        <button className={`pill${isolate ? ' lit' : ''}`} onClick={toggleIsolate}>
          {isolate ? '退出隔离' : '隔离显示'}
        </button>
        <button className="pill" onClick={() => step(-1)} aria-label="上一个部件">
          ‹ 上一个
        </button>
        <button className="pill" onClick={() => step(1)} aria-label="下一个部件">
          下一个 ›
        </button>
        {isolate && (
          <button className="pill ghost" onClick={clear}>
            全部显示
          </button>
        )}
      </div>
    </section>
  );
}

/** 左下：颜色图例 */
export function Legend() {
  const colorMode = useStore((s) => s.colorMode);
  const keys: SystemKey[] = ['n1', 'n2', 'static', 'hot', 'flow'];
  return (
    <section className="legend panel">
      <div className="panel-head">
        <span>图例</span>
      </div>
      <ul>
        {keys.map((k) => (
          <li key={k}>
            <span className="sw" style={{ background: SYSTEMS[k].color }} />
            {SYSTEMS[k].name}
          </li>
        ))}
        <li>
          <span className="sw cut" />
          剖切面
        </li>
      </ul>
      {colorMode === 'real' && <p className="muted small">当前为真实材质；切回“分系统”着色可按颜色辨识转子。</p>}
    </section>
  );
}

/** 底部：N1 / N2 转子控制 */
export function RotorPanel() {
  const s = useStore();
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((v) => v + 1), 120);
    return () => window.clearInterval(id);
  }, []);

  const rows = [
    {
      key: 'N1',
      label: '低压转子 N1',
      color: SYSTEMS.n1.color,
      on: s.n1On,
      setOn: s.setN1On,
      target: s.n1Target,
      setTarget: s.setN1Target,
      actual: live.n1,
      rpm100: 5175,
    },
    {
      key: 'N2',
      label: '高压转子 N2',
      color: SYSTEMS.n2.color,
      on: s.n2On,
      setOn: s.setN2On,
      target: s.n2Target,
      setTarget: s.setN2Target,
      actual: live.n2,
      rpm100: 14460,
    },
  ];

  return (
    <section className="rotor panel" aria-label="转子控制">
      {rows.map((r) => (
        <div className="rotor-row" key={r.key}>
          <button
            className={`play${r.on ? ' on' : ''}`}
            style={{ borderColor: r.color, color: r.color }}
            onClick={() => r.setOn(!r.on)}
            aria-label={`${r.label}${r.on ? '停止' : '启动'}`}
          >
            {r.on ? (
              <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor">
                <rect x="3" y="2" width="3.5" height="12" rx="1" />
                <rect x="9.5" y="2" width="3.5" height="12" rx="1" />
              </svg>
            ) : (
              <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor">
                <path d="M4 2l10 6-10 6z" />
              </svg>
            )}
          </button>
          <div className="rotor-meta">
            <span style={{ color: r.color }}>{r.label}</span>
            <span className="muted">
              {r.actual.toFixed(0)}% · {Math.round((r.actual / 100) * r.rpm100).toLocaleString()} rpm
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={r.target}
            onChange={(e) => r.setTarget(Number(e.target.value))}
            style={{ accentColor: r.color }}
            aria-label={`${r.label} 目标转速`}
          />
          <span className="target">{r.target}%</span>
        </div>
      ))}
      <p className="muted small">rpm 为示意值（以 CFM56-7B 100% 转速为参照），画面转速已放慢</p>
    </section>
  );
}

export function HoverTip() {
  const hovered = useStore((s) => s.hovered);
  const pos = useStore((s) => s.hoverPos);
  if (!hovered || !pos) return null;
  return (
    <div className="hovertip" style={{ left: pos.x + 14, top: pos.y + 12 }}>
      {PART_MAP[hovered].name}
    </div>
  );
}

export function Toast() {
  const toast = useStore((s) => s.toast);
  if (!toast) return null;
  return (
    <div className="toast" key={toast.id} role="status">
      {toast.text}
    </div>
  );
}
