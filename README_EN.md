# Turbofan 3D Teaching Demo

An interactive React 18 + TypeScript + Three.js teaching demo. The engine and flowpath are generated parametrically in code; no external model or texture files are required.

> **Scope:** This is a simplified educational model for part relationships, flow paths, and N1/N2 spool grouping. It is not official CAD, an airworthiness model, or an engineering design tool. RPM, stage counts, temperatures, and similar source values are illustrative or reference-specific, not engineering inputs.

## Setup and verification

Requires Node.js 18+ and npm. The current lockfile records the following registry command:

```bash
npm install --registry=https://registry.npmmirror.com
npm run dev      # http://localhost:5188
npm run build    # tsc --noEmit + Vite build, output in dist/
```

For this audit, `npm ci` and `npm run build` passed in a Linux cloud environment. The repository has no CI workflow, so this is not a CI result.

## Learning flow and controls

Start with a 1/4 or 1/2 section view, then select a part and read its panel. Left drag orbits, the wheel zooms, and right drag or Shift+left drag pans. The toolbar provides main/all/off labels, transparent casing, subsystem/real-material colors, rotor rotation, airflow, auto orbit, and camera reset. The panel provides focus, isolate, previous/next part, and illustrative N1/N2 speed sliders. Keys: Left/Right switches parts, Escape clears selection/isolation, R resets the view, and Space toggles rotors.

## Structure and limits

Source entry points include `src/engine/flowpath.ts`, `geometry.ts`, `build.ts`, `materials.ts`, `Airflow.tsx`, `Scene.tsx`, and `src/data/parts.ts` (15 teaching parts). No screenshot or live demo link is committed. A successful build does not validate every browser/WebGL interaction.

## License

MIT License; see [LICENSE](LICENSE).
