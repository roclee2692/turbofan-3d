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
