# Starry Night 3D

**English** · [繁體中文](./README.zh-TW.md)

> An **interactive 3D particle world** after Vincent van Gogh's *The Starry Night* (1889): about 2.2 million volumetric impasto particles inside a closed sky dome

**This project is released under the MIT License**, an explicit exception to an all-rights-reserved default. Full text: [LICENSE](./LICENSE).

<p align="center">
  <img src="./docs/preview.png" alt="Hilltop reveal inside the Starry Night 3D particle world" width="920" />
</p>

<p align="center">
  <a href="https://reikama414.github.io/starry-night-3d/">Live demo</a>
  ·
  <a href="https://github.com/ReiKama414/starry-night-3d">Star</a>
  ·
  <a href="https://reikama414.vercel.app/">Portfolio</a>
  ·
  <a href="#quick-start">Quick start</a>
  ·
  <a href="#license--rights">License</a>
</p>

---

## Why

A painting is a flat plane. This scene is a walkable night: sky vault, valley, cypress, village, moon, and curated camera paths in one continuous particle field.

---

## Highlights

- **Volumetric impasto** — roughly 2.2 million particles for sky, mountains, valley, cypress, and village
- **Six curated vantages** — hilltop, village sky gaze, meadow & cypress, aerial valley, nebula vortex, crescent moon
- **Auto tour** — smooth guided cycling through the six views, with Space to pause or resume
- **Free flight** — orbit, pan, zoom, WASD flight, and double-click focus on landmarks
- **Bilingual UI** — Traditional Chinese and English, remembered in the browser

## Tech stack

| Layer | Choice |
| --- | --- |
| App | Vite · vanilla JavaScript |
| 3D | Three.js |
| Post | EffectComposer · UnrealBloomPass |
| Controls | OrbitControls |
| i18n | Local dictionary · `localStorage` |

## Quick start

Use Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open [127.0.0.1:5173](http://127.0.0.1:5173/).

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server on port 5173 |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Serve `dist/` on port 4173 |

No environment variables. `dist/` is a static site.

## Controls

| Action | Behavior |
| --- | --- |
| Left drag | Orbit 360° |
| Right drag / Shift+drag | Pan |
| Scroll / pinch | Zoom |
| W A S D / arrows | Free-fly |
| Q / E · Shift | Descend / rise · fly faster |
| Double-click | Focus a nearby landmark |
| Keys `1`–`6` | Jump to a curated vantage |
| Space | Toggle auto tour |
| H | Toggle controls guide |
| 中 / EN | Switch UI language |

Bottom dock sliders adjust turbulence and impasto glow.

## Project structure

```
starry-night-3d/
├── public/               # Painted atlases and reference frames
├── docs/
│   └── preview.png
├── src/
│   ├── main.js           # Scene, camera, tour, HUD wiring
│   ├── worldBuilder.js   # Particle world construction
│   ├── shaders.js        # Impasto particle shaders
│   ├── i18n.js           # en · zh-Hant strings
│   └── style.css
├── index.html
├── LICENSE
├── README.md
└── README.zh-TW.md
```

## Notes

The original painting *The Starry Night* (1889) by Vincent van Gogh is in the public domain. This repository is an original interactive reconstruction in code and assets, not a museum scan of the canvas.

UI fonts load from Google Fonts at runtime (Cormorant Garamond, Plus Jakarta Sans, LXGW WenKai TC, Ma Shan Zheng, JetBrains Mono).

## Third-party code

Application source is MIT. Dependencies in `package.json` keep their own licenses (notably [three.js](https://github.com/mrdoob/three.js)).

## Links

| | |
| --- | --- |
| Live demo | [GitHub Pages](https://reikama414.github.io/starry-night-3d/) |
| Repository | [starry-night-3d](https://github.com/ReiKama414/starry-night-3d) |
| Author | [ReiKama414](https://github.com/ReiKama414) |
| Portfolio | [Personal site](https://reikama414.vercel.app/) |
| Full license text | [LICENSE](./LICENSE) |

---

## License / Rights

**This project is released under the MIT License**, an explicit exception to an all-rights-reserved default.

Copyright (c) 2026 ReiKama414.

Third-party libraries keep their own licenses. See [package.json](./package.json).

- [GitHub](https://github.com/ReiKama414/starry-night-3d)
- [Portfolio](https://reikama414.vercel.app/)
- [Full license text](./LICENSE)

---

<sub>Starry Night 3D · ReiKama414 · MIT License</sub>
