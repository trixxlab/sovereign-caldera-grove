/*
 * Grove World — AAA Procedural PBR Shaders & Atmospheric Rendering
 *  - Procedural PBR Terrain Shader (onBeforeCompile on MeshStandardMaterial):
 *      Triplanar stratified cliff rock, dFdx/dFdy screen-space normal perturbation,
 *      wet tidal sand, lush mossy meadow, granite scree, alpine snowdrifts & aerial haze.
 *  - Depth-aware GLSL Ocean & Crater Lake Shader with surf foam & sun glitter.
 *  - Animated GLSL Cascading Waterfall & Flowing River Shader.
 *  - GPU Wind-Sway Foliage Vertex Shader synchronized with AllWeatherJS.
 *  - Rayleigh/Mie Sky Dome + Volumetric Cloud Deck + Lighthouse Fresnel Beam.
 */
import * as THREE from './fieldwork/world/vendor/three.module.min.js';

export const SHARED_UNIFORMS = {
  uTime:          { value: 0 },
  uSunDir:        { value: new THREE.Vector3(0.68, 0.36, 0.63).normalize() },
  uSunColor:      { value: new THREE.Color(0xffe1b0) },
  uHorizonColor:  { value: new THREE.Color(0xe8b588) },
  uZenithColor:   { value: new THREE.Color(0x28548a) },
  uFogDensity:    { value: 0.0023 },
  uWindStrength:  { value: 0.55 },
  uWindDir:       { value: new THREE.Vector2(0.82, 0.57) },
  uRainAmount:    { value: 0.0 },
  uSnowAmount:    { value: 0.0 },
  uNightFactor:   { value: 0.0 }
};

// 1. Procedural PBR Terrain Material (MeshStandardMaterial + onBeforeCompile)
export function createTerrainMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
    vertexColors: true
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir       = SHARED_UNIFORMS.uSunDir;
    shader.uniforms.uSunColor     = SHARED_UNIFORMS.uSunColor;
    shader.uniforms.uHorizonColor = SHARED_UNIFORMS.uHorizonColor;
    shader.uniforms.uZenithColor  = SHARED_UNIFORMS.uZenithColor;
    shader.uniforms.uFogDensity   = SHARED_UNIFORMS.uFogDensity;
    shader.uniforms.uSnowAmount   = SHARED_UNIFORMS.uSnowAmount;
    shader.uniforms.uRainAmount   = SHARED_UNIFORMS.uRainAmount;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `
        #include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNorm;
        varying vec3 vMeta;
      `)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
        vMeta = color;
      `);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `
        #include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNorm;
        varying vec3 vMeta;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uZenithColor;
        uniform float uFogDensity;
        uniform float uSnowAmount;
        uniform float uRainAmount;

        float hash21(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm2(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = m * p * 2.04;
            a *= 0.5;
          }
          return v;
        }
      `)
      .replace('#include <color_fragment>', `
        float h = vWorldPos.y;
        vec3 wn = normalize(vWorldNorm);
        float slope = 1.0 - clamp(wn.y, 0.0, 1.0);
        float riverM = vMeta.r;
        float ao = vMeta.g;

        float nMacro = fbm2(vWorldPos.xz * 0.035);
        float nMid   = fbm2(vWorldPos.xz * 0.14 + vec2(7.3, -4.1));
        float nFine  = vnoise(vWorldPos.xz * 0.85);

        // Stratified volcanic cliff rock (horizontal geological bands + vertical fractures)
        float strata = fbm2(vec2(vWorldPos.y * 0.58 + nMacro * 2.2, (vWorldPos.x + vWorldPos.z) * 0.09));
        float crack  = vnoise(vec2((vWorldPos.x - vWorldPos.z) * 0.42, vWorldPos.y * 0.28));
        vec3 rockDark  = vec3(0.16, 0.165, 0.185);
        vec3 rockWarm  = vec3(0.32, 0.295, 0.27);
        vec3 rockLight = vec3(0.45, 0.43, 0.40);
        vec3 rockCol   = mix(rockDark, rockWarm, smoothstep(0.25, 0.72, strata));
        rockCol        = mix(rockCol, rockLight, smoothstep(0.55, 0.9, crack) * 0.42);
        // Subtle moss streaks in rock crevices
        rockCol        = mix(rockCol, vec3(0.18, 0.25, 0.14), smoothstep(0.62, 0.88, nMid) * (1.0 - smoothstep(22.0, 36.0, h)) * 0.35);

        // Wet darkened tidal sand -> golden beach sand
        vec3 wetSand = vec3(0.28, 0.24, 0.18);
        vec3 drySand = mix(vec3(0.69, 0.61, 0.45), vec3(0.76, 0.68, 0.51), nMid);
        vec3 sandCol = mix(wetSand, drySand, smoothstep(0.15, 1.35, h));

        // Lush coastal meadow + autumn dappled highland turf
        vec3 lushGrass   = vec3(0.20, 0.33, 0.14);
        vec3 sunlitGrass = vec3(0.33, 0.43, 0.18);
        vec3 autumnTurf  = vec3(0.40, 0.31, 0.15);
        vec3 grassCol    = mix(lushGrass, sunlitGrass, nMacro);
        grassCol         = mix(grassCol, autumnTurf, smoothstep(0.52, 0.85, nMid) * 0.45);
        grassCol        *= (0.86 + 0.28 * nFine);

        // High alpine granite scree & heather
        vec3 alpineCol = mix(vec3(0.33, 0.31, 0.27), vec3(0.46, 0.44, 0.41), nMid);

        // Start with elevation biome blend
        vec3 col = sandCol;
        float grassMask = smoothstep(1.3, 3.2, h);
        col = mix(col, grassCol, grassMask);

        float alpineMask = smoothstep(20.0, 31.0, h + (nMacro - 0.5) * 5.0);
        col = mix(col, alpineCol, alpineMask);

        // Steep cliff rock overrides grass & sand
        float cliffMask = smoothstep(0.17, 0.40, slope + (nMid - 0.5) * 0.12);
        col = mix(col, rockCol, cliffMask);

        // Wet riverbanks & mossy gorge boulders
        float wetBank = smoothstep(0.18, 0.72, riverM);
        col = mix(col, mix(rockDark * 0.75, vec3(0.12, 0.21, 0.12), nMid), wetBank * 0.65);

        // Wind-sculpted alpine snowdrifts on peaks > 30 m (lowered during snow weather)
        float snowLine = mix(30.5, 9.0, uSnowAmount);
        float snowNoise = (nMacro - 0.5) * 6.5 + (nMid - 0.5) * 2.5;
        float snowSlope = 1.0 - smoothstep(0.16, 0.38, slope);
        float snowMask = smoothstep(snowLine - 2.5, snowLine + 4.5, h + snowNoise) * snowSlope;
        vec3 snowCol = mix(vec3(0.84, 0.89, 0.96), vec3(0.97, 0.98, 1.0), smoothstep(0.3, 0.8, wn.y));
        col = mix(col, snowCol, snowMask);

        // Apply baked concavity AO & subtle micro-darkening in rain
        col *= ao * mix(1.0, 0.84, uRainAmount);
        diffuseColor.rgb = col;
      `)
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        float rWet = 1.0 - smoothstep(0.0, 1.15, vWorldPos.y);
        float rSnow = smoothstep(mix(30.5, 9.0, uSnowAmount), mix(35.0, 14.0, uSnowAmount), vWorldPos.y);
        roughnessFactor = mix(0.88, 0.24, max(rWet, vMeta.r * 0.65));
        roughnessFactor = mix(roughnessFactor, 0.52, rSnow * 0.7);
        roughnessFactor = mix(roughnessFactor, 0.34, uRainAmount * 0.75);
      `)
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        // Procedural screen-space bump perturbation for craggy rock strata & micro terrain detail
        float bumpScale = mix(0.22, 0.95, smoothstep(0.20, 0.50, 1.0 - normalize(vWorldNorm).y));
        float bH = fbm2(vec2(vWorldPos.y * 0.65, (vWorldPos.x + vWorldPos.z) * 0.16)) * 0.65
                 + vnoise(vWorldPos.xz * 0.95) * 0.35;
        vec3 dPdx = dFdx(vWorldPos);
        vec3 dPdy = dFdy(vWorldPos);
        float dBdx = dFdx(bH);
        float dBdy = dFdy(bH);
        vec3 surfGrad = normalize(cross(dPdx, dPdy) + 1e-6);
        vec3 bumpN = normalize(normal - (dPdx * dBdx + dPdy * dBdy) * (bumpScale * 0.22));
        normal = normalize(mix(normal, bumpN, 0.55));
      `)
      .replace('#include <fog_fragment>', `
        // Height-based + distance Rayleigh/Mie aerial perspective haze
        float camDist = length(cameraPosition - vWorldPos);
        float heightAtten = exp(-max(vWorldPos.y, 0.0) * 0.018);
        float fogAmt = 1.0 - exp(-pow(camDist * uFogDensity * (0.72 + 0.45 * heightAtten), 1.38));
        fogAmt = clamp(fogAmt, 0.0, 0.92);
        vec3 viewDirW = normalize(vWorldPos - cameraPosition);
        float sunAmt = pow(max(dot(viewDirW, normalize(uSunDir)), 0.0), 6.0);
        vec3 aerialCol = mix(uHorizonColor, uSunColor, sunAmt * 0.42);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, aerialCol, fogAmt);
      `);
  };

  return mat;
}

// 2. Depth-Aware GLSL Ocean Material (1600x1600 m extending to horizon)
export function createOceanMaterial(depthTex, worldSize = 400) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime:         SHARED_UNIFORMS.uTime,
      uSunDir:       SHARED_UNIFORMS.uSunDir,
      uSunColor:     SHARED_UNIFORMS.uSunColor,
      uHorizonColor: SHARED_UNIFORMS.uHorizonColor,
      uZenithColor:  SHARED_UNIFORMS.uZenithColor,
      uFogDensity:   SHARED_UNIFORMS.uFogDensity,
      uWindStrength: SHARED_UNIFORMS.uWindStrength,
      uRainAmount:   SHARED_UNIFORMS.uRainAmount,
      uDepthTex:     { value: depthTex },
      uWorldSize:    { value: worldSize }
    },
    vertexShader: `
      uniform float uTime;
      uniform float uWindStrength;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float amp = 0.06 + uWindStrength * 0.14;
        float w1 = sin(wp.x * 0.19 + uTime * 1.35 + wp.z * 0.08) * amp;
        float w2 = cos(wp.z * 0.23 - uTime * 1.10 + wp.x * 0.11) * amp * 0.7;
        wp.y += (w1 + w2) * smoothstep(20.0, 260.0, length(wp.xz));
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uZenithColor;
      uniform float uFogDensity;
      uniform float uWindStrength;
      uniform float uRainAmount;
      uniform sampler2D uDepthTex;
      uniform float uWorldSize;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 uv = (vWorldPos.xz + uWorldSize * 0.5) / uWorldSize;
        float edgeX = min(uv.x, 1.0 - uv.x);
        float edgeY = min(uv.y, 1.0 - uv.y);
        float inside = smoothstep(0.0, 0.08, min(edgeX, edgeY));
        float bedH = -10.0;
        if (inside > 0.001) {
          float enc = texture2D(uDepthTex, clamp(uv, 0.001, 0.999)).r;
          bedH = mix(-10.0, enc * 74.0 - 14.0, inside);
        }
        float depth = max(0.0, -bedH);

        // Multi-layer animated capillary & swell wave normals
        vec2 p1 = vWorldPos.xz * 0.24 + vec2(uTime * 0.35, uTime * 0.22);
        vec2 p2 = vWorldPos.xz * 0.52 + vec2(-uTime * 0.28, uTime * 0.41);
        float n1 = noise(p1);
        float n2 = noise(p2);
        float eps = 0.25;
        float nx = (noise(p1 + vec2(eps, 0.0)) - n1) + (noise(p2 + vec2(eps, 0.0)) - n2) * 0.65;
        float nz = (noise(p1 + vec2(0.0, eps)) - n1) + (noise(p2 + vec2(0.0, eps)) - n2) * 0.65;
        float chop = 0.16 + uWindStrength * 0.24;
        vec3 N = normalize(vec3(-nx * chop, 1.0, -nz * chop));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        // Beer-Lambert turquoise-to-sapphire water color
        vec3 shallowCol = vec3(0.09, 0.56, 0.58);
        vec3 midCol     = vec3(0.04, 0.31, 0.44);
        vec3 deepCol    = vec3(0.02, 0.11, 0.22);
        vec3 waterCol   = mix(shallowCol, midCol, smoothstep(0.3, 3.8, depth));
        waterCol        = mix(waterCol, deepCol, smoothstep(3.8, 12.0, depth));

        // Fresnel sky reflection
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.2);
        fresnel = clamp(0.05 + fresnel * 0.88, 0.0, 0.95);
        vec3 R = reflect(-V, N);
        vec3 skyRefl = mix(uHorizonColor, uZenithColor, smoothstep(0.0, 0.55, max(R.y, 0.0)));
        vec3 col = mix(waterCol, skyRefl, fresnel);

        // Crisp sun glitter path
        float spec = pow(max(dot(N, H), 0.0), 180.0) * 1.9 + pow(max(dot(N, H), 0.0), 28.0) * 0.25;
        col += uSunColor * spec;

        // Animated coastal shoreline foam bands
        float shoreWave = sin(depth * 7.5 - uTime * 2.8 + n1 * 4.0) * 0.5 + 0.5;
        float foamLine = (1.0 - smoothstep(0.05, 1.45, depth)) * smoothstep(0.32, 0.82, shoreWave + (1.0 - depth * 0.65));
        float edgeFoam = (1.0 - smoothstep(0.0, 0.38, depth)) * 0.95;
        float foam = clamp(max(foamLine * 0.78, edgeFoam), 0.0, 1.0) * inside;
        col = mix(col, vec3(0.92, 0.96, 0.98), foam);

        // Rain ripples in storm/rain
        if (uRainAmount > 0.05) {
          float rip = sin(length(fract(vWorldPos.xz * 0.65) - 0.5) * 28.0 - uTime * 9.0) * 0.5 + 0.5;
          col += vec3(0.18) * rip * uRainAmount * smoothstep(140.0, 20.0, length(cameraPosition - vWorldPos));
        }

        // Horizon aerial blend
        float dist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(dist * uFogDensity * 0.88, 1.35));
        col = mix(col, uHorizonColor, clamp(fogAmt, 0.0, 0.97));

        float alpha = mix(0.76, 0.99, smoothstep(0.05, 1.8, depth));
        alpha = max(alpha, foam);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

// 3. Animated Cascading Waterfall & Flowing River Material
export function createWaterfallMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime:         SHARED_UNIFORMS.uTime,
      uSunColor:     SHARED_UNIFORMS.uSunColor,
      uHorizonColor: SHARED_UNIFORMS.uHorizonColor,
      uFogDensity:   SHARED_UNIFORMS.uFogDensity
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunColor;
      uniform vec3 uHorizonColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        // Fast downward scrolling whitewater streaks
        float s1 = noise(vec2(vUv.x * 14.0, vUv.y * 8.0 - uTime * 3.8));
        float s2 = noise(vec2(vUv.x * 26.0 + 3.1, vUv.y * 14.0 - uTime * 5.6));
        float foam = smoothstep(0.28, 0.78, s1 * 0.62 + s2 * 0.48);

        // Edge feathering + crest & plunge-pool foam boost
        float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        float crest = 1.0 - smoothstep(0.0, 0.16, vUv.y);
        float plunge = smoothstep(0.82, 1.0, vUv.y);

        vec3 aqua = vec3(0.26, 0.68, 0.74);
        vec3 whitewater = mix(vec3(0.88, 0.96, 1.0), uSunColor * 0.95 + vec3(0.25), 0.25);
        vec3 col = mix(aqua, whitewater, clamp(foam + crest * 0.55 + plunge * 0.7, 0.0, 1.0));

        float dist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(dist * uFogDensity * 0.75, 1.3));
        col = mix(col, uHorizonColor, clamp(fogAmt, 0.0, 0.85));

        float alpha = edge * clamp(0.68 + foam * 0.30 + plunge * 0.22, 0.0, 0.96);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

// 4. GPU Wind-Sway Foliage Material (onBeforeCompile on MeshStandardMaterial, InstancedMesh-safe!)
export function createWindFoliageMaterial(options = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: options.roughness ?? 0.78,
    metalness: 0.0,
    vertexColors: true,
    flatShading: options.flatShading ?? true,
    side: options.doubleSide ? THREE.DoubleSide : THREE.FrontSide
  });
  const swayAmp = options.swayAmp ?? 0.18;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime         = SHARED_UNIFORMS.uTime;
    shader.uniforms.uWindStrength = SHARED_UNIFORMS.uWindStrength;
    shader.uniforms.uWindDir      = SHARED_UNIFORMS.uWindDir;
    shader.uniforms.uHorizonColor = SHARED_UNIFORMS.uHorizonColor;
    shader.uniforms.uSunDir       = SHARED_UNIFORMS.uSunDir;
    shader.uniforms.uSunColor     = SHARED_UNIFORMS.uSunColor;
    shader.uniforms.uFogDensity   = SHARED_UNIFORMS.uFogDensity;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `
        #include <common>
        uniform float uTime;
        uniform float uWindStrength;
        uniform vec2 uWindDir;
        varying vec3 vFoliageWorld;
      `)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float hFactor = max(transformed.y, 0.0);
        vec3 instOrigin = vec3(0.0);
        #ifdef USE_INSTANCING
          instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #endif
        float phase = instOrigin.x * 0.27 + instOrigin.z * 0.31 + uTime * (1.8 + uWindStrength * 1.4);
        float gust = sin(phase) + 0.45 * sin(phase * 2.13 + instOrigin.y * 0.5);
        float disp = gust * (${swayAmp.toFixed(3)}) * uWindStrength * clamp(hFactor * 0.24, 0.0, 1.35);
        transformed.x += uWindDir.x * disp;
        transformed.z += uWindDir.y * disp;
        vec4 fWp = modelMatrix * vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          fWp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #endif
        vFoliageWorld = fWp.xyz;
      `);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `
        #include <common>
        varying vec3 vFoliageWorld;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uFogDensity;
      `)
      .replace('#include <fog_fragment>', `
        float cDist = length(cameraPosition - vFoliageWorld);
        float fAmt = 1.0 - exp(-pow(cDist * uFogDensity * 0.85, 1.35));
        vec3 vDir = normalize(vFoliageWorld - cameraPosition);
        float sAmt = pow(max(dot(vDir, normalize(uSunDir)), 0.0), 6.0);
        vec3 hCol = mix(uHorizonColor, uSunColor, sAmt * 0.38);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, hCol, clamp(fAmt, 0.0, 0.90));
      `);
  };
  return mat;
}

// 5. Rayleigh/Mie Sky Dome + Layered FBM Volumetric Clouds
export function createSkyDome() {
  const geo = new THREE.SphereGeometry(1150, 48, 28);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime:         SHARED_UNIFORMS.uTime,
      uSunDir:       SHARED_UNIFORMS.uSunDir,
      uSunColor:     SHARED_UNIFORMS.uSunColor,
      uHorizonColor: SHARED_UNIFORMS.uHorizonColor,
      uZenithColor:  SHARED_UNIFORMS.uZenithColor,
      uRainAmount:   SHARED_UNIFORMS.uRainAmount,
      uNightFactor:  SHARED_UNIFORMS.uNightFactor
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uZenithColor;
      uniform float uRainAmount;
      uniform float uNightFactor;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float elev = clamp(d.y, 0.0, 1.0);
        // Smooth Rayleigh sky gradient
        vec3 sky = mix(uHorizonColor, uZenithColor, pow(elev, 0.58));

        // Sun disc + Mie golden atmospheric glow
        vec3 sDir = normalize(uSunDir);
        float sDot = max(dot(d, sDir), 0.0);
        float mie = pow(sDot, 8.0) * 0.42 + pow(sDot, 64.0) * 0.65;
        float disc = smoothstep(0.9985, 0.9996, sDot);
        sky += uSunColor * (mie * (1.0 - uRainAmount * 0.72) + disc * 1.8 * (1.0 - uRainAmount * 0.85));

        // Layered FBM cloud deck projected onto upper sky hemisphere
        if (d.y > 0.03) {
          vec2 cUv = d.xz / (d.y + 0.18) * 1.35 + vec2(uTime * 0.012, uTime * 0.005);
          float c1 = fbm(cUv);
          float c2 = fbm(cUv * 2.1 - vec2(uTime * 0.008, 0.0));
          float cloudThresh = mix(0.50, 0.30, uRainAmount);
          float cloudMask = smoothstep(cloudThresh, cloudThresh + 0.28, c1 * 0.7 + c2 * 0.3) * smoothstep(0.03, 0.22, d.y);
          vec3 cloudLit = mix(vec3(0.96, 0.90, 0.84), uSunColor, 0.35 + pow(sDot, 4.0) * 0.45);
          vec3 cloudDark = mix(uHorizonColor * 0.72, vec3(0.18, 0.22, 0.28), uRainAmount * 0.8 + uNightFactor * 0.6);
          vec3 cloudCol = mix(cloudDark, cloudLit, smoothstep(0.2, 0.85, c2) * (1.0 - uRainAmount * 0.55));
          sky = mix(sky, cloudCol, cloudMask * mix(0.72, 0.92, uRainAmount));
        }

        // Subtle stars during stormy twilight
        if (uNightFactor > 0.2 && d.y > 0.15) {
          float st = smoothstep(0.996, 0.9995, hash(floor(d.xz / (d.y + 0.1) * 180.0)));
          sky += vec3(0.8, 0.88, 1.0) * st * uNightFactor * (1.0 - uRainAmount * 0.65);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

// 6. Volumetric Lighthouse Fresnel Beam Material
export function createBeaconBeamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uIntensity: { value: 0.45 },
      uColor:     { value: new THREE.Color(0xffe7a8) }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float edge = pow(abs(dot(vNormalV, vViewDir)), 2.2);
        float fade = pow(vUv.y, 2.35) * smoothstep(0.0, 0.12, vUv.y);
        float alpha = edge * fade * uIntensity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });
}
