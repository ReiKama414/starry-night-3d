import * as THREE from 'three';
import {
  IMPASTO_VERTEX_SHADER,
  IMPASTO_FRAGMENT_SHADER,
  TRAIL_VERTEX_SHADER,
  TRAIL_FRAGMENT_SHADER,
} from './shaders.js';

// Canonical 0:11 Hilltop Reveal Camera Basis (FOV 62, Aspect 16:9)
export const CANONICAL_CAM = {
  pos: new THREE.Vector3(0.0, -6.0, 52.0),
  target: new THREE.Vector3(0.0, -2.0, -35.0),
  fov: 62.0,
  aspect: 16.0 / 9.0,
};

const camForward = new THREE.Vector3()
  .subVectors(CANONICAL_CAM.target, CANONICAL_CAM.pos)
  .normalize();
const camRight = new THREE.Vector3()
  .crossVectors(camForward, new THREE.Vector3(0, 1, 0))
  .normalize();
const camUp = new THREE.Vector3().crossVectors(camRight, camForward).normalize();
const tanHalfFov = Math.tan((CANONICAL_CAM.fov * 0.5 * Math.PI) / 180.0);
const SX = CANONICAL_CAM.aspect * tanHalfFov; // 1.0682
const ALPHA_EDGE = Math.atan(SX); // 0.8184 rad (46.89 deg) at u=0 and u=1

export function unprojectUV(u, v, depthAlongForward) {
  const ndcX = u * 2.0 - 1.0;
  const ndcY = 1.0 - v * 2.0;
  const rx = ndcX * SX;
  const ry = ndcY * tanHalfFov;

  const px =
    CANONICAL_CAM.pos.x +
    (camForward.x + camRight.x * rx + camUp.x * ry) * depthAlongForward;
  const py =
    CANONICAL_CAM.pos.y +
    (camForward.y + camRight.y * rx + camUp.y * ry) * depthAlongForward;
  const pz =
    CANONICAL_CAM.pos.z +
    (camForward.z + camRight.z * rx + camUp.z * ry) * depthAlongForward;
  return [px, py, pz];
}

export function projectWorldToUV(px, py, pz) {
  const dx = px - CANONICAL_CAM.pos.x;
  const dy = py - CANONICAL_CAM.pos.y;
  const dz = pz - CANONICAL_CAM.pos.z;

  const depth = dx * camForward.x + dy * camForward.y + dz * camForward.z;
  if (depth <= 0.1) return [-1, -1, depth];

  const rightProj = (dx * camRight.x + dy * camRight.y + dz * camRight.z) / depth;
  const upProj = (dx * camUp.x + dy * camUp.y + dz * camUp.z) / depth;

  const ndcX = rightProj / SX;
  const ndcY = upProj / tanHalfFov;

  const u = (ndcX + 1.0) * 0.5;
  const v = (1.0 - ndcY) * 0.5;
  return [u, v, depth];
}

// Smooth C0 mirror-wrapping helper
function mirrorWrap(val, minVal = 0.01, maxVal = 0.99) {
  const span = maxVal - minVal;
  if (span <= 0.0001) return minVal;
  const norm = (val - minVal) / span;
  const period2 = ((norm % 2.0) + 2.0) % 2.0;
  const tri = period2 <= 1.0 ? period2 : 2.0 - period2;
  return minVal + tri * span;
}

// Horizon skyline curve in UV space
function getHorizonV(u) {
  const uClamped = mirrorWrap(u, 0.01, 0.99);
  return (
    0.532 -
    0.046 * Math.exp(-Math.pow((uClamped - 0.54) / 0.045, 2.0)) -
    0.066 * Math.exp(-Math.pow((uClamped - 0.85) / 0.14, 2.0))
  );
}

// Unified 3D Distance Field d(u, v) for the front canonical frustum u in [0, 1]
function getUnifiedVaultDistance(u, v) {
  const uClamped = Math.max(0.0, Math.min(1.0, u));
  const uDist = Math.abs(uClamped - 0.5) * 2.0;
  const flankCurve = 18.0 * Math.pow(uDist, 1.65);
  const hV = getHorizonV(u);

  if (v <= hV) {
    const skyT = (hV - v) / 0.55;
    const zenithArch = 12.0 * Math.pow(Math.max(0.0, skyT), 1.5);
    return 88.0 - flankCurve - zenithArch;
  } else {
    const botV = 0.74 + 0.16 * Math.pow(uDist, 1.4);
    const slopeFrac = Math.min(1.2, (v - hV) / Math.max(0.05, botV - hV));
    return 88.0 - flankCurve - slopeFrac * 22.0;
  }
}

// ============================================================================
// SEAMLESS C1-CONTINUOUS 360° PANORAMIC UNPROJECTION
// Maps any 360° azimuth angle alpha in [-PI, +PI] and vertical coordinate v
// onto ONE single, watertight 3D Sky & Mountain Vault!
// - For |alpha| <= ALPHA_EDGE (u in [0, 1]), it is 100% identical to unprojectUV(u, v, d)!
// - Across |alpha| = ALPHA_EDGE (right next to the Moon & left clouds), position,
//   tangent, texture UV, and particle density are 100% continuous with ZERO seam!
// ============================================================================
function alphaToContinuousU(alpha) {
  const absA = Math.abs(alpha);
  if (absA <= ALPHA_EDGE) {
    return 0.5 + 0.5 * (Math.tan(alpha) / SX);
  }
  // Derivative d/d(alpha) of 0.5*tan(alpha)/SX at ALPHA_EDGE is 0.5*(1+SX^2)/SX = 1.0021
  const extra = (absA - ALPHA_EDGE) * 1.0021;
  return alpha > 0 ? 1.0 + extra : 0.0 - extra;
}

function unprojectPanoramic360(alpha, v, radialRelief = 0.0) {
  const absA = Math.abs(alpha);
  const uCont = alphaToContinuousU(alpha);
  const uClamped = Math.max(0.0, Math.min(1.0, uCont));

  // For v < 0.05 (above the top edge of the 0:11 frame), we evaluate the base rim at vRim = max(v, 0.05)
  // and arch smoothly inward over a closed 3D hemispherical zenith dome to (0, +68, +12)!
  const vRim = Math.max(0.05, v);
  const dBase = getUnifiedVaultDistance(uClamped, vRim) + radialRelief;

  let px, py, pz;
  if (absA <= ALPHA_EDGE) {
    [px, py, pz] = unprojectUV(uClamped, vRim, dBase);
  } else {
    const cosEdge = Math.cos(ALPHA_EDGE);
    const dHorizEdge = dBase / cosEdge;

    const sideProgress = (absA - ALPHA_EDGE) / (Math.PI - ALPHA_EDGE);
    const smoothS = sideProgress * sideProgress * (3.0 - 2.0 * sideProgress);
    const dHoriz = dHorizEdge * (1.0 - 0.34 * smoothS);

    const ndcY = 1.0 - vRim * 2.0;
    const ry = ndcY * tanHalfFov;
    const sinA = Math.sin(alpha);
    const cosA = Math.cos(alpha);

    px =
      CANONICAL_CAM.pos.x +
      camRight.x * (dHoriz * sinA) +
      camForward.x * (dHoriz * cosA) +
      camUp.x * (ry * dBase);
    py =
      CANONICAL_CAM.pos.y +
      camRight.y * (dHoriz * sinA) +
      camForward.y * (dHoriz * cosA) +
      camUp.y * (ry * dBase);
    pz =
      CANONICAL_CAM.pos.z +
      camRight.z * (dHoriz * sinA) +
      camForward.z * (dHoriz * cosA) +
      camUp.z * (ry * dBase);
  }

  // Close the overhead 3D Sky Zenith Dome smoothly for v < 0.05 all the way to the Zenith Pole (v = -0.95)!
  if (v < 0.05) {
    const zT = Math.min(1.0, (0.05 - v) / 1.0); // 0 at v=0.05 rim, 1 at v=-0.95 overhead zenith pole
    const arcAng = zT * Math.PI * 0.5;
    const cosArc = Math.cos(arcAng);
    const sinArc = Math.sin(arcAng);

    const zenX = 0.0;
    const zenY = 68.0 + radialRelief * 0.6;
    const zenZ = 12.0;

    px = zenX + (px - zenX) * cosArc;
    pz = zenZ + (pz - zenZ) * cosArc;
    py = py + (zenY - py) * sinArc;
  }

  return [px, py, pz];
}

const CELESTIAL_UV_CENTERS = [
  { name: 'Crescent Moon', u: 1430 / 1920, v: 155 / 1080, ru: 210 / 1920, rv: 210 / 1080, isMoon: true },
  { name: 'Venus (Morning Star)', u: 655 / 1920, v: 490 / 1080, ru: 115 / 1920, rv: 115 / 1080 },
  { name: 'Central Vortex Star', u: 1080 / 1920, v: 225 / 1080, ru: 90 / 1920, rv: 90 / 1080 },
  { name: 'Upper Swirl Star', u: 825 / 1920, v: 118 / 1080, ru: 90 / 1920, rv: 90 / 1080 },
  { name: 'Upper West Star', u: 420 / 1920, v: 48 / 1080, ru: 105 / 1920, rv: 105 / 1080 },
  { name: 'Western Wave Star', u: 598 / 1920, v: 355 / 1080, ru: 72 / 1920, rv: 72 / 1080 },
  { name: 'Horizon West Star', u: 385 / 1920, v: 512 / 1080, ru: 70 / 1920, rv: 70 / 1080 },
  { name: 'Far West Star', u: 175 / 1920, v: 405 / 1080, ru: 70 / 1920, rv: 70 / 1080 },
  { name: 'Zenith West Star', u: 655 / 1920, v: 92 / 1080, ru: 60 / 1920, rv: 60 / 1080 },
  { name: 'Zenith East Star', u: 1145 / 1920, v: 42 / 1080, ru: 55 / 1920, rv: 55 / 1080 },
];

export const STAR_CATALOG = CELESTIAL_UV_CENTERS.map((c) => {
  const d = getUnifiedVaultDistance(c.u, c.v);
  const [x, y, z] = unprojectUV(c.u, c.v, d);
  return {
    name: c.name,
    x,
    y,
    z,
    r: c.isMoon ? 16.0 : 7.5,
    u: c.u,
    v: c.v,
    ru: c.ru,
    rv: c.rv,
    d,
    isMoon: !!c.isMoon,
  };
});

export const MOON_CENTER = STAR_CATALOG[0];

// Unified 3D Valley Bowl & Foreground Hill Heightfield
export function getValleyGroundY(x, z) {
  let y = -22.5;

  if (z > -2.0) {
    const t = Math.min(1.3, (z + 2.0) / 42.0);
    const leftHillBump = Math.exp(-Math.pow((x + 10.0) / 22.0, 2.0)) * 3.8;
    y += Math.pow(t, 1.18) * (7.2 + leftHillBump);
  } else {
    const t = Math.min(1.5, (-2.0 - z) / 22.0);
    y += Math.pow(t, 1.35) * 5.8;
  }

  if (Math.abs(x) > 20.0) {
    const st = Math.min(1.6, (Math.abs(x) - 20.0) / 38.0);
    y += Math.pow(st, 1.35) * 9.5;
  }

  y += 0.45 * Math.sin(x * 0.14 + z * 0.12) + 0.3 * Math.cos(x * 0.2 - z * 0.15);
  return y;
}

function loadImageData(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      resolve({
        width: img.width,
        height: img.height,
        data: ctx.getImageData(0, 0, img.width, img.height).data,
      });
    };
    img.onerror = () => reject(new Error(`Failed to load texture: ${url}`));
    img.src = url;
  });
}

function sampleRGB(imgObj, u, v) {
  const wu = mirrorWrap(u, 0.005, 0.995);
  const wv = mirrorWrap(v, 0.005, 0.995);
  const x = Math.max(0, Math.min(imgObj.width - 1, Math.floor(wu * imgObj.width)));
  const y = Math.max(0, Math.min(imgObj.height - 1, Math.floor(wv * imgObj.height)));
  const idx = (y * imgObj.width + x) * 4;
  return [
    imgObj.data[idx] / 255.0,
    imgObj.data[idx + 1] / 255.0,
    imgObj.data[idx + 2] / 255.0,
    imgObj.data[idx + 3] / 255.0,
  ];
}

function sampleRawRGBA(imgObj, u, v) {
  const x = Math.max(0, Math.min(imgObj.width - 1, Math.floor(u * imgObj.width)));
  const y = Math.max(0, Math.min(imgObj.height - 1, Math.floor(v * imgObj.height)));
  const idx = (y * imgObj.width + x) * 4;
  return [
    imgObj.data[idx] / 255.0,
    imgObj.data[idx + 1] / 255.0,
    imgObj.data[idx + 2] / 255.0,
    imgObj.data[idx + 3] / 255.0,
  ];
}

function sampleBrushTangent(imgObj, u, v) {
  const du = 2.0 / imgObj.width;
  const dv = 2.0 / imgObj.height;
  const cR = sampleRGB(imgObj, u + du, v);
  const cL = sampleRGB(imgObj, u - du, v);
  const cD = sampleRGB(imgObj, u, v + dv);
  const cU = sampleRGB(imgObj, u, v - dv);

  const lumR = 0.299 * cR[0] + 0.587 * cR[1] + 0.114 * cR[2];
  const lumL = 0.299 * cL[0] + 0.587 * cL[1] + 0.114 * cL[2];
  const lumD = 0.299 * cD[0] + 0.587 * cD[1] + 0.114 * cD[2];
  const lumU = 0.299 * cU[0] + 0.587 * cU[1] + 0.114 * cU[2];

  const gx = lumR - lumL;
  const gy = lumD - lumU;
  let tx = -gy;
  let ty = -gx;
  const len = Math.hypot(tx, ty);
  if (len < 0.005) {
    return [1.0, 0.15, 0.0];
  }
  return [tx / len, ty / len, 0.0];
}

// Frees the CPU copy once the GPU owns the data (about 120 MB across all particle buffers)
function staticAttribute(array, itemSize, normalized = false) {
  const attribute = new THREE.BufferAttribute(array, itemSize, normalized);
  attribute.onUpload(function () {
    this.array = null;
  });
  return attribute;
}

const CHUNK_SIZE = 32.0;
// Covers the furthest a particle travels from its rest position (flow, sway and pointer swirl) plus its sprite
const CHUNK_MARGIN = 5.0;

// Reorders the particles so that neighbours are contiguous, then splits them into one geometry per
// grid cell. All chunks share the same GPU buffers; three.js skips the cells outside the view and
// draws the rest front to back. Must run before the first upload releases the CPU arrays.
function buildSpatialChunks(attributes) {
  const positions = attributes.position.array;
  const count = attributes.position.count;
  const cellOf = new Uint32Array(count);
  const cells = new Map();

  for (let i = 0; i < count; i++) {
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    const key =
      (Math.floor(x / CHUNK_SIZE) + 512) +
      (Math.floor(y / CHUNK_SIZE) + 512) * 1024 +
      (Math.floor(z / CHUNK_SIZE) + 512) * 1048576;
    let cell = cells.get(key);
    if (!cell) {
      cell = { id: cells.size, count: 0, start: 0, box: new THREE.Box3() };
      cells.set(key, cell);
    }
    cell.count++;
    cellOf[i] = cell.id;
    cell.box.min.set(Math.min(cell.box.min.x, x), Math.min(cell.box.min.y, y), Math.min(cell.box.min.z, z));
    cell.box.max.set(Math.max(cell.box.max.x, x), Math.max(cell.box.max.y, y), Math.max(cell.box.max.z, z));
  }

  const list = [...cells.values()];
  let start = 0;
  for (const cell of list) {
    cell.start = start;
    start += cell.count;
  }

  const cursor = list.map((cell) => cell.start);
  const destination = new Uint32Array(count);
  for (let i = 0; i < count; i++) destination[i] = cursor[cellOf[i]]++;

  for (const attribute of Object.values(attributes)) {
    const { array, itemSize } = attribute;
    const sorted = new array.constructor(array.length);
    for (let i = 0; i < count; i++) {
      const from = i * itemSize;
      const to = destination[i] * itemSize;
      for (let k = 0; k < itemSize; k++) sorted[to + k] = array[from + k];
    }
    attribute.array = sorted;
  }

  return list.map((cell) => {
    const geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
    geometry.setDrawRange(cell.start, cell.count);
    geometry.boundingSphere = cell.box.getBoundingSphere(new THREE.Sphere());
    geometry.boundingSphere.radius += CHUNK_MARGIN;
    return geometry;
  });
}

// Preset bounds: three.js would otherwise compute them from the CPU arrays released after upload
const WORLD_BOUNDS = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 160);

// Hands control back to the browser so the loading screen can repaint between heavy build steps
const yieldToBrowser = () => new Promise((resolve) => setTimeout(resolve, 30));

export async function buildStarryNightWorld(scene, onProgress = () => {}) {
  const base = import.meta.env.BASE_URL;
  onProgress('progress.textures');
  const [ref11Img, valleyImg, cypressImg] = await Promise.all([
    loadImageData(`${base}world_ref11.png`),
    loadImageData(`${base}valley_floor_atlas.png`),
    loadImageData(`${base}cypress_atlas.png`),
  ]);

  async function step(messageKey) {
    onProgress(messageKey);
    await yieldToBrowser();
  }

  // 360° Painterly Backdrop Sphere (inside the particle dome's outer shell so any sub-pixel gap is rich Prussian/Cobalt impasto)
  const skyDomeGeo = new THREE.SphereGeometry(148, 64, 48);
  const skyDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos - vec3(0.0, -8.0, 12.0));
        float elev = dir.y;
        float az = atan(dir.x, -dir.z);

        float w1 = sin(az * 5.0 + elev * 11.0 + sin(az * 3.0) * 2.2) * 0.5 + 0.5;
        float w2 = cos(az * 13.0 - elev * 19.0 + w1 * 3.14) * 0.5 + 0.5;
        float brushGrain = sin(az * 90.0 + w1 * 12.0) * cos(elev * 80.0 - w2 * 10.0) * 0.5 + 0.5;

        vec3 prussian = vec3(0.03, 0.09, 0.26);
        vec3 cobalt = vec3(0.09, 0.24, 0.56);
        vec3 turquoise = vec3(0.20, 0.50, 0.68);
        vec3 warmGold = vec3(0.75, 0.62, 0.24);

        vec3 skyCol = mix(prussian, cobalt, w1);
        skyCol = mix(skyCol, turquoise, pow(w2, 2.0) * 0.65);
        skyCol = mix(skyCol, warmGold, pow(w1 * w2, 3.5) * 0.55);
        skyCol *= (0.85 + 0.3 * brushGrain);

        vec3 mtnBlue = mix(vec3(0.04, 0.11, 0.30), vec3(0.10, 0.26, 0.52), w2);
        vec3 emberGlow = vec3(0.70, 0.35, 0.06) * pow(w1 * w2, 3.0);
        vec3 meadowGreen = mix(vec3(0.10, 0.28, 0.12), vec3(0.22, 0.44, 0.18), w1);

        vec3 groundCol = mix(meadowGreen, mtnBlue + emberGlow, smoothstep(-0.32, -0.02, elev));
        vec3 finalBg = mix(groundCol, skyCol, smoothstep(-0.02, 0.14, elev));
        gl_FragColor = vec4(finalBg, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
  // Drawn after the particles so the depth test skips shading every pixel they already cover
  skyDome.renderOrder = 1;
  scene.add(skyDome);

  // 2,000,000 Volumetric Impasto-Voxel Particles + 200,000 Flowing Stream Trails = 2,200,000 Total Particles!
  const IMPASTO_COUNT = 2000000;
  const TRAIL_COUNT = 200000;

  const positions = new Float32Array(IMPASTO_COUNT * 3);
  const colors = new Uint8Array(IMPASTO_COUNT * 3); // 8-bit matches the source textures
  const flows = new Float32Array(IMPASTO_COUNT * 3);
  const params = new Float32Array(IMPASTO_COUNT * 4);
  const pivots = new Float32Array(IMPASTO_COUNT * 3);

  const skyStreamSamples = [];
  let ptr = 0;

  function addParticle(px, py, pz, col, fx, fy, fz, size, phase, region, alpha, pivX, pivY, pivZ) {
    if (ptr >= IMPASTO_COUNT) return;
    const i3 = ptr * 3;
    const i4 = ptr * 4;

    positions[i3] = px;
    positions[i3 + 1] = py;
    positions[i3 + 2] = pz;

    const jitter = (Math.random() - 0.5) * 0.022;
    colors[i3] = Math.round(Math.max(0, Math.min(1, col[0] + jitter)) * 255);
    colors[i3 + 1] = Math.round(Math.max(0, Math.min(1, col[1] + jitter)) * 255);
    colors[i3 + 2] = Math.round(Math.max(0, Math.min(1, col[2] + jitter)) * 255);

    flows[i3] = fx;
    flows[i3 + 1] = fy;
    flows[i3 + 2] = fz;

    params[i4] = size;
    params[i4 + 1] = phase;
    params[i4 + 2] = region;
    params[i4 + 3] = alpha;

    pivots[i3] = pivX;
    pivots[i3 + 1] = pivY;
    pivots[i3 + 2] = pivZ;

    ptr++;
  }

  // ============================================================================
  // 1. CLOSED 360° PLANETARIUM SKY VAULT, ZENITH DOME, SWIRLS, STARS & MOON (1,010,000)
  // Parameterized by 360° azimuth alpha in [-PI, +PI] and v from hV all the way up
  // to the overhead Zenith Pole (v = -0.95) -> ZERO open top sky & ZERO V-notch!
  // ============================================================================
  await step('progress.sky');
  const SKY_COUNT = 1010000;
  for (let i = 0; i < SKY_COUNT; i++) {
    let alpha, v;
    if (i < 420000) {
      // High-density front canonical sector (u in [0, 1], v in [0, hV])
      const u = Math.random();
      alpha = Math.atan((u * 2.0 - 1.0) * SX);
      const hV = getHorizonV(u) + 0.028;
      v = Math.random() * hV;
    } else if (i < 770000) {
      // Seamless 360° side & back sky wall (v in [0, hV])
      const isRightSide = i % 2 === 0;
      const sideSpan = Math.PI - ALPHA_EDGE;
      const tSide = Math.pow(Math.random(), 0.88);
      alpha = isRightSide
        ? ALPHA_EDGE + tSide * sideSpan
        : -ALPHA_EDGE - tSide * sideSpan;
      const uCont = alphaToContinuousU(alpha);
      const hV = getHorizonV(uCont) + 0.028;
      v = Math.random() * hV;
    } else {
      // Full 360° Closed Overhead Zenith Dome Cap (v in [-0.95, +0.06] across ALL alpha in [-PI, +PI]!)
      alpha = (Math.random() * 2.0 - 1.0) * Math.PI;
      // Area-weighted sampling (sqrt) so density is uniform from rim (v=0.06) up to zenith pole (v=-0.95)
      const rimBias = 1.0 - Math.sqrt(Math.random());
      v = 0.06 - rimBias * 1.01;
    }

    const uCont = alphaToContinuousU(alpha);
    const uSample = mirrorWrap(uCont, 0.01, 0.99);
    const hVSample = getHorizonV(uSample);
    const vSample = mirrorWrap(v, 0.01, hVSample);

    const col = sampleRGB(ref11Img, uSample, vSample);
    const lum = 0.299 * col[0] + 0.587 * col[1] + 0.114 * col[2];
    const [tx, ty] = sampleBrushTangent(ref11Img, uSample, vSample);

    // Check if (uSample, vSample) falls inside the Moon or any of the 10 Stars
    let matchedStar = null;
    let starNormDist = 1.0;
    if (v >= -0.35 && v <= hVSample) {
      for (let s = 0; s < STAR_CATALOG.length; s++) {
        const st = STAR_CATALOG[s];
        const du = (uSample - st.u) / st.ru;
        const dv = (vSample - st.v) / st.rv;
        const nd = Math.hypot(du, dv);
        if (nd < 1.0) {
          matchedStar = st;
          starNormDist = nd;
          break;
        }
      }
    }

    if (matchedStar) {
      const bell = Math.pow(1.0 - starNormDist * starNormDist, 1.8);
      const protrude = bell * (matchedStar.isMoon ? 5.2 : 3.2);
      const thickJitter = (Math.random() - 0.5) * 3.5;
      const [px, py, pz] = unprojectPanoramic360(alpha, v, -protrude + thickJitter);

      const starAlphaOffset = (uSample - matchedStar.u) * 0.75;
      const [sx, sy, sz] = unprojectPanoramic360(alpha - starAlphaOffset, matchedStar.v, 0.0);

      const dx = px - sx;
      const dy = py - sy;
      const rLen = Math.hypot(dx, dy) || 1.0;

      addParticle(
        px,
        py,
        pz,
        col,
        -dy / rLen,
        dx / rLen,
        0.1,
        2.25 + Math.random() * 0.95,
        Math.random(),
        1.0,
        1.0,
        sx,
        sy,
        sz
      );

      if (i % 7 === 0) {
        skyStreamSamples.push({ x: px, y: py, z: pz, col, fx: -dy / rLen, fy: dx / rLen, fz: 0.1 });
      }
    } else {
      const horizonWeld = Math.min(1.0, Math.max(0.0, (hVSample - v) / 0.07));
      const swirlRelief = (lum - 0.35) * 5.2 * horizonWeld;
      const volumeLayer = (Math.random() - 0.5) * 4.6;
      const [px, py, pz] = unprojectPanoramic360(alpha, v, -swirlRelief + volumeLayer);

      const fx = Math.cos(alpha) * tx;
      const fz = -Math.sin(alpha) * tx;

      // Slightly larger point size on the high overhead zenith cap so it forms a 100% solid starry canopy
      const zenithSizeBoost = v < 0.0 ? 0.45 : 0.0;

      addParticle(
        px,
        py,
        pz,
        col,
        fx,
        ty,
        fz,
        2.3 + zenithSizeBoost + Math.random() * 1.05,
        Math.random(),
        0.0,
        1.0,
        px,
        py,
        pz
      );

      if (lum > 0.38 && i % 6 === 0) {
        skyStreamSamples.push({ x: px, y: py, z: pz, col, fx, fy: ty, fz });
      }
    }
  }

  // ============================================================================
  // 2. UNIFIED C1-CONTINUOUS 360° MOUNTAIN & FIERY FOOTHILL AMPHITHEATER (360,000)
  // Uses the EXACT same unprojectPanoramic360(alpha, v) along the entire 360° horizon
  // -> Welded seamlessly to the 360° sky above and the 360° valley floor below!
  // ============================================================================
  await step('progress.mountains');
  const MOUNTAIN_COUNT = 360000;
  for (let i = 0; i < MOUNTAIN_COUNT; i++) {
    let alpha;
    if (i < 195000) {
      const u = Math.random();
      alpha = Math.atan((u * 2.0 - 1.0) * SX);
    } else {
      const isRightSide = i % 2 === 0;
      const sideSpan = Math.PI - ALPHA_EDGE;
      const tSide = Math.pow(Math.random(), 0.85);
      alpha = isRightSide
        ? ALPHA_EDGE + tSide * sideSpan
        : -ALPHA_EDGE - tSide * sideSpan;
    }

    const uCont = alphaToContinuousU(alpha);
    const uSample = mirrorWrap(uCont, 0.01, 0.99);
    const topV = getHorizonV(uSample) - 0.018;
    const uDist = Math.abs(Math.max(0.0, Math.min(1.0, uCont)) - 0.5) * 2.0;
    const botV = 0.77 + 0.16 * Math.pow(uDist, 1.4);
    const v = topV + Math.random() * (botV - topV);

    const vSample = mirrorWrap(v, getHorizonV(uSample), 0.78);
    const col = sampleRGB(ref11Img, uSample, vSample);
    const [tx, ty] = sampleBrushTangent(ref11Img, uSample, vSample);

    const relief = (Math.random() - 0.5) * 4.4;
    const [px, py, pz] = unprojectPanoramic360(alpha, v, relief);
    const isGlowingEmber = col[0] > 0.62 && col[1] > 0.32 && col[2] < 0.38;

    addParticle(
      px,
      py,
      pz,
      col,
      Math.cos(alpha) * tx,
      ty,
      -Math.sin(alpha) * tx,
      2.25 + Math.random() * 0.95,
      Math.random(),
      isGlowingEmber ? 4.5 : 3.0,
      1.0,
      px,
      py,
      pz
    );
  }

  // ============================================================================
  // 3. GAP-FREE 3D STEPPED-VOXEL VALLEY FLOOR & FOREGROUND HILL (350,000)
  // Vertical voxel risers overlap (0.58m vertical fill on 0.36m steps) so looking sideways
  // across the hillside (Image 2) shows a 100% solid 3D voxel meadow with zero dark gaps!
  // ============================================================================
  await step('progress.valley');
  const TERRAIN_COUNT = 350000;
  for (let i = 0; i < TERRAIN_COUNT; i++) {
    let x, z;
    if (i < 220000) {
      z = -24.0 + Math.random() * 66.0;
      const distFromCam = Math.max(12.0, 52.0 - z);
      const halfSpanX = distFromCam * 1.08 + 12.0;
      x = (Math.random() - 0.5) * 2.0 * halfSpanX;
    } else {
      // Full 360° circular valley basin extending out to meet the 360° mountain ring
      const ang = Math.random() * Math.PI * 2.0;
      const rad = Math.sqrt(Math.random()) * 78.0;
      x = Math.cos(ang) * rad;
      z = 12.0 + Math.sin(ang) * rad;
    }

    const rawY = getValleyGroundY(x, z);
    // Overlapping vertical voxel fill (0.58m thickness on 0.36m terrace steps -> zero horizontal gap lines!)
    const py = Math.round(rawY / 0.36) * 0.36 + (Math.random() - 0.5) * 0.58;

    const uTopRaw = 0.38 + ((x + 44.0) / 88.0) * 0.44;
    const vTopRaw = 0.24 + ((z + 20.0) / 58.0) * 0.66;
    const uTop = mirrorWrap(uTopRaw, 0.38, 0.82);
    const vTop = mirrorWrap(vTopRaw, 0.24, 0.90);
    const colTop = sampleRGB(valleyImg, uTop, vTop);

    const [uProj, vProj] = projectWorldToUV(x, rawY, z);
    let col = colTop;
    let tx = 0.95,
      tz = 0.25;

    if (z > 14.0 && uProj >= 0.01 && uProj <= 0.99 && vProj >= 0.75 && vProj <= 0.995) {
      const col11 = sampleRGB(ref11Img, uProj, vProj);
      const blend = Math.min(1.0, (z - 14.0) / 10.0);
      col = [
        colTop[0] * (1.0 - blend) + col11[0] * blend,
        colTop[1] * (1.0 - blend) + col11[1] * blend,
        colTop[2] * (1.0 - blend) + col11[2] * blend,
      ];
      const tang = sampleBrushTangent(ref11Img, uProj, vProj);
      tx = tang[0];
      tz = tang[1];
    } else {
      const tang = sampleBrushTangent(valleyImg, uTop, vTop);
      tx = tang[0];
      tz = tang[1];
    }

    addParticle(
      x,
      py,
      z,
      col,
      tx,
      0.06,
      tz,
      2.2 + Math.random() * 0.95,
      Math.random(),
      3.0,
      1.0,
      x,
      py,
      z
    );
  }

  // ============================================================================
  // 4. 360° MULTI-PRONGED NEEDLE-TIP 3D CYPRESS TREE (135,000)
  // Conical 3D needle tip + vertical flame streak modulation + 3D Z-branching side spires
  // so from side angles (like Image 2) it tapers to sharp flickering flame points!
  // ============================================================================
  await step('progress.cypress');
  const CYPRESS_COUNT = 135000;
  const CYPRESS_D = 30.0;
  let cypAdded = 0;

  while (cypAdded < CYPRESS_COUNT) {
    const cu = Math.random();
    const cv = Math.random();
    const rgba = sampleRawRGBA(cypressImg, cu, cv);
    if (rgba[3] < 0.38) continue;

    const fullU = (650.0 + cu * 205.0) / 1920.0;
    const fullV = (465.0 + cv * 525.0) / 1080.0;
    const [cx, cy, cz] = unprojectUV(fullU, fullV, CYPRESS_D);

    const distMain = Math.abs(cu - 0.43);
    const distRight = cv > 0.48 ? Math.abs(cu - 0.75) : 99.0;
    const dAxis = Math.min(distMain, distRight);
    const maxHalfW = 0.08 + cv * 0.22;
    const circProfile = Math.sqrt(Math.max(0.02, 1.0 - Math.min(0.98, Math.pow(dAxis / maxHalfW, 2.0))));

    // Conical 3D taper: at the top spire (cv -> 0), Z thickness tapers to a 0.08m needle point!
    const spireTaper = Math.pow(cv, 0.85);
    const worldMaxZ = (0.08 + spireTaper * 1.85) * circProfile;

    // Add 3D side-flame branches protruding in +Z and -Z at mid/lower heights so side view has multi-pronged flame forks!
    const sideFlameFork =
      cv > 0.28
        ? Math.sin(cv * 14.0 + cu * 9.0) * 0.85 * Math.pow((cv - 0.28) / 0.72, 0.7)
        : 0.0;
    const zOffset = (Math.random() * 2.0 - 1.0) * worldMaxZ + sideFlameFork;

    // Vertical flame-streak UV sampling for side faces (eliminates horizontal row banding in side view!)
    const verticalFlameShift = Math.sin(zOffset * 6.5 + cu * 18.0) * 0.065;
    const cuSide = Math.max(0.05, Math.min(0.95, cu + (Math.random() - 0.5) * 0.08));
    const cvSide = Math.max(0.01, Math.min(0.99, cv + verticalFlameShift));
    const colSide = sampleRawRGBA(cypressImg, cuSide, cvSide);
    const finalCol = colSide[3] > 0.35 ? colSide : rgba;

    // Slight vertical needle extension at the very center of the trunk so the tip is razor-sharp in 3D
    const tipBoost = cv < 0.12 ? (1.0 - dAxis / 0.09) * (1.0 - Math.abs(zOffset) / (worldMaxZ + 0.01)) * 1.1 : 0.0;

    addParticle(
      cx,
      cy + Math.max(0.0, tipBoost),
      cz + zOffset,
      finalCol,
      0.08 * Math.cos(cy * 0.3),
      0.99,
      0.08 * Math.sin(cy * 0.3),
      1.85 + Math.random() * 0.75,
      Math.random(),
      2.0,
      1.0,
      cx,
      cy,
      cz
    );
    cypAdded++;
  }

  // ============================================================================
  // 5. EXPANDED 3D VILLAGE COTTAGES (26 COTTAGES), GOTHIC CHURCH & 85 TREES (145,000)
  // Populates the entire valley and hillsides with rich 3D detail!
  // ============================================================================
  await step('progress.village');
  const PAL = {
    darkTimber: [0.12, 0.08, 0.06],
    stoneWall: [0.22, 0.21, 0.24],
    churchWall: [0.36, 0.34, 0.35],
    churchSpire: [0.76, 0.80, 0.86],
    roofBrown: [0.22, 0.13, 0.08],
    roofRed: [0.44, 0.16, 0.09],
    roofBlue: [0.13, 0.34, 0.72],
    roofGreen: [0.20, 0.52, 0.18],
    lantern: [1.0, 0.68, 0.12],
    darkTree1: [0.03, 0.09, 0.05],
    darkTree2: [0.07, 0.18, 0.09],
    autumnOrange: [0.88, 0.42, 0.06],
    autumnGold: [0.96, 0.72, 0.16],
  };

  function lerp3(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  function build3DCottage(cx, cz, w, h, d, roofH, yaw, budget, roofType = 0) {
    const cy = getValleyGroundY(cx, cz) - 0.15;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    const toW = (lx, ly, lz) => [
      cx + lx * cosY - lz * sinY,
      cy + ly,
      cz + lx * sinY + lz * cosY,
    ];

    const wallB = Math.floor(budget * 0.46);
    const roofB = Math.floor(budget * 0.40);
    const winB = budget - wallB - roofB;

    for (let i = 0; i < wallB; i++) {
      const face = i % 4;
      const u = (Math.random() - 0.5) * w;
      const v = (Math.random() - 0.5) * d;
      const ly = Math.random() * h;
      const lx = face < 2 ? u : (face === 2 ? -0.5 : 0.5) * w;
      const lz = face < 2 ? (face === 0 ? 0.5 : -0.5) * d : v;

      const isFrame = Math.abs(lx) > w * 0.41 || Math.abs(lz) > d * 0.41 || Math.abs(ly - h * 0.5) < 0.16;
      const col = isFrame ? PAL.darkTimber : lerp3(PAL.stoneWall, PAL.darkTimber, Math.random() * 0.45);
      const [wx, wy, wz] = toW(lx, ly, lz);
      addParticle(wx, wy, wz, col, cosY, 0.0, sinY, 1.75 + Math.random() * 0.6, Math.random(), 4.0, 1.0, cx, cy, cz);
    }

    for (let i = 0; i < roofB; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const st = Math.random();
      const lx = (Math.random() - 0.5) * (w * 1.1);
      const ly = h + st * roofH;
      const lz = side * (1.0 - st) * (d * 0.56);

      const isEdge = st > 0.9 || st < 0.1 || Math.abs(lx) > w * 0.48;
      let col;
      if (isEdge) {
        col = PAL.darkTimber;
      } else if (roofType === 1) {
        col = lx / w + st > 0.32 ? PAL.roofBlue : PAL.roofGreen;
      } else if (roofType === 2) {
        col = lerp3(PAL.roofRed, PAL.roofBrown, Math.random() * 0.5);
      } else {
        col = PAL.roofBrown;
      }
      const [wx, wy, wz] = toW(lx, ly, lz);
      addParticle(wx, wy, wz, col, cosY, 0.4, sinY, 1.8 + Math.random() * 0.6, Math.random(), 4.0, 1.0, cx, cy + h, cz);
    }

    for (let i = 0; i < winB; i++) {
      const face = i % 4;
      const ly = h * (0.28 + Math.random() * 0.36);
      // Alternate every four particles so both windows appear on the front and back walls
      const lx = face < 2 ? ((Math.floor(i / 4) % 2 === 0 ? -0.22 : 0.22) + (Math.random() - 0.5) * 0.1) * w : (face === 2 ? -0.52 : 0.52) * w;
      const lz = face < 2 ? (face === 0 ? 0.52 : -0.52) * d : (Math.random() - 0.5) * 0.25 * d;
      const [wx, wy, wz] = toW(lx, ly, lz);
      addParticle(wx, wy, wz, PAL.lantern, 1.0, 0.0, 0.0, 1.95 + Math.random() * 0.7, Math.random(), 4.5, 1.0, wx, wy, wz);
    }
  }

  // 5A. Central Gothic Church of Saint-Martin (X = +1.8, Z = -3.0)
  const CH_X = 1.8;
  const CH_Z = -3.0;
  const CH_Y = getValleyGroundY(CH_X, CH_Z) - 0.15;
  build3DCottage(CH_X - 0.3, CH_Z - 1.1, 2.2, 1.8, 3.4, 1.3, 0.08, 6500, 0);
  build3DCottage(CH_X, CH_Z + 0.7, 1.5, 3.2, 1.5, 0.5, 0.08, 5000, 0);

  const STEEPLE_BASE_Y = CH_Y + 3.4;
  const STEEPLE_H = 5.6;
  for (let i = 0; i < 6500; i++) {
    const t = Math.pow(Math.random(), 0.78);
    const y = STEEPLE_BASE_Y + t * STEEPLE_H;
    const hw = (1.0 - t) * 0.52 + 0.05;
    const face = i % 4;
    const u = (Math.random() - 0.5) * 2.0 * hw;
    const lx = face < 2 ? u : (face === 2 ? -hw : hw);
    const lz = face < 2 ? (face === 0 ? hw : -hw) : u;
    const col = Math.abs(u) > hw * 0.78 ? PAL.darkTimber : lerp3(PAL.churchWall, PAL.churchSpire, 0.4 + t * 0.6);
    addParticle(CH_X + lx, y, CH_Z + 0.7 + lz, col, 0.0, 1.0, 0.0, 1.65 + (1.0 - t) * 0.45, Math.random(), 4.0, 1.0, CH_X, y, CH_Z + 0.7);
  }

  // 5B. 26 Medieval Village Cottages spread across the central valley, right terraces, and left meadow
  const COTTAGES = [
    { x: 11.5, z: 22.0, w: 2.3, h: 1.6, d: 2.0, rh: 1.2, yaw: -0.22, type: 1 },
    { x: 5.5, z: 19.5, w: 2.1, h: 1.5, d: 1.9, rh: 1.1, yaw: 0.25, type: 0 },
    { x: 14.5, z: 16.5, w: 2.2, h: 1.5, d: 1.9, rh: 1.1, yaw: -0.3, type: 1 },
    { x: -1.8, z: -2.0, w: 1.8, h: 1.3, d: 1.6, rh: 0.9, yaw: 0.12, type: 2 },
    { x: -4.2, z: -4.0, w: 1.7, h: 1.2, d: 1.5, rh: 0.9, yaw: -0.2, type: 0 },
    { x: 5.2, z: -2.5, w: 1.9, h: 1.4, d: 1.7, rh: 1.0, yaw: -0.15, type: 0 },
    { x: 7.2, z: 2.0, w: 1.8, h: 1.3, d: 1.6, rh: 0.9, yaw: 0.22, type: 2 },
    { x: 1.5, z: 2.8, w: 1.8, h: 1.3, d: 1.6, rh: 0.9, yaw: -0.1, type: 0 },
    { x: -4.8, z: 2.0, w: 1.7, h: 1.2, d: 1.5, rh: 0.9, yaw: 0.3, type: 2 },
    { x: 11.5, z: 0.0, w: 1.9, h: 1.4, d: 1.7, rh: 1.0, yaw: -0.28, type: 1 },
    { x: 14.5, z: 5.5, w: 2.0, h: 1.4, d: 1.8, rh: 1.0, yaw: -0.35, type: 1 },
    { x: 17.5, z: -4.5, w: 1.9, h: 1.3, d: 1.7, rh: 0.9, yaw: 0.18, type: 0 },
    { x: 9.5, z: -8.0, w: 1.8, h: 1.3, d: 1.6, rh: 0.9, yaw: -0.12, type: 0 },
    { x: -1.5, z: -9.0, w: 1.8, h: 1.2, d: 1.6, rh: 0.9, yaw: 0.08, type: 2 },
    { x: -7.5, z: -7.5, w: 1.7, h: 1.2, d: 1.5, rh: 0.9, yaw: 0.25, type: 0 },
    { x: 18.5, z: 10.5, w: 2.0, h: 1.4, d: 1.8, rh: 1.0, yaw: -0.22, type: 1 },
    // Additional hillside & flank cottages so side/oblique views (like Image 2) are rich with village detail
    { x: -12.5, z: 8.5, w: 1.9, h: 1.3, d: 1.7, rh: 0.9, yaw: 0.32, type: 0 },
    { x: -16.5, z: -1.5, w: 1.8, h: 1.3, d: 1.6, rh: 0.9, yaw: -0.18, type: 2 },
    { x: -13.0, z: -12.0, w: 1.8, h: 1.2, d: 1.6, rh: 0.9, yaw: 0.15, type: 1 },
    { x: 23.5, z: 2.5, w: 1.9, h: 1.3, d: 1.7, rh: 1.0, yaw: -0.4, type: 0 },
    { x: 25.0, z: -8.5, w: 1.8, h: 1.3, d: 1.6, rh: 0.9, yaw: 0.22, type: 2 },
    { x: 15.5, z: -13.5, w: 1.8, h: 1.2, d: 1.6, rh: 0.9, yaw: -0.25, type: 0 },
    { x: 4.0, z: -14.0, w: 1.8, h: 1.3, d: 1.6, rh: 0.9, yaw: 0.1, type: 1 },
    { x: -6.5, z: -14.5, w: 1.7, h: 1.2, d: 1.5, rh: 0.9, yaw: -0.3, type: 0 },
    { x: 22.0, z: 18.5, w: 2.0, h: 1.4, d: 1.8, rh: 1.0, yaw: -0.28, type: 2 },
    { x: -15.0, z: 16.0, w: 1.9, h: 1.3, d: 1.7, rh: 0.9, yaw: 0.24, type: 1 },
  ];

  const perCottageB = Math.floor(78000 / COTTAGES.length);
  for (let i = 0; i < COTTAGES.length; i++) {
    const c = COTTAGES[i];
    build3DCottage(c.x, c.z, c.w, c.h, c.d, c.rh, c.yaw, perCottageB, c.type);
  }

  // 5C. Sculpted 3D Dark Forest-Green Valley Cypress & Oak Groves (49,000)
  const TREE_SPOTS = [
    [-14, 4], [-17, 1], [-13, -4], [-6, 0], [-3, 2], [0, 1], [4, 1], [6, -5],
    [10, -3], [14, -3], [8, 6], [3, 6], [-2, 6], [9, 9], [15, 8], [-10, 6],
    [-16, -8], [-11, -10], [5, -10], [14, -9], [20, 1], [17, 11], [-19, 11], [-10, 14],
    [23, 6], [24, -2], [-21, 3], [-20, -5], [12, -13], [-4, -12], [19, -7], [-14, 11],
  ];
  while (ptr < IMPASTO_COUNT) {
    const spot = TREE_SPOTS[ptr % TREE_SPOTS.length];
    const ang = Math.random() * Math.PI * 2.0;
    const r = Math.sqrt(Math.random()) * 1.65;
    const hFrac = Math.random();
    const tx = spot[0] + Math.cos(ang) * r * (1.0 - hFrac * 0.4);
    const tz = spot[1] + Math.sin(ang) * r * (1.0 - hFrac * 0.4);
    const ty = getValleyGroundY(tx, tz) + 0.15 + hFrac * 2.7;

    const col = lerp3(PAL.darkTree1, PAL.darkTree2, Math.random());

    addParticle(
      tx,
      ty,
      tz,
      col,
      0.1,
      0.95,
      0.1,
      1.85 + Math.random() * 0.65,
      Math.random(),
      3.0,
      1.0,
      spot[0],
      ty,
      spot[1]
    );
  }

  await step('progress.settle');
  const impastoChunks = buildSpatialChunks({
    position: staticAttribute(positions, 3),
    aColor: staticAttribute(colors, 3, true),
    aFlow: staticAttribute(flows, 3),
    aParams: staticAttribute(params, 4),
    aPivot: staticAttribute(pivots, 3),
  });

  const sharedUniforms = {
    uTime: { value: 0.0 },
    uFlowTime: { value: 0.0 },
    uGlowScale: { value: 1.0 },
    uPointScale: { value: 1.0 },
    uPointerWorld: { value: new THREE.Vector3(0, 0, 0) },
    uPointerActive: { value: 0.0 },
  };

  const impastoMaterial = new THREE.ShaderMaterial({
    vertexShader: IMPASTO_VERTEX_SHADER,
    fragmentShader: IMPASTO_FRAGMENT_SHADER,
    uniforms: sharedUniforms,
    transparent: false,
    depthTest: true,
    depthWrite: true,
  });

  const impastoPoints = new THREE.Group();
  for (const geometry of impastoChunks) impastoPoints.add(new THREE.Points(geometry, impastoMaterial));
  scene.add(impastoPoints);

  // ============================================================================
  // 6. FLOWING LUMINOUS STREAM TRAILS ACROSS ALL 360° OF SKY (200,000)
  // ============================================================================
  const trailPositions = new Float32Array(TRAIL_COUNT * 3);
  const trailColors = new Float32Array(TRAIL_COUNT * 3);
  const trailCenters = new Float32Array(TRAIL_COUNT * 3);
  const trailOrbits = new Float32Array(TRAIL_COUNT * 4);
  const trailAxes = new Float32Array(TRAIL_COUNT * 3);

  const numSamples = Math.max(1, skyStreamSamples.length);
  for (let i = 0; i < TRAIL_COUNT; i++) {
    const i3 = i * 3;
    const i4 = i * 4;
    const s = skyStreamSamples[i % numSamples];

    trailColors[i3] = s.col[0];
    trailColors[i3 + 1] = s.col[1];
    trailColors[i3 + 2] = s.col[2];

    trailCenters[i3] = s.x + (Math.random() - 0.5) * 1.5;
    trailCenters[i3 + 1] = s.y + (Math.random() - 0.5) * 1.5;
    trailCenters[i3 + 2] = s.z + (Math.random() - 0.5) * 2.0;

    trailOrbits[i4] = s.fx;
    trailOrbits[i4 + 1] = s.fy;
    trailOrbits[i4 + 2] = 0.65 + Math.random() * 0.85;
    trailOrbits[i4 + 3] = Math.random();

    trailAxes[i3] = s.fz;
    trailAxes[i3 + 1] = 4.5 + Math.random() * 5.5;
    trailAxes[i3 + 2] = 0.75;
  }

  const trailGeometry = new THREE.BufferGeometry();
  trailGeometry.setAttribute('position', staticAttribute(trailPositions, 3));
  trailGeometry.setAttribute('aColor', staticAttribute(trailColors, 3));
  trailGeometry.setAttribute('aCenter', staticAttribute(trailCenters, 3));
  trailGeometry.setAttribute('aOrbit', staticAttribute(trailOrbits, 4));
  trailGeometry.setAttribute('aAxis', staticAttribute(trailAxes, 3));
  trailGeometry.boundingSphere = WORLD_BOUNDS.clone();

  const trailMaterial = new THREE.ShaderMaterial({
    vertexShader: TRAIL_VERTEX_SHADER,
    fragmentShader: TRAIL_FRAGMENT_SHADER,
    uniforms: sharedUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const trailPoints = new THREE.Points(trailGeometry, trailMaterial);
  // Positions are computed in the shader (the attribute is all zeros), so bounds-based culling would hide them
  trailPoints.frustumCulled = false;
  scene.add(trailPoints);

  return {
    totalParticles: IMPASTO_COUNT + TRAIL_COUNT,
    uniforms: sharedUniforms,
    impastoPoints,
    trailPoints,
  };
}
