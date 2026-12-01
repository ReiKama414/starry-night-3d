// Custom GLSL Shaders for 2.2M Particle 3D Volumetric Starry Night World (Seamless 360° High-Density)

export const IMPASTO_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uFlowTime;
  uniform float uGlowScale;
  uniform float uPointScale;
  uniform vec3 uPointerWorld;
  uniform float uPointerActive;

  attribute vec3 aColor;
  attribute vec3 aFlow;
  attribute vec4 aParams; // x: size, y: phase, z: regionType, w: alpha
  attribute vec3 aPivot;  // Local 3D center for orbital stars/moon/vortices

  // A point sprite has one color and one stroke angle, so both are resolved here once per particle
  varying vec3 vColor;
  varying vec2 vStroke; // cos / sin of the brushstroke rotation
  varying float vAlpha;
  varying float vAspect;

  void main() {
    vec3 color = aColor;
    float region = aParams.z;
    float phase = aParams.y;

    float t = uFlowTime;
    vec3 pos = position;
    vec3 tangent = aFlow;

    // Region 0: Swirling 3D Sky Vault & Brushstroke Flow Field
    if (region < 0.5) {
      float wave = sin(t * 1.15 + phase * 6.2831853);
      float perp = cos(t * 0.85 + phase * 12.56637) * 0.18;
      pos += tangent * (wave * 0.95) + vec3(0.0, perp, sin(t * 0.9 + phase * 6.2831) * 0.35);
    }
    // Region 1: 3D Volumetric Stars & Giant Golden Crescent Moon
    else if (region < 1.5) {
      vec3 rel = pos - aPivot;
      float dTheta = sin(t * 1.2 + phase * 6.2831853) * 0.14;
      float c = cos(dTheta);
      float s = sin(dTheta);
      vec3 orb = vec3(
        rel.x * c - rel.y * s,
        rel.x * s + rel.y * c,
        rel.z + sin(t * 1.6 + phase * 6.2831) * 0.25
      );
      pos = aPivot + orb * (1.0 + 0.025 * sin(t * 2.2 + phase * 6.2831));
    }
    // Region 2: Towering Foreground 3D Cypress Tree on the Hill
    else if (region < 2.5) {
      float hFactor = clamp((pos.y + 20.0) / 36.0, 0.0, 1.0);
      float swayX = sin(t * 1.1 + pos.y * 0.14 + phase * 3.14) * (0.48 * hFactor * hFactor);
      float swayZ = cos(t * 0.9 + pos.y * 0.12 + phase * 3.14) * (0.42 * hFactor * hFactor);
      pos += vec3(swayX, sin(t * 1.5 + phase * 6.28) * 0.12 * hFactor, swayZ);
    }
    // Region 3: 3D Stepped Voxel Valley Meadow & 360° Mountain Amphitheater
    else if (region < 3.5) {
      float breeze = sin(t * 0.8 + pos.x * 0.1 + pos.z * 0.1 + phase * 6.2831);
      pos += tangent * (breeze * 0.18);
    }
    // Region 4+: 3D Village Cottages, Church Steeple & Glowing Foothill Embers
    else {
      float shimmer = sin(t * 1.6 + phase * 6.2831) * 0.04;
      pos += tangent * shimmer;
    }

    // Interactive 3D Pointer Swirl & Warm Aura
    if (uPointerActive > 0.01) {
      vec3 toPtr = pos - uPointerWorld;
      float dPtr = length(toPtr);
      if (dPtr < 14.0 && dPtr > 0.001) {
        float influence = pow(1.0 - dPtr / 14.0, 2.0) * uPointerActive;
        vec3 swirlDir = normalize(cross(toPtr, vec3(0.0, 1.0, 0.5)));
        pos += (swirlDir * 1.2 + normalize(toPtr) * 0.3) * influence;
        color = mix(color, vec3(1.0, 0.88, 0.45), influence * 0.25);
      }
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vec3 mvTangent = mat3(modelViewMatrix) * normalize(tangent + vec3(0.0001));

    vec4 clipPos = projectionMatrix * mvPosition;
    vec4 clipNext = clipPos + projectionMatrix * vec4(mvTangent, 0.0);

    vec2 ndcPos = clipPos.xy / max(clipPos.w, 0.0001);
    vec2 ndcNext = clipNext.xy / max(clipNext.w, 0.0001);
    vec2 screenDir = ndcNext - ndcPos;

    float dirLen = length(screenDir);
    vStroke = dirLen > 0.0 ? vec2(screenDir.x, -screenDir.y) / dirLen : vec2(1.0, 0.0);

    float dist = max(-mvPosition.z, 1.5);

    float isGlow = step(0.8, region) * (1.0 - step(1.5, region)) + step(4.3, region);
    float twinkle = 1.0 + isGlow * 0.08 * sin(uTime * 2.6 + phase * 18.8495);

    vec3 linCol = pow(clamp(color * twinkle, 0.0, 1.0), vec3(2.12));
    float luma = dot(linCol, vec3(0.299, 0.587, 0.114));
    vColor = clamp(mix(vec3(luma), linCol, 1.24), 0.0, 1.0);
    vAspect = region > 1.8 ? 1.08 : 1.35;

    // Dense, gap-free 3D voxel-impasto particle sizing across all viewing distances
    float rawSize = aParams.x * uGlowScale * uPointScale * (148.0 / dist);
    gl_PointSize = clamp(rawSize, 1.85, 20.0 * max(uPointScale, 1.0));

    vAlpha = clamp(aParams.w, 0.6, 1.0);
    gl_Position = clipPos;
  }
`;

export const IMPASTO_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying vec2 vStroke;
  varying float vAlpha;
  varying float vAspect;

  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;

    float c = vStroke.x;
    float s = vStroke.y;
    vec2 ruv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c);
    vec2 bUV = vec2(ruv.x, ruv.y * vAspect);

    // Rounded-square brush dab: x^4 + y^4 <= 0.96^4
    vec2 p2 = bUV * bUV;
    if (dot(p2, p2) > 0.84934656) discard;

    float topHighlight = smoothstep(0.1, 0.85, -uv.y * 0.7 - uv.x * 0.4) * 0.16;
    float bottomShadow = smoothstep(0.1, 0.9, uv.y * 0.7 + uv.x * 0.4) * 0.24;

    vec3 shadedColor = vColor * (1.0 + topHighlight - bottomShadow);

    gl_FragColor = vec4(shadedColor, vAlpha);
  }
`;

export const TRAIL_VERTEX_SHADER = /* glsl */ `
  uniform float uFlowTime;
  uniform float uGlowScale;
  uniform float uPointScale;

  attribute vec3 aColor;
  attribute vec3 aCenter;
  attribute vec4 aOrbit;
  attribute vec3 aAxis;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float cycle = fract(uFlowTime * aOrbit.z * 0.18 + aOrbit.w);
    float streamEnv = sin(cycle * 3.14159265);
    float offset = (cycle - 0.5) * aAxis.y;

    vec3 flowDir = vec3(aOrbit.x, aOrbit.y, aAxis.x);
    vec3 pos = aCenter + flowDir * offset;

    pos.y += sin(cycle * 6.28318 + aOrbit.w * 12.0) * 0.35;
    pos.z += cos(cycle * 6.28318 + aOrbit.w * 12.0) * 0.35;

    vColor = aColor;
    vAlpha = streamEnv * aAxis.z * 0.24;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(-mvPosition.z, 2.0);

    gl_PointSize = clamp(2.2 * uGlowScale * uPointScale * (120.0 / dist), 1.2, 10.0 * max(uPointScale, 1.0));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const TRAIL_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(uv, uv);
    if (r2 > 1.0) discard;

    float glow = exp(-r2 * 3.2);
    vec3 linTrail = pow(clamp(vColor, 0.0, 1.0), vec3(2.12));
    gl_FragColor = vec4(linTrail, glow * vAlpha * 0.45);
  }
`;
