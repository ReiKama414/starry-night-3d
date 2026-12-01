const STORAGE_KEY = 'starry-night-lang';

function readSavedLocale() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'zh-Hant') return saved;
  } catch {
    // private browsing may block storage
  }
  const nav = (navigator.language || '').toLowerCase();
  return nav.startsWith('zh') ? 'zh-Hant' : 'en';
}

export const LOCALES = {
  en: {
    'meta.title': 'The Starry Night (1889) — Interactive 3D Particle World',
    'meta.description': "An interactive 3D particle world after Vincent van Gogh's The Starry Night.",
    'canvas.aria': "Interactive 3D reconstruction of Vincent van Gogh's The Starry Night",
    'loader.subtitle': 'Synthesizing 2,200,000 Volumetric Impasto Particles…',
    'plaque.kicker': 'Saint-Rémy-de-Provence · June 1889',
    'plaque.title': 'The Starry Night',
    'plaque.artist': 'After Vincent van Gogh · Volumetric 3D Impasto World',
    'stat.particles': 'PARTICLES',
    'stat.vantage': 'VANTAGE',
    'stat.depth': 'DEPTH',
    'stat.depthValue': '360° Closed Dome',
    'stat.freeView': 'Free View',
    'stat.freeFlight': 'Free Flight 3D',
    'landmark.moon': 'Crescent Moon',
    'landmark.vortex': 'Great Nebula Vortex',
    'landmark.cypress': 'Cypress Tree Spire',
    'landmark.church': 'St. Martin Church Spire',
    'landmark.cottages': 'Saint-Rémy Cottages',
    'landmark.venus': 'Venus (Morning Star)',
    'landmark.centralStar': 'Central Vortex Star',
    'landmark.upperSwirl': 'Upper Swirl Star',
    'landmark.upperWest': 'Upper West Star',
    'landmark.westernWave': 'Western Wave Star',
    'landmark.horizonWest': 'Horizon West Star',
    'landmark.farWest': 'Far West Star',
    'landmark.zenithWest': 'Zenith West Star',
    'landmark.zenithEast': 'Zenith East Star',
    'btn.autoTour': 'Auto Tour',
    'btn.autoTourTitle': 'Toggle automatic 3D guided tour across all vantages (Space)',
    'btn.controls': 'Controls',
    'btn.controlsTitle': 'Toggle exploration controls guide (H)',
    'btn.langTitle': 'Switch language',
    'btn.hideUiTitle': 'Hide interface (U)',
    'btn.showUiTitle': 'Show interface (U)',
    'btn.dockToggleTitle': 'Collapse or expand the bottom dock (B)',
    'btn.dockCollapse': 'Dock',
    'btn.dockExpand': 'Dock',
    'link.githubTitle': 'GitHub repository',
    'link.siteTitle': 'Personal site',
    'link.site': 'Portfolio',
    'help.key.orbit': 'Left Drag',
    'help.key.pan': 'Right Drag / Shift+Drag',
    'help.key.zoom': 'Scroll / Pinch',
    'help.key.fly': 'W A S D / Arrows',
    'help.key.rise': 'Q / E · Shift',
    'help.key.focus': 'Double-Click 3D Point',
    'help.key.jump': 'Keys 1 – 6',
    'help.key.ui': 'U',
    'help.key.dock': 'B',
    'help.orbit': 'Orbit 360° in 3D space',
    'help.pan': 'Pan camera laterally & vertically',
    'help.zoom': 'Zoom from macro panorama to single stroke',
    'help.fly': 'Free-fly through sky, village & cypress',
    'help.rise': 'Descend / rise · fly faster',
    'help.focus': 'Focus & dive straight to any star or building',
    'help.jump': 'Jump to curated 3D camera vantages',
    'help.ui': 'Hide or show the interface',
    'help.dock': 'Collapse or expand the bottom dock',
    'dock.vantagesAria': '3D Camera Perspectives',
    'dock.navAria': 'Camera Vantage Presets and Particle Dynamics',
    'vantage.painting': 'Hilltop Reveal',
    'vantage.paintingTitle': 'Foreground Hilltop Reveal overlooking valley & sky vault (Key 1)',
    'vantage.village': 'Village Sky Gaze',
    'vantage.villageTitle': 'Looking up from inside the 3D village roofs at the overarching sky (Key 2)',
    'vantage.cypress': 'Meadow & Cypress',
    'vantage.cypressTitle': 'Across the swirling green meadow toward the 3D Cypress tree (Key 3)',
    'vantage.aerial': 'Aerial Valley Bowl',
    'vantage.aerialTitle': "Bird's-eye aerial view looking down into the 3D valley bowl (Key 4)",
    'vantage.vortex': 'Nebula Vortex',
    'vantage.vortexTitle': 'Inside the sculpted 3D Central Double Vortex (Key 5)',
    'vantage.moon': 'Crescent Moon',
    'vantage.moonTitle': 'Close-up of the Crescent Moon & golden horizon wave (Key 6)',
    'slider.turbulence': 'Turbulence',
    'slider.turbulenceTitle': 'Adjust turbulent flow speed of sky & brush trails',
    'slider.glow': 'Impasto Glow',
    'slider.glowTitle': 'Adjust brushstroke scale & luminous halo intensity',
    'progress.textures': 'Loading painted textures…',
    'progress.sky': 'Painting the swirling sky… (1/5)',
    'progress.mountains': 'Raising the mountains… (2/5)',
    'progress.valley': 'Rolling out the valley… (3/5)',
    'progress.cypress': 'Growing the cypress… (4/5)',
    'progress.village': 'Building the village… (5/5)',
    'progress.settle': 'Settling the brushstrokes…',
    'error.webgl': 'WebGL 2 is unavailable. Enable hardware acceleration or try another browser.',
    'error.load': 'The particle world failed to load. Please refresh the page to try again.',
  },
  'zh-Hant': {
    'meta.title': '《星夜》(1889) — 互動立體粒子世界',
    'meta.description': '向文森·梵谷《星夜》致敬的互動立體粒子世界。',
    'canvas.aria': '文森·梵谷《星夜》的互動立體重建',
    'loader.subtitle': '正在合成 2,200,000 顆立體厚塗粒子…',
    'plaque.kicker': '聖雷米－普羅旺斯 · 1889 年 6 月',
    'plaque.title': '星夜',
    'plaque.artist': '向文森·梵谷致敬 · 立體厚塗粒子世界',
    'stat.particles': '粒子',
    'stat.vantage': '視角',
    'stat.depth': '景深',
    'stat.depthValue': '360° 封閉穹頂',
    'stat.freeView': '自由視角',
    'stat.freeFlight': '自由飛行',
    'landmark.moon': '弦月',
    'landmark.vortex': '大星雲漩渦',
    'landmark.cypress': '柏樹尖塔',
    'landmark.church': '聖馬丁教堂尖塔',
    'landmark.cottages': '聖雷米村舍',
    'landmark.venus': '金星（晨星）',
    'landmark.centralStar': '中央漩渦之星',
    'landmark.upperSwirl': '上方渦旋之星',
    'landmark.upperWest': '上西之星',
    'landmark.westernWave': '西波之星',
    'landmark.horizonWest': '西地平線之星',
    'landmark.farWest': '遠西之星',
    'landmark.zenithWest': '西天頂之星',
    'landmark.zenithEast': '東天頂之星',
    'btn.autoTour': '自動巡播',
    'btn.autoTourTitle': '切換全視角自動導覽（空白鍵）',
    'btn.controls': '操作說明',
    'btn.controlsTitle': '顯示／隱藏探索操作指南（H）',
    'btn.langTitle': '切換語言',
    'btn.hideUiTitle': '隱藏介面（U）',
    'btn.showUiTitle': '顯示介面（U）',
    'btn.dockToggleTitle': '收合或展開底部控制列（B）',
    'btn.dockCollapse': '控制列',
    'btn.dockExpand': '控制列',
    'link.githubTitle': 'GitHub 倉庫',
    'link.siteTitle': '個人網站',
    'link.site': '個人網站',
    'help.key.orbit': '左鍵拖曳',
    'help.key.pan': '右鍵拖曳 / Shift+拖曳',
    'help.key.zoom': '滾輪 / 雙指縮放',
    'help.key.fly': 'W A S D / 方向鍵',
    'help.key.rise': 'Q / E · Shift',
    'help.key.focus': '雙擊立體座標',
    'help.key.jump': '按鍵 1 – 6',
    'help.key.ui': 'U',
    'help.key.dock': 'B',
    'help.orbit': '在立體空間中環繞 360°',
    'help.pan': '左右與上下平移鏡頭',
    'help.zoom': '從全景縮放到單一筆觸',
    'help.fly': '在天空、村莊與柏樹間自由飛行',
    'help.rise': '下降／上升 · 加速飛行',
    'help.focus': '對準並飛向任何星體或建築',
    'help.jump': '跳至精選立體相機視角',
    'help.ui': '隱藏或顯示介面',
    'help.dock': '收合或展開底部控制列',
    'dock.vantagesAria': '立體相機視角',
    'dock.navAria': '相機視角預設與粒子動態',
    'vantage.painting': '山丘全景',
    'vantage.paintingTitle': '前景山丘俯瞰山谷與天穹（按鍵 1）',
    'vantage.village': '村屋上望',
    'vantage.villageTitle': '從立體村莊屋頂仰望整片天空（按鍵 2）',
    'vantage.cypress': '草地與柏樹',
    'vantage.cypressTitle': '穿越渦旋綠地向立體柏樹望去（按鍵 3）',
    'vantage.aerial': '空中山谷',
    'vantage.aerialTitle': '鳥瞰俯視立體山谷盆地（按鍵 4）',
    'vantage.vortex': '星雲漩渦',
    'vantage.vortexTitle': '進入雕塑般的中央雙重漩渦（按鍵 5）',
    'vantage.moon': '弦月',
    'vantage.moonTitle': '弦月與金色地平線波浪特寫（按鍵 6）',
    'slider.turbulence': '湍流',
    'slider.turbulenceTitle': '調整天空與筆觸軌跡的湍流速度',
    'slider.glow': '厚塗光暈',
    'slider.glowTitle': '調整筆觸尺度與發光光暈強度',
    'progress.textures': '載入彩繪貼圖…',
    'progress.sky': '描繪渦旋天空…（1/5）',
    'progress.mountains': '堆起群山…（2/5）',
    'progress.valley': '鋪展山谷…（3/5）',
    'progress.cypress': '生長柏樹…（4/5）',
    'progress.village': '搭建村莊…（5/5）',
    'progress.settle': '沉澱筆觸…',
    'error.webgl': '無法使用 WebGL 2。請啟用硬體加速，或改用其他瀏覽器。',
    'error.load': '粒子世界載入失敗。請重新整理頁面再試一次。',
  },
};

let currentLocale = readSavedLocale();

export function detectLocale() {
  return readSavedLocale();
}

export function getLocale() {
  return currentLocale;
}

export function t(key) {
  return LOCALES[currentLocale][key] ?? LOCALES.en[key] ?? key;
}

export function applyStaticI18n() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.title = t(el.dataset.i18nTitle);
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  });

  document.title = t('meta.title');
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute('content', t('meta.description'));

  const langBtn = document.getElementById('btn-lang');
  const langLabel = document.getElementById('lang-label');
  if (langLabel) langLabel.textContent = currentLocale === 'zh-Hant' ? 'EN' : '中';
  if (langBtn) {
    langBtn.setAttribute('aria-label', t('btn.langTitle'));
    langBtn.title = t('btn.langTitle');
  }

  const dockToggleLabel = document.querySelector('.dock-toggle-label');
  const dockShell = document.getElementById('hud-dock-shell');
  if (dockToggleLabel && dockShell) {
    dockToggleLabel.textContent = dockShell.classList.contains('collapsed')
      ? t('btn.dockExpand')
      : t('btn.dockCollapse');
  }
}

export function setLocale(locale) {
  if (!LOCALES[locale] || locale === currentLocale) return false;
  currentLocale = locale;
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // ignore
  }
  document.documentElement.lang = locale === 'zh-Hant' ? 'zh-Hant' : 'en';
  applyStaticI18n();
  return true;
}

export function toggleLocale() {
  return setLocale(currentLocale === 'zh-Hant' ? 'en' : 'zh-Hant');
}

export function initI18n() {
  document.documentElement.lang = currentLocale === 'zh-Hant' ? 'zh-Hant' : 'en';
  applyStaticI18n();
}
