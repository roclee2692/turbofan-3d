# 涡扇发动机 3D 教学网页

React 18 + TypeScript + Three.js（React Three Fiber / drei）。模型全部由代码参数化生成，无外部模型或贴图文件。

## 运行

```bash
npm install --registry=https://registry.npmmirror.com
npm run dev      # http://localhost:5188
npm run build    # 类型检查 + 生产构建，输出到 dist/
```

## 结构

- `src/engine/flowpath.ts`：子午流道曲线（轮毂、叶尖、机匣、整流罩、短舱），所有部件和流线都从这里取半径
- `src/engine/geometry.ts`：回转体生成（法线与绕序统一朝外，剖切时背面着色为切面）、参数化扭转叶片
- `src/engine/build.ts`：整机装配，分为 N1 转子 / N2 转子 / 静子三组
- `src/engine/materials.ts`：材质注册表、分系统/真实材质着色、透明机匣、1/4 与 1/2 剖切
- `src/engine/Airflow.tsx`：内外涵流线（着色器动画，流速随 N1）
- `src/engine/Scene.tsx`：灯光、拾取、相机控制、转子惯性
- `src/data/parts.ts`：15 个部件的教学文本、标注位置、聚焦范围

## 操作

左键旋转 · 滚轮缩放 · 右键或 Shift+左键平移 · 单击部件选中并聚焦。
快捷键：`←/→` 切换部件，`Esc` 取消选中/隔离，`R` 重置视角，空格 启停转子。

## 说明与边界

这是简化的教学模型，用于理解部件关系、流道和 N1/N2 转子分组，不是官方 CAD、适航模型或工程设计工具。源代码中的转速、级数、温度等数值是示意或特定参考，不应直接用于工程计算。

## 学习流程与控制

先打开 1/4 或 1/2 剖切观察内部，再选择部件阅读面板。左键拖动旋转、滚轮缩放、右键或 Shift+左键平移；单击部件可选中并聚焦。工具栏还提供主要/全部/关闭标注、透明机匣、分系统/真实材质、转子旋转、气流、自动环绕和重置视角。面板支持聚焦、隔离显示、上/下一个部件以及 N1/N2 示意转速滑块。快捷键：←/→ 切换部件，Esc 取消选中或隔离，R 重置视角，Space 启停转子。

## 环境与验证

需要 Node.js 18+ 和 npm。当前锁文件记录了 npmmirror 安装源：

```bash
npm install --registry=https://registry.npmmirror.com
npm run dev      # http://localhost:5188
npm run build    # tsc --noEmit + Vite build，输出到 dist/
```

本次审计在 Linux 云环境中执行 `npm ci` 与 `npm run build`，类型检查和生产构建通过。仓库没有 CI 工作流，因此这不是持续集成结果。当前没有提交截图或在线演示链接；构建通过不代表所有浏览器/WebGL 交互都已验收。
