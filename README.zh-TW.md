# Starry Night 3D · 星夜立體粒子世界

[English](./README.md) · **繁體中文**

> **互動立體粒子世界**：向文森·梵谷《星夜》（1889）致敬，約 220 萬顆立體厚塗粒子，收在封閉天穹裡

**This project is released under the MIT License** — 本專案以 MIT 授權釋出，是全權保留預設之外的明確例外，全文見 [LICENSE](./LICENSE)

<p align="center">
  <img src="./docs/preview.png" alt="星夜立體粒子世界的山丘全景視角" width="920" />
</p>

<p align="center">
  <a href="https://reikama414.github.io/starry-night-3d/">線上展示</a>
  ·
  <a href="https://github.com/ReiKama414/starry-night-3d">Star</a>
  ·
  <a href="https://reikama414.vercel.app/">個人網站</a>
  ·
  <a href="#快速開始">快速開始</a>
  ·
  <a href="#license--權限">授權</a>
</p>

---

## 為什麼做

畫作是平面。這個場景是能走進的夜：天穹、山谷、柏樹、村莊、弦月，以及一連串鏡頭路徑，都在同一片連續粒子場裡

---

## 亮點

- **立體厚塗** — 約 220 萬顆粒子構成天空、群山、山谷、柏樹與村莊
- **六個精選視角** — 山丘全景、村屋上望、草地與柏樹、空中山谷、星雲漩渦、弦月
- **自動巡播** — 在六個視角間平滑導覽，空白鍵可暫停或繼續
- **自由飛行** — 環繞、平移、縮放、WASD 飛行，以及雙擊對準地標
- **雙語介面** — 繁體中文與英文，偏好存在瀏覽器

## 技術棧

| 層級 | 選用 |
| --- | --- |
| 應用 | Vite · 原生 JavaScript |
| 立體 | Three.js |
| 後製 | EffectComposer · UnrealBloomPass |
| 操控 | OrbitControls |
| 語系 | 本機字串表 · `localStorage` |

## 快速開始

需要 Node.js 18 或更新

```bash
npm install
npm run dev
```

開啟 [127.0.0.1:5173](http://127.0.0.1:5173/)

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 開發伺服器，連接埠 5173 |
| `npm run build` | 正式建置到 `dist/` |
| `npm run preview` | 提供 `dist/`，連接埠 4173 |

沒有環境變數。`dist/` 是靜態網站

## 操作

| 操作 | 行為 |
| --- | --- |
| 左鍵拖曳 | 環繞 360° |
| 右鍵拖曳 / Shift+拖曳 | 平移 |
| 滾輪 / 雙指縮放 | 縮放 |
| W A S D / 方向鍵 | 自由飛行 |
| Q / E · Shift | 下降／上升 · 加速飛行 |
| 雙擊 | 對準附近地標 |
| 按鍵 `1`–`6` | 跳至精選視角 |
| 空白鍵 | 切換自動巡播 |
| H | 顯示／隱藏操作說明 |
| 中 / EN | 切換介面語言 |

底部 dock 可調湍流與厚塗光暈

## 專案結構

```
starry-night-3d/
├── public/               # 彩繪圖集與參考畫面
├── docs/
│   └── preview.png
├── src/
│   ├── main.js           # 場景、相機、巡播、HUD
│   ├── worldBuilder.js   # 粒子世界建構
│   ├── shaders.js        # 厚塗粒子著色器
│   ├── i18n.js           # en · zh-Hant 字串
│   └── style.css
├── index.html
├── LICENSE
├── README.md
└── README.zh-TW.md
```

## 說明

文森·梵谷的原作《星夜》（1889）屬公有領域。本倉庫是原創的互動重建（程式與資產），不是館方畫布掃描

介面字型在執行時從 Google Fonts 載入（Cormorant Garamond、Plus Jakarta Sans、霞鶩文楷 TC、馬善政毛筆楷書、JetBrains Mono）

## 第三方程式

應用程式原始碼是 MIT。`package.json` 的依賴維持各自授權（主要是 [three.js](https://github.com/mrdoob/three.js)）

## 連結

| | |
| --- | --- |
| 線上展示 | [GitHub Pages](https://reikama414.github.io/starry-night-3d/) |
| 倉庫 | [starry-night-3d](https://github.com/ReiKama414/starry-night-3d) |
| 作者 | [ReiKama414](https://github.com/ReiKama414) |
| 作品集 | [個人網站](https://reikama414.vercel.app/) |
| 授權全文 | [LICENSE](./LICENSE) |

---

## License / 權限

**This project is released under the MIT License** — 本專案以 MIT 授權釋出，是全權保留預設之外的明確例外

Copyright (c) 2026 ReiKama414

第三方函式庫維持各自授權，見 [package.json](./package.json)

- [GitHub](https://github.com/ReiKama414/starry-night-3d)
- [個人網站](https://reikama414.vercel.app/)
- [授權全文](./LICENSE)

---

<sub>Starry Night 3D · ReiKama414 · MIT License</sub>
