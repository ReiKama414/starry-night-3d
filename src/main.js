import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { buildStarryNightWorld, STAR_CATALOG, MOON_CENTER, CANONICAL_CAM, getValleyGroundY } from './worldBuilder.js';
import { initI18n, t, toggleLocale, getLocale } from './i18n.js';

initI18n();

// Curated 3D Camera Vantages matched directly to the 3D Starry Night reference video perspectives (0:11 - 0:22)
const VANTAGES = {
  // 1. Overlook Hilltop Reveal (Video frame 0:11 - ref_11.png)
  painting: {
    labelKey: 'vantage.painting',
    position: CANONICAL_CAM.pos.clone(),
    target: CANONICAL_CAM.target.clone(),
  },
  // 2. Village Rooftop Sky Gaze (Video frame 0:20 - ref_20.png: cobalt/green roof cottage on right, dark cottage on left, looking up at sky)
  village: {
    labelKey: 'vantage.village',
    position: new THREE.Vector3(8.5, getValleyGroundY(8.5, 25.0) + 1.6, 25.0),
    target: new THREE.Vector3(1.0, 9.5, -38.0),
  },
  // 3. Swirling Meadow & Cypress Walk (Video frame 0:15 - ref_15.png: standing on top of the stepped voxel meadow looking at Cypress & sky)
  cypress: {
    labelKey: 'vantage.cypress',
    position: new THREE.Vector3(2.5, getValleyGroundY(2.5, 34.0) + 2.6, 34.0),
    target: new THREE.Vector3(-4.0, -3.5, -20.0),
  },
  // 4. Bird's-Eye Aerial Valley Bowl (Video frame 0:18 - ref_18.png: elevated look down into the 3D valley basin)
  aerial: {
    labelKey: 'vantage.aerial',
    position: new THREE.Vector3(-19.0, 15.0, 36.0),
    target: new THREE.Vector3(3.5, -21.5, -2.0),
  },
  // 5. Inside Sculpted 3D Sky Vortex (Video frames 0:10, 0:13)
  vortex: {
    labelKey: 'vantage.vortex',
    position: new THREE.Vector3(-8.0, 5.0, -2.0),
    target: new THREE.Vector3(2.0, 14.0, -48.0),
  },
  // 6. Crescent Moon & Golden Horizon Wave (Video frames 0:03, 0:21, 0:22)
  moon: {
    labelKey: 'vantage.moon',
    position: new THREE.Vector3(14.0, -8.0, 16.0),
    target: new THREE.Vector3(28.0, 20.0, -42.0),
  },
};

const container = document.getElementById('canvas-container');

// 1. Scene & Deep Nocturnal Midnight Void Atmosphere
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030818);

// 2. Wide-Angle Perspective Camera (FOV 62 matches CANONICAL_CAM)
const camera = new THREE.PerspectiveCamera(
  CANONICAL_CAM.fov,
  window.innerWidth / window.innerHeight,
  0.5,
  650
);
camera.position.copy(VANTAGES.painting.position);

const loaderStatus = document.getElementById('loader-status');

function showFatalError(messageKey) {
  document.getElementById('loading-screen')?.classList.add('failed');
  if (loaderStatus) loaderStatus.textContent = t(messageKey);
}

// 3. WebGLRenderer (NoToneMapping preserves 100% authentic colors from the reference video)
// No MSAA: the scene is rendered into the composer's offscreen targets, so canvas antialiasing only costs memory.
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    antialias: false,
    powerPreference: 'high-performance',
  });
} catch (error) {
  showFatalError('error.webgl');
  throw error;
}
renderer.toneMapping = THREE.NoToneMapping;
container.appendChild(renderer.domElement);

// 4. Subtle High-Threshold Post-Processing Bloom for Stars, Moon & Glowing Lanterns
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const BASE_BLOOM_STRENGTH = 0.14;
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  BASE_BLOOM_STRENGTH,
  0.4,
  0.88
);
composer.addPass(bloomPass);

// 5. OrbitControls for Effortless 3D Drag, Zoom, Pan & Close-up Inspection
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(VANTAGES.painting.target);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.rotateSpeed = 0.78;
controls.zoomSpeed = 1.15;
controls.panSpeed = 0.85;
controls.minDistance = 1.5;
controls.maxDistance = 88.0;
// Must stay wide enough for the upward-looking vantages (village and moon look up by about 25 degrees)
controls.maxPolarAngle = Math.PI * 0.66;
controls.update();

// Strict 3D Interior Containment so the camera NEVER penetrates outside the 3D particle dome,
// while keeping CANONICAL_CAM (pos Z=52, target Z=-35) 100% inside the safe zone!
function clampTarget(target) {
  // Bounds are wide enough to contain every vantage and landmark, so flights never snap on arrival
  target.x = THREE.MathUtils.clamp(target.x, -70.0, 70.0);
  target.z = THREE.MathUtils.clamp(target.z, -50.0, 70.0);
  const tGround = getValleyGroundY(target.x, target.z);
  target.y = Math.max(tGround - 3.0, Math.min(45.0, target.y));
}

function clampPosition(position) {
  // Keep camera position strictly inside the 360° mountain & sky dome shell (centered at X=0, Z=19, rx=52, rz=37)
  const cx = position.x;
  const cz = position.z - 19.0;
  const cRad = Math.hypot(cx / 52.0, cz / 37.0);
  if (cRad > 1.0) {
    position.x = cx / cRad;
    position.z = 19.0 + cz / cRad;
  }

  const minCamY = getValleyGroundY(position.x, position.z) + 1.4;
  position.y = Math.max(minCamY, Math.min(30.0, position.y));
}

let world = null;
let transitionState = null;
let flowSpeed = 1.0;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ============================================================================
// 自動巡播 (AUTO TOUR) ENGINE — Cycles smoothly through all 6 3D Vantages
// ============================================================================
const TOUR_SEQUENCE = ['painting', 'village', 'cypress', 'aerial', 'vortex', 'moon'];
let autoTourEnabled = !reducedMotion;
let currentTourIndex = 0;
let tourDwellStartTime = performance.now();
const TOUR_DWELL_MS = 5200; // Wall-clock ms spent gliding at each vantage before flying to next

const statParticles = document.getElementById('stat-particles');
const statVantage = document.getElementById('stat-vantage');
const btnAutoOrbit = document.getElementById('btn-auto-orbit');
const btnLang = document.getElementById('btn-lang');
const vantagePills = document.querySelectorAll('.vantage-pill');
let activeVantageKey = 'painting';
let freeViewActive = false;
let customVantageLabelKey = null;

function numberLocale() {
  return getLocale() === 'zh-Hant' ? 'zh-Hant' : 'en-US';
}

function refreshParticleCount() {
  if (statParticles && world) {
    statParticles.textContent = world.totalParticles.toLocaleString(numberLocale());
  }
}

function refreshVantageLabel() {
  if (!statVantage) return;
  if (customVantageLabelKey) {
    statVantage.textContent = t(customVantageLabelKey);
    return;
  }
  if (freeViewActive || !activeVantageKey) {
    statVantage.textContent = t('stat.freeView');
    return;
  }
  const preset = VANTAGES[activeVantageKey];
  statVantage.textContent = preset ? t(preset.labelKey) : t('stat.freeView');
}

function setAutoTourState(enabled, startImmediateTransition = false) {
  autoTourEnabled = enabled;
  btnAutoOrbit?.classList.toggle('active', autoTourEnabled);
  btnAutoOrbit?.setAttribute('aria-pressed', String(autoTourEnabled));
  tourDwellStartTime = performance.now();

  if (autoTourEnabled && startImmediateTransition) {
    currentTourIndex = (currentTourIndex + 1) % TOUR_SEQUENCE.length;
    transitionToVantage(TOUR_SEQUENCE[currentTourIndex], 2.2);
  }
}

function setActiveVantage(vantageKey, labelKey = null) {
  freeViewActive = !vantageKey;
  activeVantageKey = vantageKey;
  customVantageLabelKey = labelKey;
  refreshVantageLabel();
  vantagePills.forEach((btn) => {
    const active = btn.dataset.vantage === vantageKey;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));

    // Keep the active pill visible when the dock scrolls horizontally on narrow screens
    if (active) {
      const strip = btn.parentElement;
      const delta =
        btn.getBoundingClientRect().left -
        strip.getBoundingClientRect().left -
        (strip.clientWidth - btn.offsetWidth) / 2;
      strip.scrollBy({ left: delta, behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  });
}

function flyTo(position, target, durationMs) {
  // Flush leftover damping momentum so it cannot kick the camera after the flight lands
  controls.enableDamping = false;
  controls.update();
  controls.enableDamping = true;

  const endPos = position.clone();
  const endTarget = target.clone();
  clampPosition(endPos);
  clampTarget(endTarget);

  transitionState = {
    startPos: camera.position.clone(),
    startTarget: controls.target.clone(),
    endPos,
    endTarget,
    startTime: performance.now(),
    durationMs: reducedMotion ? 0 : durationMs,
  };
}

function transitionToVantage(vantageKey, duration = 1.4) {
  const preset = VANTAGES[vantageKey];
  if (!preset) return;

  const seqIdx = TOUR_SEQUENCE.indexOf(vantageKey);
  if (seqIdx !== -1) {
    currentTourIndex = seqIdx;
  }
  tourDwellStartTime = performance.now();

  flyTo(preset.position, preset.target, duration * 1000);
  setActiveVantage(vantageKey);
}

// Pause Auto Tour when user manually grabs/drags or scrolls the canvas
const viewAtStart = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
let userInteracting = false;

function markFreeView() {
  setActiveVantage(null);
}

controls.addEventListener('start', () => {
  // Grabbing mid-flight leaves the camera between two vantages
  if (transitionState) markFreeView();
  transitionState = null;
  if (autoTourEnabled) {
    setAutoTourState(false);
  }
  userInteracting = true;
  viewAtStart.position.copy(camera.position);
  viewAtStart.quaternion.copy(camera.quaternion);
});

controls.addEventListener('end', () => {
  userInteracting = false;
});

// A plain click leaves the view untouched, so only a real rotate, pan or zoom clears the vantage
controls.addEventListener('change', () => {
  if (!userInteracting) return;
  const moved = camera.position.distanceToSquared(viewAtStart.position) > 0.01;
  if (moved || camera.quaternion.angleTo(viewAtStart.quaternion) > 0.005) {
    userInteracting = false;
    markFreeView();
  }
});

// The vantages aim at points up to 87 units away. Orbiting that far out would push the camera through the
// dome, where containment drags it back and the rotation stutters. Dragging therefore pivots on a nearer
// point along the same view ray: the largest radius whose full horizontal orbit stays inside the dome.
const MAX_PIVOT_DISTANCE = 28.0;
const MIN_PIVOT_DISTANCE = 6.0;
const viewDir = new THREE.Vector3();

function orbitFitsInDome(distance) {
  const pivotX = camera.position.x + viewDir.x * distance;
  const pivotZ = camera.position.z + viewDir.z * distance;
  const radius = distance * Math.hypot(viewDir.x, viewDir.z);
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const x = pivotX + Math.cos(angle) * radius;
    const z = pivotZ + Math.sin(angle) * radius - 19.0;
    if (Math.hypot(x / 52.0, z / 37.0) > 1.0) return false;
  }
  return true;
}

function pullPivotCloser() {
  viewDir.subVectors(controls.target, camera.position);
  const current = viewDir.length();
  viewDir.normalize();

  let distance = Math.min(current, MAX_PIVOT_DISTANCE);
  while (distance > MIN_PIVOT_DISTANCE && !orbitFitsInDome(distance)) distance -= 1.0;
  if (distance < current) {
    controls.target.copy(camera.position).addScaledVector(viewDir, distance);
  }
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  // Rotation only: modified or right-button drags pan, whose speed depends on the pivot distance
  const rotates = e.pointerType === 'touch' || (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey);
  if (rotates) pullPivotCloser();
});

vantagePills.forEach((btn) => {
  btn.addEventListener('click', (e) => {
    // Manual preset click flies directly to that vantage and pauses auto-cycling so user can inspect it
    setAutoTourState(false);
    transitionToVantage(btn.dataset.vantage, 1.3);
    // Mouse clicks give focus back to the page so Space keeps toggling the tour
    if (e.detail > 0) btn.blur();
  });
});

const btnHelp = document.getElementById('btn-help');
const helpCard = document.getElementById('help-card');
const btnUiHide = document.getElementById('btn-ui-hide');
const btnUiShow = document.getElementById('btn-ui-show');
const btnDockToggle = document.getElementById('btn-dock-toggle');
const dockShell = document.getElementById('hud-dock-shell');

function setHelpOpen(open) {
  helpCard?.classList.toggle('collapsed', !open);
  btnHelp?.classList.toggle('active', open);
  btnHelp?.setAttribute('aria-expanded', String(open));
}

function toggleHelp() {
  if (document.body.classList.contains('ui-hidden')) return;
  setHelpOpen(helpCard?.classList.contains('collapsed'));
}

function syncDockToggleLabel() {
  const label = btnDockToggle?.querySelector('.dock-toggle-label');
  if (!label || !dockShell) return;
  label.textContent = dockShell.classList.contains('collapsed') ? t('btn.dockExpand') : t('btn.dockCollapse');
}

function setDockCollapsed(collapsed) {
  dockShell?.classList.toggle('collapsed', collapsed);
  btnDockToggle?.setAttribute('aria-expanded', String(!collapsed));
  document.getElementById('hud-dock')?.setAttribute('aria-hidden', String(collapsed));
  syncDockToggleLabel();
}

function toggleDock() {
  if (document.body.classList.contains('ui-hidden') || !dockShell) return;
  setDockCollapsed(!dockShell.classList.contains('collapsed'));
}

function setUiHidden(hidden) {
  document.body.classList.toggle('ui-hidden', hidden);
  if (btnUiShow) {
    btnUiShow.setAttribute('aria-hidden', String(!hidden));
    btnUiShow.tabIndex = hidden ? 0 : -1;
  }
  if (hidden) setHelpOpen(false);
}

function toggleUi() {
  setUiHidden(!document.body.classList.contains('ui-hidden'));
}

btnAutoOrbit?.addEventListener('click', (e) => {
  setAutoTourState(!autoTourEnabled, true);
  if (e.detail > 0) btnAutoOrbit.blur();
});

btnHelp?.addEventListener('click', (e) => {
  toggleHelp();
  if (e.detail > 0) btnHelp.blur();
});

btnLang?.addEventListener('click', (e) => {
  toggleLocale();
  refreshVantageLabel();
  refreshParticleCount();
  syncDockToggleLabel();
  if (e.detail > 0) btnLang.blur();
});

btnUiHide?.addEventListener('click', (e) => {
  setUiHidden(true);
  if (e.detail > 0) btnUiHide.blur();
});

btnUiShow?.addEventListener('click', (e) => {
  setUiHidden(false);
  if (e.detail > 0) btnUiShow.blur();
});

btnDockToggle?.addEventListener('click', (e) => {
  toggleDock();
  if (e.detail > 0) btnDockToggle.blur();
});

setAutoTourState(autoTourEnabled);
refreshVantageLabel();
syncDockToggleLabel();

const ctrlFlow = document.getElementById('ctrl-flow');
const valFlow = document.getElementById('val-flow');
const ctrlGlow = document.getElementById('ctrl-glow');
const valGlow = document.getElementById('val-glow');

function applyFlow() {
  if (!ctrlFlow) return;
  flowSpeed = parseFloat(ctrlFlow.value);
  if (valFlow) valFlow.textContent = `${flowSpeed.toFixed(2)}×`;
}

function applyGlow() {
  if (!ctrlGlow) return;
  const v = parseFloat(ctrlGlow.value);
  if (world) world.uniforms.uGlowScale.value = v;
  bloomPass.strength = BASE_BLOOM_STRENGTH * v;
  if (valGlow) valGlow.textContent = `${v.toFixed(2)}×`;
}

ctrlFlow?.addEventListener('input', applyFlow);
ctrlGlow?.addEventListener('input', applyGlow);
// The browser may restore slider positions on reload, so read them once up front
applyFlow();
applyGlow();

const DIGIT_VANTAGES = Object.fromEntries(TOUR_SEQUENCE.map((key, i) => [String(i + 1), key]));
const keyState = {};

function releaseAllKeys() {
  for (const code in keyState) keyState[code] = false;
}

window.addEventListener('keydown', (e) => {
  // Leave browser shortcuts (Ctrl+W, Ctrl+1, Alt+Left...) alone
  if (e.ctrlKey || e.metaKey || e.altKey) {
    releaseAllKeys();
    return;
  }
  const tag = e.target?.tagName;
  // Arrow keys on a focused slider adjust the slider, not the camera
  if (tag === 'INPUT' && e.code.startsWith('Arrow')) return;

  keyState[e.code] = true;
  if (e.code.startsWith('Arrow')) e.preventDefault();
  if (e.repeat) return;

  if (DIGIT_VANTAGES[e.key]) {
    setAutoTourState(false);
    transitionToVantage(DIGIT_VANTAGES[e.key]);
  } else if (e.code === 'Space' && tag !== 'BUTTON') {
    e.preventDefault();
    setAutoTourState(!autoTourEnabled, true);
  } else if (e.code === 'KeyH') {
    toggleHelp();
  } else if (e.code === 'KeyU') {
    toggleUi();
  } else if (e.code === 'KeyB') {
    toggleDock();
  } else if (e.code === 'Escape') {
    if (document.body.classList.contains('ui-hidden')) {
      setUiHidden(false);
    } else if (!helpCard?.classList.contains('collapsed')) {
      setHelpOpen(false);
    } else if (dockShell && !dockShell.classList.contains('collapsed')) {
      setDockCollapsed(true);
    }
  }
});

window.addEventListener('keyup', (e) => {
  keyState[e.code] = false;
});

// A key released while the window is unfocused never fires keyup
window.addEventListener('blur', releaseAllKeys);

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const interactionPlane = new THREE.Plane();
const planeNormal = new THREE.Vector3();
const intersectPoint = new THREE.Vector3();

function castPointerRay(e) {
  pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
}

renderer.domElement.addEventListener('pointermove', (e) => {
  // No swirl while dragging, so the particles hold still as the view rotates
  if (!world || e.buttons !== 0) return;
  camera.getWorldDirection(planeNormal).negate();
  interactionPlane.setFromNormalAndCoplanarPoint(planeNormal, controls.target);

  castPointerRay(e);
  if (raycaster.ray.intersectPlane(interactionPlane, intersectPoint)) {
    world.uniforms.uPointerWorld.value.lerp(intersectPoint, 0.35);
    world.uniforms.uPointerActive.value = Math.min(1.0, world.uniforms.uPointerActive.value + 0.18);
  }
});

const STAR_LABEL_KEYS = {
  'Crescent Moon': 'landmark.moon',
  'Venus (Morning Star)': 'landmark.venus',
  'Central Vortex Star': 'landmark.centralStar',
  'Upper Swirl Star': 'landmark.upperSwirl',
  'Upper West Star': 'landmark.upperWest',
  'Western Wave Star': 'landmark.westernWave',
  'Horizon West Star': 'landmark.horizonWest',
  'Far West Star': 'landmark.farWest',
  'Zenith West Star': 'landmark.zenithWest',
  'Zenith East Star': 'landmark.zenithEast',
};

const LANDMARKS_3D = [
  { labelKey: 'landmark.moon', pos: new THREE.Vector3(MOON_CENTER.x, MOON_CENTER.y, MOON_CENTER.z), offset: new THREE.Vector3(-10, -5, 22) },
  { labelKey: 'landmark.vortex', pos: new THREE.Vector3(-4.0, 14.0, -45.0), offset: new THREE.Vector3(0, -2, 24) },
  { labelKey: 'landmark.cypress', pos: new THREE.Vector3(-7.5, -6.0, 21.0), offset: new THREE.Vector3(8, 0, 14) },
  { labelKey: 'landmark.church', pos: new THREE.Vector3(2.2, -18.0, -2.0), offset: new THREE.Vector3(6, 2, 14) },
  { labelKey: 'landmark.cottages', pos: new THREE.Vector3(5.5, -19.0, 15.5), offset: new THREE.Vector3(-5, 3, 10) },
  ...STAR_CATALOG.filter((s) => !s.isMoon).map((s) => ({
    labelKey: STAR_LABEL_KEYS[s.name] || 'stat.freeView',
    pos: new THREE.Vector3(s.x, s.y, s.z),
    offset: new THREE.Vector3(0, 0, Math.max(14, s.r * 2.0)),
  })),
];

const MAX_FOCUS_ANGLE = 0.35; // radians; double-clicks farther than this from every landmark do nothing
const toLandmark = new THREE.Vector3();

renderer.domElement.addEventListener('dblclick', (e) => {
  castPointerRay(e);

  // Compare view angles rather than ray distance, which would favour near or behind-camera landmarks
  let bestLandmark = null;
  let bestAngle = MAX_FOCUS_ANGLE;

  for (const lm of LANDMARKS_3D) {
    const angle = raycaster.ray.direction.angleTo(toLandmark.subVectors(lm.pos, raycaster.ray.origin));
    if (angle < bestAngle) {
      bestAngle = angle;
      bestLandmark = lm;
    }
  }

  if (bestLandmark) {
    setAutoTourState(false);
    flyTo(bestLandmark.pos.clone().add(bestLandmark.offset), bestLandmark.pos, 1200);
    setActiveVantage(null, bestLandmark.labelKey);
  }
});

// ============================================================================
// Viewport & adaptive resolution
// ============================================================================
const REFERENCE_FOCAL = 800 / Math.tan(THREE.MathUtils.degToRad(CANONICAL_CAM.fov / 2));
const MIN_QUALITY = 0.6;
let qualityScale = 1.0;

function applyViewport() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const aspect = w / h;
  const halfTan = Math.tan(THREE.MathUtils.degToRad(CANONICAL_CAM.fov / 2));

  // Widen the vertical FOV on portrait screens so the composition is not cropped to a thin slice
  camera.fov = aspect < 1.1
    ? Math.min(80, THREE.MathUtils.radToDeg(2 * Math.atan((halfTan * 1.1) / aspect)))
    : CANONICAL_CAM.fov;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();

  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2) * qualityScale;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(w, h);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(w, h);

  if (world) {
    // Particle size follows the projected focal length so coverage stays the same on any screen
    const focal = h / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    world.uniforms.uPointScale.value = pixelRatio * THREE.MathUtils.clamp(focal / REFERENCE_FOCAL, 0.6, 2.2);
  }
}

window.addEventListener('resize', applyViewport);
applyViewport();

let sampledFrames = 0;
let sampledTime = 0;
let fastWindows = 0;
let upgradeBlocked = false;
let justUpgraded = false;

// Lowers the render resolution when the GPU cannot keep up, and restores it when there is headroom
function trackPerformance(rawDt) {
  if (rawDt > 0.5) return; // tab switches and one-off stalls
  sampledFrames++;
  sampledTime += rawDt;
  if (sampledTime < 2.0) return;

  const frameMs = (sampledTime / sampledFrames) * 1000;
  sampledFrames = 0;
  sampledTime = 0;

  if (frameMs > 28 && qualityScale > MIN_QUALITY) {
    if (justUpgraded) upgradeBlocked = true; // avoid bouncing between two levels
    justUpgraded = false;
    fastWindows = 0;
    qualityScale = Math.max(MIN_QUALITY, qualityScale - 0.2);
    applyViewport();
  } else if (frameMs < 18 && qualityScale < 1.0 && !upgradeBlocked) {
    if (++fastWindows >= 4) {
      fastWindows = 0;
      justUpgraded = true;
      qualityScale = Math.min(1.0, qualityScale + 0.2);
      applyViewport();
    }
  } else {
    fastWindows = 0;
  }
}

// Particle buffers are released from CPU memory after upload, so a lost context needs a fresh build
renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
renderer.domElement.addEventListener('webglcontextrestored', () => window.location.reload());

const clock = new THREE.Clock();
const forwardVec = new THREE.Vector3();
const rightVec = new THREE.Vector3();
const moveVec = new THREE.Vector3();
const nextPos = new THREE.Vector3();
const glideOffset = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

function axis(positive, negative) {
  const isDown = (codes) => codes.some((code) => keyState[code]);
  return Number(isDown(positive)) - Number(isDown(negative));
}

function applyKeyboardFlight(dt) {
  const forward = axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']);
  const strafe = axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']);
  const lift = axis(['KeyE'], ['KeyQ']);
  if (!forward && !strafe && !lift) return;

  transitionState = null;
  if (autoTourEnabled) setAutoTourState(false);

  camera.getWorldDirection(forwardVec);
  rightVec.crossVectors(forwardVec, camera.up).normalize();
  moveVec.set(0, 0, 0).addScaledVector(forwardVec, forward).addScaledVector(rightVec, strafe);
  if (moveVec.lengthSq() > 1) moveVec.normalize();
  moveVec.y += lift * 0.75;

  const speed = (keyState['ShiftLeft'] || keyState['ShiftRight'] ? 42.0 : 20.0) * dt;
  nextPos.copy(camera.position).addScaledVector(moveVec, speed);
  clampPosition(nextPos);

  // Move the target by the distance actually travelled so the view does not rotate at the boundary
  controls.target.add(nextPos).sub(camera.position);
  camera.position.copy(nextPos);

  setActiveVantage(null, 'stat.freeFlight');
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function animate() {
  requestAnimationFrame(animate);

  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.1);
  const elapsed = clock.elapsedTime;

  if (world) {
    trackPerformance(rawDt);
    world.uniforms.uTime.value = elapsed;
    // Integrated separately so changing the flow speed never jumps the animation phase
    world.uniforms.uFlowTime.value += dt * flowSpeed;
    world.uniforms.uPointerActive.value = Math.max(0.0, world.uniforms.uPointerActive.value - dt * 0.8);
  }

  applyKeyboardFlight(dt);

  if (transitionState) {
    const { startPos, startTarget, endPos, endTarget, startTime, durationMs } = transitionState;
    const t = durationMs > 0 ? Math.min(1.0, (performance.now() - startTime) / durationMs) : 1.0;
    const k = easeInOutCubic(t);

    camera.position.lerpVectors(startPos, endPos, k);
    controls.target.lerpVectors(startTarget, endTarget, k);
    // The straight path between two vantages can cross a hillside
    camera.position.y = Math.max(camera.position.y, getValleyGroundY(camera.position.x, camera.position.z) + 1.4);
    camera.lookAt(controls.target);

    if (t >= 1.0) {
      transitionState = null;
      tourDwellStartTime = performance.now();
    }
  } else {
    if (autoTourEnabled && world) {
      // Gentle cinematic 3D parallax glide while dwelling at current vantage
      glideOffset.copy(camera.position).sub(controls.target);
      glideOffset.applyAxisAngle(UP, Math.sin(elapsed * 0.35) * dt * 0.085);
      glideOffset.y += Math.sin(elapsed * 0.5) * dt * 0.65;
      camera.position.copy(controls.target).add(glideOffset);

      // Advance to the next 3D vantage in TOUR_SEQUENCE after TOUR_DWELL_MS wall-clock ms
      if (performance.now() - tourDwellStartTime >= TOUR_DWELL_MS) {
        currentTourIndex = (currentTourIndex + 1) % TOUR_SEQUENCE.length;
        transitionToVantage(TOUR_SEQUENCE[currentTourIndex], 2.2);
      }
    }
    controls.update();

    // Prevent camera from ever dipping underneath the terrain or penetrating outside the 3D dome
    clampTarget(controls.target);
    clampPosition(camera.position);
    camera.lookAt(controls.target);
  }

  composer.render();
}

// Build the particle world, then fade out the loading screen
buildStarryNightWorld(scene, (messageKey) => {
  if (loaderStatus) loaderStatus.textContent = t(messageKey);
})
  .then((builtWorld) => {
    world = builtWorld;
    applyGlow();
    applyViewport();
    tourDwellStartTime = performance.now();
    refreshParticleCount();
    const loader = document.getElementById('loading-screen');
    if (loader) {
      setTimeout(() => loader.classList.add('hidden'), 250);
    }
  })
  .catch((error) => {
    console.error(error);
    showFatalError('error.load');
  });

animate();
