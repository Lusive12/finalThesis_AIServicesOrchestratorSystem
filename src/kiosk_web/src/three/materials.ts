import * as THREE from "three";

/**
 * Procedural planet shader: no texture files, so the kiosk works fully offline
 * and the GPU memory footprint stays tiny (the GPU belongs to the AI services).
 */

const noise = /* glsl */ `
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float vnoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                   mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                   mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + vec3(1.7, 9.2, 3.1);
      a *= 0.5;
    }
    return v;
  }
`;

const vertex = /* glsl */ `
  varying vec3 vObj;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vObj = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const planetFragment = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uTime;
  uniform float uSurface;
  uniform float uPulse;
  uniform float uScale;
  varying vec3 vObj;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  ${noise}
  void main() {
    vec3 n = normalize(vNormalW);
    if (uSurface > 0.5 && uSurface < 1.5) {
      n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    }
    vec3 p = (vObj / uScale) * 2.2;
    float t;
    if (uSurface < 0.5) {
      // gas giant bands
      float warp = fbm(p * 1.4 + vec3(uTime * 0.04, 0.0, 0.0));
      t = 0.5 + 0.5 * sin(p.y * 7.0 + warp * 4.0);
      t = mix(t, warp, 0.25);
    } else if (uSurface < 1.5) {
      // crystalline facets
      t = fbm(p * 2.6) * 1.2;
    } else if (uSurface < 2.5) {
      // ocean world with drifting continents
      float h = fbm(p * 1.6 + vec3(0.0, uTime * 0.015, 0.0));
      t = smoothstep(0.48, 0.62, h);
    } else {
      // dusty violet world
      t = fbm(p * 2.2 + vec3(uTime * 0.02));
    }
    vec3 col = mix(uColorB, uColorA, clamp(t, 0.0, 1.0));

    // Lit by the orchestrator star at the origin.
    vec3 L = normalize(-vWorld);
    float diff = max(dot(n, L), 0.0);
    vec3 V = normalize(cameraPosition - vWorld);
    float rim = pow(1.0 - max(dot(n, V), 0.0), 2.4);
    float spec = pow(max(dot(reflect(-L, n), V), 0.0), 24.0) * (uSurface > 1.5 && uSurface < 2.5 ? (1.0 - t) * 0.8 : 0.25);

    vec3 color = col * (0.16 + diff * 1.05) + uColorA * rim * (0.55 + uPulse * 1.4) + vec3(spec);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const starFragment = /* glsl */ `
  uniform float uTime;
  varying vec3 vObj;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  ${noise}
  void main() {
    vec3 p = normalize(vObj) * 3.0;
    float f = fbm(p + vec3(uTime * 0.12, uTime * 0.07, 0.0));
    float g = fbm(p * 2.0 - vec3(0.0, uTime * 0.1, uTime * 0.05));
    vec3 hot = vec3(1.0, 0.95, 0.82);
    vec3 gold = vec3(1.0, 0.66, 0.2);
    vec3 deep = vec3(0.85, 0.32, 0.08);
    vec3 col = mix(deep, gold, smoothstep(0.3, 0.6, f));
    col = mix(col, hot, smoothstep(0.55, 0.8, g));
    vec3 V = normalize(cameraPosition - vWorld);
    float rim = pow(1.0 - max(dot(normalize(vNormalW), V), 0.0), 1.6);
    col += gold * rim * 0.9;
    gl_FragColor = vec4(col * 1.25, 1.0);
    #include <colorspace_fragment>
  }
`;

export const SURFACE_INDEX = { bands: 0, crystal: 1, ocean: 2, ringed: 3 } as const;

export function createPlanetMaterial(colorA: string, colorB: string, surface: number, scale: number) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: planetFragment,
    uniforms: {
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uTime: { value: 0 },
      uSurface: { value: surface },
      uPulse: { value: 0 },
      uScale: { value: scale },
    },
  });
}

export function createStarMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: starFragment,
    uniforms: { uTime: { value: 0 } },
  });
}

/** Soft radial glow texture generated on a canvas (used by additive sprites). */
let glowTexture: THREE.CanvasTexture | null = null;
export function getGlowTexture() {
  if (glowTexture) return glowTexture;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.18, "rgba(255,255,255,0.55)");
  gradient.addColorStop(0.45, "rgba(255,255,255,0.12)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  glowTexture = new THREE.CanvasTexture(canvas);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}
