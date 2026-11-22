import { getPaletteById } from '../constants/presets';
import { StudioState } from '../types/studio';
import {
  drawEditorialOverlay,
  renderSourceComposite,
  renderTypographySource,
} from '../utils/sourceRenderer';

const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;

const vec2 POS[6] = vec2[6](
  vec2(-1.0, -1.0),
  vec2( 1.0, -1.0),
  vec2(-1.0,  1.0),
  vec2(-1.0,  1.0),
  vec2( 1.0, -1.0),
  vec2( 1.0,  1.0)
);

uniform float uFlipY;
out vec2 vUv;

void main() {
  vec2 pos = POS[gl_VertexID];
  vUv = pos * 0.5 + 0.5;
  if (uFlipY > 0.5) {
    vUv.y = 1.0 - vUv.y;
  }
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

/**
 * Pass A: Dedicated Typography FX Shader
 * Applies independent Type-only Motion Animation, Type-only Motion Blur (4 modes),
 * Optical Blur, and realistic Inkbleed (spread + gooey ink threshold + organic edge roughness)
 * onto the transparent RGBA typography canvas.
 */
const TYPE_FX_FRAGMENT_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTypeSource;
uniform vec2 uResolution;
uniform vec2 uTypeCenter;
uniform float uTime;
uniform float uSeed;

uniform float uTypeBlur;
uniform float uInkBleed;
uniform float uInkThreshold;
uniform float uInkRoughness;

uniform int uTypeBlurMode; // 0 directional, 1 radial, 2 rotational, 3 wave
uniform float uTypeBlurStrength;
uniform float uTypeBlurAngle;
uniform float uTypeBlurDispersion;

uniform int uTypeAnimMode; // 0 none, 1 drift, 2 wave, 3 tracking_pulse (2D), 4 kinetic_jitter
uniform float uTypeAnimSpeed;
uniform float uTypeAnimAmp;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * valueNoise(p);
    p = p * 2.05 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return v;
}

vec4 sampleType(vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    return vec4(0.0);
  }
  return texture(uTypeSource, uv);
}

void main() {
  float aspect = uResolution.x / max(1.0, uResolution.y);
  float phase = fract(uTime * uTypeAnimSpeed);
  float jitter = hash12(gl_FragCoord.xy + vec2(uSeed * 3.1, phase * 71.0));

  // 1. Independent Typography Motion UV displacement
  vec2 uv = vUv;
  float animBlurBoost = 0.0;
  if (uTypeAnimAmp > 0.001) {
    float ang = phase * 6.2831853;
    if (uTypeAnimMode == 1) {
      uv.x += sin(ang) * 0.032 * uTypeAnimAmp / aspect;
      uv.y += cos(ang) * 0.018 * uTypeAnimAmp;
      animBlurBoost = abs(cos(ang)) * 0.14 * uTypeAnimAmp;
    } else if (uTypeAnimMode == 2) {
      float w1 = sin(uv.y * 14.0 + ang) * 0.024 * uTypeAnimAmp;
      float w2 = cos(uv.x * 10.0 - ang) * 0.012 * uTypeAnimAmp;
      uv += vec2(w1 / aspect, w2);
      animBlurBoost = 0.12 * uTypeAnimAmp;
    } else if (uTypeAnimMode == 4) {
      float stepT = floor(phase * 16.0);
      float jx = (hash12(vec2(stepT, uSeed)) - 0.5) * 0.032 * uTypeAnimAmp;
      float jy = (hash12(vec2(stepT + 31.0, uSeed)) - 0.5) * 0.032 * uTypeAnimAmp;
      uv += vec2(jx / aspect, jy);
      animBlurBoost = 0.22 * uTypeAnimAmp;
    }
  }

  // Organic paper-absorption micro-warp when Inkbleed is active
  float bleedFieldNoise = 0.5;
  if (uInkBleed > 0.005 || uInkRoughness > 0.005) {
    vec2 noiseCoord = uv * vec2(aspect, 1.0) * mix(22.0, 58.0, uInkRoughness) + vec2(uSeed * 0.37);
    bleedFieldNoise = fbm(noiseCoord);
    float microWarp = (bleedFieldNoise - 0.5) * uInkBleed * 0.014 * (0.35 + uInkRoughness * 0.85);
    float microWarpY = (fbm(noiseCoord + vec2(4.7, 8.3)) - 0.5) * uInkBleed * 0.014 * (0.35 + uInkRoughness * 0.85);
    uv += vec2(microWarp / aspect, microWarpY);
  }

  float mStrength = clamp(uTypeBlurStrength + animBlurBoost, 0.0, 1.25);
  float optBlur = uTypeBlur;
  float bleedSpread = uInkBleed;

  if (mStrength <= 0.002 && optBlur <= 0.002 && bleedSpread <= 0.002) {
    fragColor = sampleType(uv);
    return;
  }

  const int SAMPLES = 28;
  vec4 accum = vec4(0.0);
  float weightSum = 0.0;

  float bleedAlphaAccum = 0.0;
  vec3 bleedColorAccum = vec3(0.0);
  float bleedWeightSum = 0.0;

  float angleRad = radians(uTypeBlurAngle);
  vec2 dir = vec2(cos(angleRad) / aspect, sin(angleRad));

  for (int i = 0; i < SAMPLES; i++) {
    float fi = float(i);
    float t = ((fi + jitter) / float(SAMPLES)) - 0.5;
    float gaussian = exp(-t * t * mix(8.0, 1.7, uTypeBlurDispersion));

    vec2 offset = vec2(0.0);

    if (mStrength > 0.002) {
      if (uTypeBlurMode == 0) {
        offset += dir * t * mStrength * 0.24;
      } else if (uTypeBlurMode == 1) {
        vec2 fromCenter = uv - uTypeCenter;
        offset += fromCenter * t * mStrength * 0.38;
      } else if (uTypeBlurMode == 2) {
        vec2 p = uv - uTypeCenter;
        p.x *= aspect;
        float a = t * mStrength * 0.65;
        float ca = cos(a);
        float sa = sin(a);
        vec2 rp = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);
        rp.x /= aspect;
        offset += (rp + uTypeCenter) - uv;
      } else {
        float waveArg = uv.y * 18.0 + phase * 6.28318 + uSeed;
        float wx = sin(waveArg + t * 3.0) * 0.14 * mStrength;
        float wy = cos(uv.x * 10.0 - phase * 6.28318) * 0.04 * mStrength;
        offset += (dir * t * mStrength * 0.20) + vec2(wx / aspect, wy) * abs(t * 2.0);
      }
    }

    float ga = fi * 2.39996323 + jitter * 6.28318;
    float diskR = sqrt((fi + 0.5) / float(SAMPLES));
    if (optBlur > 0.002) {
      offset += vec2(cos(ga) / aspect, sin(ga)) * diskR * optBlur * 0.055;
    }

    vec4 s = sampleType(uv + offset);
    accum += vec4(s.rgb * s.a, s.a) * gaussian;
    weightSum += gaussian;

    if (bleedSpread > 0.002) {
      float bRad = diskR * bleedSpread * 0.026;
      vec2 bOff = vec2(cos(ga) / aspect, sin(ga)) * bRad;
      vec4 bs = sampleType(uv + offset * 0.6 + bOff);
      float bw = exp(-diskR * diskR * 2.2);
      bleedAlphaAccum += bs.a * bw;
      bleedColorAccum += bs.rgb * bs.a * bw;
      bleedWeightSum += bw;
    }
  }

  vec4 blurredPremul = accum / max(0.0001, weightSum);
  float baseAlpha = blurredPremul.a;
  vec3 baseRgb = baseAlpha > 0.0005 ? blurredPremul.rgb / baseAlpha : vec3(0.0);

  if (bleedSpread > 0.002) {
    float fieldA = bleedAlphaAccum / max(0.0001, bleedWeightSum);
    vec3 bleedRgb = bleedAlphaAccum > 0.0005 ? bleedColorAccum / bleedAlphaAccum : baseRgb;

    float fineGrain = hash12(gl_FragCoord.xy * 0.85 + vec2(uSeed * 7.3));
    float organicMod = mix(bleedFieldNoise, fineGrain, 0.35) - 0.5;

    float thresholdCenter = mix(0.46, 0.14, uInkThreshold);
    float edgeSoftness = mix(0.24, 0.035, uInkThreshold) + optBlur * 0.18;
    float perturbedField = fieldA + organicMod * uInkRoughness * 0.42 + bleedSpread * 0.12;

    float bledCore = smoothstep(
      thresholdCenter - edgeSoftness,
      thresholdCenter + edgeSoftness,
      perturbedField
    );

    float capillaryHalo = smoothstep(0.02, 0.58, fieldA) * bleedSpread * 0.55;
    float edgeBand = bledCore * (1.0 - bledCore) * 4.0;
    float speckle = (fineGrain - 0.5) * uInkRoughness * 0.55 * edgeBand;

    float finalAlpha = clamp(max(baseAlpha, max(bledCore, capillaryHalo)) + speckle, 0.0, 1.0);
    finalAlpha = mix(baseAlpha, finalAlpha, smoothstep(0.0, 0.18, bleedSpread));
    vec3 finalRgb = mix(baseRgb, bleedRgb, clamp(bleedSpread, 0.0, 1.0));

    fragColor = vec4(finalRgb, finalAlpha);
  } else {
    fragColor = vec4(baseRgb, clamp(baseAlpha, 0.0, 1.0));
  }
}
`;

/**
 * Pass B: Main Thermal Camera + Global Motion Blur + Slices + Pixelation + Halftone
 * Renders into mainFbo so Pass C can perform crisp RGB Chromatic Aberration & ASCII Shader.
 */
const MAIN_FRAGMENT_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSource;
uniform sampler2D uTypeProcessed;
uniform float uTypeEnabled;
uniform float uTypePassThrough;

uniform vec2 uResolution;
uniform float uTime;
uniform float uSeed;

// Media tone
uniform float uBrightness;
uniform float uContrast;
uniform float uInvertSource;

// Thermal camera
uniform float uThermalEnabled;
uniform float uThermalIntensity;
uniform float uThermalShift;
uniform float uThermalExposure;
uniform float uThermalBloom;
uniform float uThermalInvert;
uniform vec3 uStop0;
uniform vec3 uStop1;
uniform vec3 uStop2;
uniform vec3 uStop3;
uniform vec3 uStop4;

// Motion blur
uniform float uBlurEnabled;
uniform int uBlurMode;
uniform float uBlurStrength;
uniform float uBlurAngle;
uniform float uBlurDispersion;
uniform float uWaveFreq;

// Optical FX (pre-post)
uniform float uSliceDisp;
uniform float uSliceCount;
uniform float uPixelate;
uniform float uPixelateBands;
uniform float uHalftone;
uniform float uSoftFocus;

// Animation
uniform int uAnimMode;
uniform float uAnimAmp;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

vec3 sampleThermalRamp(float t) {
  float x = clamp(t, 0.0, 1.0);
  if (x < 0.25) return mix(uStop0, uStop1, smoothstep(0.0, 0.25, x));
  if (x < 0.50) return mix(uStop1, uStop2, smoothstep(0.25, 0.50, x));
  if (x < 0.75) return mix(uStop2, uStop3, smoothstep(0.50, 0.75, x));
  return mix(uStop3, uStop4, smoothstep(0.75, 1.0, x));
}

vec2 applySliceDisplacement(vec2 uv, float phase) {
  if (uSliceDisp <= 0.001) return uv;
  float count = max(3.0, floor(uSliceCount));
  float bandY = floor(uv.y * count);
  float bandX = floor(uv.x * max(2.0, floor(count * 0.55)));

  float rY = hash11(bandY + uSeed * 1.37) - 0.5;
  float rX = hash11(bandX + uSeed * 2.13 + bandY * 0.31) - 0.5;
  float gate = step(0.32, hash11(bandY * 1.7 + uSeed));

  float animShift = (uAnimMode == 3) ? sin(phase * 6.28318 + bandY * 1.4) * uAnimAmp * 0.45 : 0.0;

  vec2 shifted = uv;
  shifted.x += (rY * 0.16 * uSliceDisp + animShift * 0.06 * uSliceDisp) * gate;
  shifted.y += (rX * 0.05 * uSliceDisp) * step(0.62, hash11(bandX * 3.1 + bandY + uSeed));
  return shifted;
}

vec2 applyPixelation(vec2 uv, float phase) {
  if (uPixelate <= 0.001) return uv;

  float mask = 1.0;
  if (uPixelateBands > 0.5) {
    float bandIdx = floor(uv.y * 9.0);
    float bandHash = hash11(bandIdx * 3.7 + uSeed);
    float sweep = sin(uv.y * 6.28318 + phase * 6.28318) * 0.5 + 0.5;
    mask = step(0.46, mix(bandHash, sweep, uAnimAmp * 0.35));
  }

  if (mask < 0.5) return uv;

  float cellSize = mix(4.0, 44.0, uPixelate * uPixelate);
  vec2 grid = uResolution / cellSize;
  return (floor(uv * grid) + 0.5) / grid;
}

vec3 sampleSourceTone(vec2 uv) {
  vec2 cUv = clamp(uv, vec2(0.001), vec2(0.999));
  vec3 c = texture(uSource, cUv).rgb;

  if (uTypeEnabled > 0.5 && uTypePassThrough > 0.5) {
    vec4 tSample = texture(uTypeProcessed, vec2(cUv.x, 1.0 - cUv.y));
    c = mix(c, tSample.rgb, tSample.a);
  }

  c = (c - 0.5) * uContrast + 0.5 + uBrightness;
  c = clamp(c, 0.0, 1.0);
  if (uInvertSource > 0.5) c = 1.0 - c;
  return c;
}

vec3 computeMotionBlur(vec2 uv, float phase, float jitter) {
  float aspect = uResolution.x / max(1.0, uResolution.y);
  float animPulse = sin(phase * 6.28318) * uAnimAmp;

  float strength = uBlurEnabled > 0.5 ? uBlurStrength : 0.0;
  if (uAnimMode == 1 || uAnimMode == 4) {
    strength = clamp(strength + animPulse * 0.16, 0.0, 1.2);
  }

  float soft = uSoftFocus;
  if (uAnimMode == 0) {
    soft = clamp(soft + animPulse * 0.12, 0.0, 1.0);
  }

  if (strength <= 0.002 && soft <= 0.002) {
    return sampleSourceTone(uv);
  }

  const int SAMPLES = 28;
  vec3 accum = vec3(0.0);
  float weightSum = 0.0;

  float angleRad = radians(uBlurAngle + (uAnimMode == 1 ? animPulse * 24.0 : 0.0));
  vec2 dir = vec2(cos(angleRad) / aspect, sin(angleRad));

  for (int i = 0; i < SAMPLES; i++) {
    float fi = float(i);
    float t = ((fi + jitter) / float(SAMPLES)) - 0.5;
    float gaussian = exp(-t * t * mix(8.5, 1.8, uBlurDispersion));

    vec2 offset = vec2(0.0);

    if (strength > 0.002) {
      if (uBlurMode == 0) {
        offset += dir * t * strength * 0.24;
      } else if (uBlurMode == 1) {
        vec2 fromCenter = uv - vec2(0.5);
        offset += fromCenter * t * strength * 0.36;
      } else if (uBlurMode == 2) {
        vec2 p = uv - vec2(0.5);
        p.x *= aspect;
        float a = t * strength * 0.72;
        float ca = cos(a);
        float sa = sin(a);
        vec2 rp = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);
        rp.x /= aspect;
        offset += (rp + vec2(0.5)) - uv;
      } else {
        float waveArg = uv.y * uWaveFreq * 6.28318 + phase * 6.28318 + uSeed;
        float waveX = sin(waveArg + t * 3.2) * 0.16 * strength;
        float waveY = cos(uv.x * uWaveFreq * 3.14159 - phase * 6.28318) * 0.05 * strength;
        vec2 windDir = vec2(cos(angleRad), sin(angleRad));
        offset += (windDir * t * strength * 0.22) + vec2(waveX / aspect, waveY) * abs(t * 2.0);
      }
    }

    if (soft > 0.002) {
      float ga = fi * 2.39996323 + jitter * 6.28318;
      float r = sqrt((fi + 0.5) / float(SAMPLES)) * soft * 0.055;
      offset += vec2(cos(ga) / aspect, sin(ga)) * r;
    }

    accum += sampleSourceTone(uv + offset) * gaussian;
    weightSum += gaussian;
  }

  return accum / max(0.0001, weightSum);
}

void main() {
  float phase = fract(uTime);
  float jitter = hash12(gl_FragCoord.xy + vec2(phase * 113.0, uSeed * 17.0));

  vec2 baseUv = applySliceDisplacement(vUv, phase);
  baseUv = applyPixelation(baseUv, phase);

  if (uAnimMode == 4 && uAnimAmp > 0.01) {
    float w = sin(baseUv.y * 8.0 + phase * 6.28318) * 0.008 * uAnimAmp;
    baseUv.x += w;
  }

  vec3 blurred = computeMotionBlur(baseUv, phase, jitter);

  float bloomLum = 0.0;
  if (uThermalBloom > 0.005) {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    float bRad = uThermalBloom * 0.065;
    vec3 bAcc = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float ang = float(i) * 0.78539816 + jitter * 0.785;
      vec2 bOff = vec2(cos(ang) / aspect, sin(ang)) * bRad;
      bAcc += sampleSourceTone(baseUv + bOff);
    }
    bAcc /= 8.0;
    bloomLum = dot(bAcc, vec3(0.299, 0.587, 0.114));
  }

  vec3 finalColor = blurred;
  if (uThermalEnabled > 0.5) {
    float lum = dot(blurred, vec3(0.299, 0.587, 0.114));

    if (uThermalBloom > 0.005) {
      lum = mix(lum, bloomLum, uThermalBloom * 0.42);
    }

    float animShift = (uAnimMode == 2) ? sin(phase * 6.28318) * uAnimAmp * 0.14 : 0.0;
    float t = pow(clamp(lum, 0.0, 1.0), 1.0 / max(0.2, uThermalExposure));
    t = clamp(t + uThermalShift + animShift, 0.0, 1.0);

    if (uThermalInvert > 0.5) {
      t = 1.0 - t;
    }

    vec3 thermalCol = sampleThermalRamp(t);

    if (uSliceDisp > 0.08) {
      float count = max(3.0, floor(uSliceCount));
      float bandEdge = fract(vUv.y * count);
      float seam = smoothstep(0.0, 0.015, bandEdge) * smoothstep(1.0, 0.985, bandEdge);
      float bandTint = (hash11(floor(vUv.y * count) + uSeed * 4.1) - 0.5) * 0.06 * uSliceDisp;
      thermalCol += bandTint;
      thermalCol = mix(thermalCol * 0.92 + 0.05, thermalCol, seam);
    }

    finalColor = mix(blurred, thermalCol, uThermalIntensity);
  }

  if (uHalftone > 0.005) {
    float dotScale = mix(130.0, 65.0, uHalftone);
    vec2 aspectScale = vec2(uResolution.x / uResolution.y, 1.0);
    vec2 cell = fract(vUv * aspectScale * dotScale) - 0.5;
    float lumOut = dot(finalColor, vec3(0.299, 0.587, 0.114));
    float radius = (1.0 - lumOut) * 0.48;
    float dist = length(cell);
    float dotMask = smoothstep(radius + 0.06, radius - 0.06, dist);
    vec3 dotColor = finalColor * mix(1.0, 0.52, dotMask);
    finalColor = mix(finalColor, dotColor, uHalftone * 0.72);
  }

  // Composite Pass A Type FX over the thermal output when passThroughShader is false
  if (uTypeEnabled > 0.5 && uTypePassThrough < 0.5) {
    vec4 tOver = texture(uTypeProcessed, vec2(vUv.x, 1.0 - vUv.y));
    finalColor = mix(finalColor, tOver.rgb, tOver.a);
  }

  fragColor = vec4(clamp(finalColor, 0.0, 1.0), 1.0);
}
`;

/**
 * Pass C: Optical Post-Processing Shader
 * True directional + radial RGB Chromatic Aberration prism split,
 * GPU 16-glyph ASCII Shader Effect, Photographic Film Grain, and Vignette.
 */
const POST_FRAGMENT_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uMainTex;
uniform sampler2D uAsciiAtlas;
uniform vec2 uResolution;
uniform float uTime;
uniform float uSeed;

uniform float uChromatic;
uniform float uChromaticAngle;

uniform float uAsciiAmount;
uniform float uAsciiCellSize;
uniform float uAsciiContrast;
uniform int uAsciiColorMode; // 0 thermal, 1 monochrome, 2 phosphor
uniform float uThermalInvert;

uniform float uGrain;
uniform float uVignette;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 sampleChromatic(vec2 uv) {
  if (uChromatic <= 0.002) {
    return texture(uMainTex, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
  }

  float aspect = uResolution.x / max(1.0, uResolution.y);
  float ang = radians(uChromaticAngle);
  vec2 dirAxis = vec2(cos(ang) / aspect, sin(ang));

  // Combine radial optical lens dispersion with user-controlled directional prism axis
  vec2 fromCenter = uv - vec2(0.5);
  float radialDist = length(fromCenter);
  vec2 prismVec = normalize(mix(dirAxis, fromCenter + vec2(0.0001), 0.35));
  float shift = uChromatic * (0.014 + radialDist * 0.018);

  vec2 uvR = clamp(uv + prismVec * shift, vec2(0.001), vec2(0.999));
  vec2 uvG = clamp(uv, vec2(0.001), vec2(0.999));
  vec2 uvB = clamp(uv - prismVec * shift, vec2(0.001), vec2(0.999));

  // Secondary intermediate prism taps for smooth spectral lens fringe
  vec3 cR = texture(uMainTex, uvR).rgb;
  vec3 cRG = texture(uMainTex, mix(uvR, uvG, 0.5)).rgb;
  vec3 cG = texture(uMainTex, uvG).rgb;
  vec3 cGB = texture(uMainTex, mix(uvG, uvB, 0.5)).rgb;
  vec3 cB = texture(uMainTex, uvB).rgb;

  return vec3(
    cR.r * 0.72 + cRG.r * 0.28,
    cG.g * 0.70 + (cRG.g + cGB.g) * 0.15,
    cB.b * 0.72 + cGB.b * 0.28
  );
}

void main() {
  // Note: uMainTex was rendered into FBO with standard GL orientation, so sample with vUv (uFlipY = 0)
  vec3 color = sampleChromatic(vUv);

  // GPU ASCII Shader Effect
  if (uAsciiAmount > 0.002) {
    float cellPx = max(6.0, uAsciiCellSize);
    vec2 cellCount = uResolution / vec2(cellPx * 0.72, cellPx);
    vec2 cellIdx = floor(vUv * cellCount);
    vec2 cellCenterUv = (cellIdx + 0.5) / cellCount;
    vec2 localUv = fract(vUv * cellCount);
    // Flip Y for 2D canvas glyph atlas orientation
    localUv.y = 1.0 - localUv.y;

    vec3 cellCol = sampleChromatic(cellCenterUv);
    float lum = dot(cellCol, vec3(0.299, 0.587, 0.114));
    lum = clamp((lum - 0.5) * uAsciiContrast + 0.5, 0.0, 1.0);

    // Map luminance to 16 crisp ASCII glyphs in horizontal atlas
    // On light thermal backgrounds (uThermalInvert < 0.5), dark subjects get denser glyphs!
    float density = (uAsciiColorMode == 2) ? lum : (1.0 - lum);
    if (uThermalInvert > 0.5 && uAsciiColorMode != 2) {
      density = lum;
    }

    float glyphCount = 16.0;
    float glyphIdx = clamp(floor(density * (glyphCount - 0.001)), 0.0, glyphCount - 1.0);
    vec2 atlasUv = vec2((glyphIdx + localUv.x) / glyphCount, localUv.y);
    float glyphMask = texture(uAsciiAtlas, atlasUv).r;

    vec3 asciiOut;
    if (uAsciiColorMode == 0) {
      // Thermal color mode: crisp glyphs inherit thermal palette color over tinted studio ground
      vec3 bgTone = uThermalInvert > 0.5 ? vec3(0.03, 0.04, 0.06) : vec3(0.95, 0.96, 0.97);
      vec3 glyphCol = mix(cellCol * 0.85, cellCol * 1.15, glyphMask);
      asciiOut = mix(bgTone, glyphCol, glyphMask);
    } else if (uAsciiColorMode == 1) {
      // Monochrome editorial print mode
      vec3 bgTone = uThermalInvert > 0.5 ? vec3(0.04, 0.04, 0.05) : vec3(0.94, 0.95, 0.94);
      vec3 inkTone = uThermalInvert > 0.5 ? vec3(0.93, 0.95, 0.96) : vec3(0.05, 0.06, 0.08);
      asciiOut = mix(bgTone, inkTone, glyphMask);
    } else {
      // Phosphor terminal mode
      vec3 bgTone = vec3(0.02, 0.05, 0.03);
      vec3 glowTone = mix(vec3(0.04, 0.55, 0.16), vec3(0.55, 1.0, 0.45), lum);
      asciiOut = mix(bgTone, glowTone, glyphMask);
    }

    color = mix(color, asciiOut, uAsciiAmount);
  }

  // Analog Photographic Film Grain
  if (uGrain > 0.002) {
    float g1 = hash12(gl_FragCoord.xy + vec2(fract(uTime * 19.0) * 97.0, uSeed * 13.0)) - 0.5;
    float g2 = hash12(gl_FragCoord.xy * 0.5 + vec2(uSeed * 29.0, fract(uTime * 7.0) * 53.0)) - 0.5;
    float grainVal = (g1 * 0.7 + g2 * 0.3) * uGrain * 0.24;
    color += grainVal;
  }

  // Optical Vignette
  if (uVignette > 0.005) {
    vec2 d = (vUv - 0.5) * 1.414;
    float vig = 1.0 - dot(d, d) * uVignette;
    color *= clamp(vig, 0.15, 1.0);
  }

  fragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0.5, 0.5, 0.5];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Falha ao criar shader WebGL2.');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Erro de compilação GLSL: ${log}`);
  }
  return shader;
}

function createProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error('Falha ao criar programa WebGL2.');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(`Erro ao linkar programa WebGL2: ${gl.getProgramInfoLog(prog)}`);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

function createLinearTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const tex = gl.createTexture();
  if (!tex) throw new Error('Falha ao criar textura WebGL2.');
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

/**
 * Generates a crisp 16-glyph monospace ASCII texture atlas ordered from lightest to densest.
 */
function createAsciiAtlasTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const glyphs = [' ', '.', ':', '-', '=', '+', '*', 'x', '#', '%', '0', '8', 'M', 'W', '@', '█'];
  const cellW = 48;
  const cellH = 64;

  const canvas = document.createElement('canvas');
  canvas.width = cellW * glyphs.length;
  canvas.height = cellH;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 48px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    glyphs.forEach((ch, idx) => {
      if (ch === '█') {
        ctx.fillRect(idx * cellW + 4, 6, cellW - 8, cellH - 12);
      } else {
        ctx.fillText(ch, idx * cellW + cellW * 0.5, cellH * 0.54);
      }
    });
  }

  const tex = createLinearTexture(gl);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  return tex;
}

export class ThermalStudioEngine {
  private outputCanvas: HTMLCanvasElement;
  private outputCtx: CanvasRenderingContext2D;
  private glCanvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;

  private sourceCanvas: HTMLCanvasElement;
  private sourceCtx: CanvasRenderingContext2D;
  private typeCanvas: HTMLCanvasElement;
  private typeCtx: CanvasRenderingContext2D;

  private typeProgram: WebGLProgram;
  private mainProgram: WebGLProgram;
  private postProgram: WebGLProgram;
  private vao: WebGLVertexArrayObject | null;

  private sourceTexture: WebGLTexture;
  private typeSourceTexture: WebGLTexture;
  private typeProcessedTexture: WebGLTexture;
  private mainOutputTexture: WebGLTexture;
  private asciiAtlasTexture: WebGLTexture;

  private typeFbo: WebGLFramebuffer;
  private mainFbo: WebGLFramebuffer;

  private typeUniforms: Record<string, WebGLUniformLocation | null> = {};
  private mainUniforms: Record<string, WebGLUniformLocation | null> = {};
  private postUniforms: Record<string, WebGLUniformLocation | null> = {};

  private currentWidth = 0;
  private currentHeight = 0;

  constructor(outputCanvas: HTMLCanvasElement) {
    this.outputCanvas = outputCanvas;
    const outCtx = outputCanvas.getContext('2d', { alpha: false });
    if (!outCtx) throw new Error('Não foi possível inicializar o contexto 2D de saída.');
    this.outputCtx = outCtx;

    this.sourceCanvas = document.createElement('canvas');
    const srcCtx = this.sourceCanvas.getContext('2d', { willReadFrequently: false });
    if (!srcCtx) throw new Error('Não foi possível inicializar o canvas de origem.');
    this.sourceCtx = srcCtx;

    this.typeCanvas = document.createElement('canvas');
    const tCtx = this.typeCanvas.getContext('2d', { willReadFrequently: false });
    if (!tCtx) throw new Error('Não foi possível inicializar o canvas de tipografia.');
    this.typeCtx = tCtx;

    this.glCanvas = document.createElement('canvas');
    const gl = this.glCanvas.getContext('webgl2', {
      preserveDrawingBuffer: true,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 não suportado neste navegador.');
    }
    this.gl = gl;

    this.typeProgram = createProgram(gl, VERTEX_SHADER_SRC, TYPE_FX_FRAGMENT_SRC);
    this.mainProgram = createProgram(gl, VERTEX_SHADER_SRC, MAIN_FRAGMENT_SRC);
    this.postProgram = createProgram(gl, VERTEX_SHADER_SRC, POST_FRAGMENT_SRC);
    this.vao = gl.createVertexArray();

    this.sourceTexture = createLinearTexture(gl);
    this.typeSourceTexture = createLinearTexture(gl);
    this.typeProcessedTexture = createLinearTexture(gl);
    this.mainOutputTexture = createLinearTexture(gl);
    this.asciiAtlasTexture = createAsciiAtlasTexture(gl);

    const tFbo = gl.createFramebuffer();
    const mFbo = gl.createFramebuffer();
    if (!tFbo || !mFbo) throw new Error('Falha ao criar framebuffers WebGL2.');
    this.typeFbo = tFbo;
    this.mainFbo = mFbo;

    const typeUniformNames = [
      'uFlipY',
      'uTypeSource',
      'uResolution',
      'uTypeCenter',
      'uTime',
      'uSeed',
      'uTypeBlur',
      'uInkBleed',
      'uInkThreshold',
      'uInkRoughness',
      'uTypeBlurMode',
      'uTypeBlurStrength',
      'uTypeBlurAngle',
      'uTypeBlurDispersion',
      'uTypeAnimMode',
      'uTypeAnimSpeed',
      'uTypeAnimAmp',
    ];
    for (const name of typeUniformNames) {
      this.typeUniforms[name] = gl.getUniformLocation(this.typeProgram, name);
    }

    const mainUniformNames = [
      'uFlipY',
      'uSource',
      'uTypeProcessed',
      'uTypeEnabled',
      'uTypePassThrough',
      'uResolution',
      'uTime',
      'uSeed',
      'uBrightness',
      'uContrast',
      'uInvertSource',
      'uThermalEnabled',
      'uThermalIntensity',
      'uThermalShift',
      'uThermalExposure',
      'uThermalBloom',
      'uThermalInvert',
      'uStop0',
      'uStop1',
      'uStop2',
      'uStop3',
      'uStop4',
      'uBlurEnabled',
      'uBlurMode',
      'uBlurStrength',
      'uBlurAngle',
      'uBlurDispersion',
      'uWaveFreq',
      'uSliceDisp',
      'uSliceCount',
      'uPixelate',
      'uPixelateBands',
      'uHalftone',
      'uSoftFocus',
      'uAnimMode',
      'uAnimAmp',
    ];
    for (const name of mainUniformNames) {
      this.mainUniforms[name] = gl.getUniformLocation(this.mainProgram, name);
    }

    const postUniformNames = [
      'uFlipY',
      'uMainTex',
      'uAsciiAtlas',
      'uResolution',
      'uTime',
      'uSeed',
      'uChromatic',
      'uChromaticAngle',
      'uAsciiAmount',
      'uAsciiCellSize',
      'uAsciiContrast',
      'uAsciiColorMode',
      'uThermalInvert',
      'uGrain',
      'uVignette',
    ];
    for (const name of postUniformNames) {
      this.postUniforms[name] = gl.getUniformLocation(this.postProgram, name);
    }
  }

  public resize(width: number, height: number) {
    const w = Math.max(64, Math.round(width));
    const h = Math.max(64, Math.round(height));
    if (w === this.currentWidth && h === this.currentHeight) return;

    this.currentWidth = w;
    this.currentHeight = h;

    this.outputCanvas.width = w;
    this.outputCanvas.height = h;
    this.sourceCanvas.width = w;
    this.sourceCanvas.height = h;
    this.typeCanvas.width = w;
    this.typeCanvas.height = h;
    this.glCanvas.width = w;
    this.glCanvas.height = h;

    const gl = this.gl;

    // Pass A FBO (Type FX)
    gl.bindTexture(gl.TEXTURE_2D, this.typeProcessedTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.typeFbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      this.typeProcessedTexture,
      0
    );

    // Pass B FBO (Thermal + Global Motion)
    gl.bindTexture(gl.TEXTURE_2D, this.mainOutputTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.mainFbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      this.mainOutputTexture,
      0
    );

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  public render(
    state: StudioState,
    mediaElement: HTMLImageElement | HTMLVideoElement | null,
    timePhase: number,
    showOriginal = false
  ) {
    const w = this.currentWidth;
    const h = this.currentHeight;
    if (w === 0 || h === 0) return;

    renderSourceComposite(this.sourceCtx, w, h, state, mediaElement, timePhase);
    renderTypographySource(this.typeCtx, w, h, state, timePhase);

    if (showOriginal) {
      this.outputCtx.drawImage(this.sourceCanvas, 0, 0, w, h);
      if (state.typography.enabled) {
        this.outputCtx.drawImage(this.typeCanvas, 0, 0, w, h);
      }
      return;
    }

    const gl = this.gl;
    gl.viewport(0, 0, w, h);
    gl.bindVertexArray(this.vao);

    const hasType = state.typography.enabled && state.typography.text.trim().length > 0;

    // PASS A: Typography FX (Type Motion Blur + Type Blur + Inkbleed + Type Motion)
    if (hasType) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.typeFbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(this.typeProgram);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.typeSourceTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.typeCanvas);

      gl.uniform1f(this.typeUniforms.uFlipY, 1.0);
      gl.uniform1i(this.typeUniforms.uTypeSource, 0);
      gl.uniform2f(this.typeUniforms.uResolution, w, h);
      gl.uniform2f(this.typeUniforms.uTypeCenter, state.typography.x, state.typography.y);
      gl.uniform1f(this.typeUniforms.uTime, timePhase);
      gl.uniform1f(this.typeUniforms.uSeed, state.seed);

      gl.uniform1f(this.typeUniforms.uTypeBlur, state.typography.blur);
      gl.uniform1f(this.typeUniforms.uInkBleed, state.typography.inkBleed);
      gl.uniform1f(this.typeUniforms.uInkThreshold, state.typography.inkThreshold);
      gl.uniform1f(this.typeUniforms.uInkRoughness, state.typography.inkRoughness);

      const typeBlurModeIdx =
        state.typography.motionBlurMode === 'directional'
          ? 0
          : state.typography.motionBlurMode === 'radial'
          ? 1
          : state.typography.motionBlurMode === 'rotational'
          ? 2
          : 3;

      gl.uniform1i(this.typeUniforms.uTypeBlurMode, typeBlurModeIdx);
      gl.uniform1f(this.typeUniforms.uTypeBlurStrength, state.typography.motionBlurStrength);
      gl.uniform1f(this.typeUniforms.uTypeBlurAngle, state.typography.motionBlurAngle);
      gl.uniform1f(this.typeUniforms.uTypeBlurDispersion, state.typography.motionBlurDispersion);

      const typeAnimIdx =
        state.typography.motionAnimMode === 'none'
          ? 0
          : state.typography.motionAnimMode === 'drift'
          ? 1
          : state.typography.motionAnimMode === 'wave'
          ? 2
          : state.typography.motionAnimMode === 'tracking_pulse'
          ? 3
          : 4;

      gl.uniform1i(this.typeUniforms.uTypeAnimMode, typeAnimIdx);
      gl.uniform1f(this.typeUniforms.uTypeAnimSpeed, state.typography.motionAnimSpeed);
      gl.uniform1f(
        this.typeUniforms.uTypeAnimAmp,
        state.animation.playing ? state.typography.motionAnimAmplitude : 0
      );

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // PASS B: Main Thermal + Global Motion Blur + Slices + Pixelation + Halftone -> mainFbo
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.mainFbo);
    gl.useProgram(this.mainProgram);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.sourceCanvas);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.typeProcessedTexture);

    gl.uniform1f(this.mainUniforms.uFlipY, 1.0);
    gl.uniform1i(this.mainUniforms.uSource, 0);
    gl.uniform1i(this.mainUniforms.uTypeProcessed, 1);
    gl.uniform1f(this.mainUniforms.uTypeEnabled, hasType ? 1.0 : 0.0);
    gl.uniform1f(this.mainUniforms.uTypePassThrough, state.typography.passThroughShader ? 1.0 : 0.0);

    gl.uniform2f(this.mainUniforms.uResolution, w, h);
    gl.uniform1f(this.mainUniforms.uTime, timePhase);
    gl.uniform1f(this.mainUniforms.uSeed, state.seed);

    gl.uniform1f(this.mainUniforms.uBrightness, state.media.brightness);
    gl.uniform1f(this.mainUniforms.uContrast, state.media.contrast);
    gl.uniform1f(this.mainUniforms.uInvertSource, state.media.invertSource ? 1 : 0);

    let stops: [number, number, number][];
    if (state.thermal.palette === 'custom') {
      const c0 = hexToRgb01(state.thermal.customCold);
      const c2 = hexToRgb01(state.thermal.customMid);
      const c4 = hexToRgb01(state.thermal.customHot);
      const c1: [number, number, number] = [
        (c0[0] + c2[0]) * 0.5,
        (c0[1] + c2[1]) * 0.5,
        (c0[2] + c2[2]) * 0.5,
      ];
      const c3: [number, number, number] = [
        (c2[0] + c4[0]) * 0.5,
        (c2[1] + c4[1]) * 0.5,
        (c2[2] + c4[2]) * 0.5,
      ];
      stops = [c0, c1, c2, c3, c4];
    } else {
      stops = getPaletteById(state.thermal.palette).stops;
    }

    gl.uniform1f(this.mainUniforms.uThermalEnabled, state.thermal.enabled ? 1 : 0);
    gl.uniform1f(this.mainUniforms.uThermalIntensity, state.thermal.intensity);
    gl.uniform1f(this.mainUniforms.uThermalShift, state.thermal.shift);
    gl.uniform1f(this.mainUniforms.uThermalExposure, state.thermal.exposure);
    gl.uniform1f(this.mainUniforms.uThermalBloom, state.thermal.bloom);
    gl.uniform1f(this.mainUniforms.uThermalInvert, state.thermal.invertMap ? 1 : 0);

    gl.uniform3fv(this.mainUniforms.uStop0, stops[0]);
    gl.uniform3fv(this.mainUniforms.uStop1, stops[1]);
    gl.uniform3fv(this.mainUniforms.uStop2, stops[2]);
    gl.uniform3fv(this.mainUniforms.uStop3, stops[3]);
    gl.uniform3fv(this.mainUniforms.uStop4, stops[4]);

    const blurModeIndex =
      state.motionBlur.mode === 'directional'
        ? 0
        : state.motionBlur.mode === 'radial'
        ? 1
        : state.motionBlur.mode === 'rotational'
        ? 2
        : 3;

    gl.uniform1f(this.mainUniforms.uBlurEnabled, state.motionBlur.enabled ? 1 : 0);
    gl.uniform1i(this.mainUniforms.uBlurMode, blurModeIndex);
    gl.uniform1f(this.mainUniforms.uBlurStrength, state.motionBlur.strength);
    gl.uniform1f(this.mainUniforms.uBlurAngle, state.motionBlur.angle);
    gl.uniform1f(this.mainUniforms.uBlurDispersion, state.motionBlur.dispersion);
    gl.uniform1f(this.mainUniforms.uWaveFreq, state.motionBlur.waveFrequency);

    gl.uniform1f(this.mainUniforms.uSliceDisp, state.optical.sliceDisplacement);
    gl.uniform1f(this.mainUniforms.uSliceCount, state.optical.sliceCount);
    gl.uniform1f(this.mainUniforms.uPixelate, state.optical.pixelateAmount);
    gl.uniform1f(this.mainUniforms.uPixelateBands, state.optical.pixelateBands ? 1 : 0);
    gl.uniform1f(this.mainUniforms.uHalftone, state.optical.halftone);
    gl.uniform1f(this.mainUniforms.uSoftFocus, state.optical.softFocus);

    const animModeIndex =
      state.animation.mode === 'breathe'
        ? 0
        : state.animation.mode === 'drift'
        ? 1
        : state.animation.mode === 'spectral_pulse'
        ? 2
        : state.animation.mode === 'kinetic_sweep'
        ? 3
        : 4;

    gl.uniform1i(this.mainUniforms.uAnimMode, animModeIndex);
    gl.uniform1f(this.mainUniforms.uAnimAmp, state.animation.playing ? state.animation.amplitude : 0);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // PASS C: Optical Post-Processing (Chromatic Prism + ASCII Shader + Grain + Vignette) -> screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(this.postProgram);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.mainOutputTexture);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.asciiAtlasTexture);

    gl.uniform1f(this.postUniforms.uFlipY, 0.0);
    gl.uniform1i(this.postUniforms.uMainTex, 0);
    gl.uniform1i(this.postUniforms.uAsciiAtlas, 1);
    gl.uniform2f(this.postUniforms.uResolution, w, h);
    gl.uniform1f(this.postUniforms.uTime, timePhase);
    gl.uniform1f(this.postUniforms.uSeed, state.seed);

    gl.uniform1f(this.postUniforms.uChromatic, state.optical.chromaticAberration);
    gl.uniform1f(this.postUniforms.uChromaticAngle, state.optical.chromaticAngle);

    // Scale ASCII cell size proportionally to output resolution so 2K/4K exports match preview!
    const resScale = Math.min(w, h) / 1080;
    const asciiModeIdx =
      state.optical.asciiColorMode === 'thermal'
        ? 0
        : state.optical.asciiColorMode === 'monochrome'
        ? 1
        : 2;

    gl.uniform1f(this.postUniforms.uAsciiAmount, state.optical.asciiAmount);
    gl.uniform1f(this.postUniforms.uAsciiCellSize, state.optical.asciiCellSize * resScale);
    gl.uniform1f(this.postUniforms.uAsciiContrast, state.optical.asciiContrast);
    gl.uniform1i(this.postUniforms.uAsciiColorMode, asciiModeIdx);
    gl.uniform1f(this.postUniforms.uThermalInvert, state.thermal.invertMap ? 1 : 0);

    gl.uniform1f(this.postUniforms.uGrain, state.optical.grain);
    gl.uniform1f(this.postUniforms.uVignette, state.optical.vignette);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Copy final WebGL output to 2D output canvas + draw crisp editorial overlay
    this.outputCtx.drawImage(this.glCanvas, 0, 0, w, h);

    if (state.typography.editorialOverlay) {
      drawEditorialOverlay(this.outputCtx, state, w, h);
    }
  }

  public async renderHighResBlob(
    state: StudioState,
    mediaElement: HTMLImageElement | HTMLVideoElement | null,
    targetWidth: number,
    targetHeight: number,
    timePhase: number,
    mimeType: 'image/png' | 'image/jpeg' | 'image/webp' = 'image/png',
    quality = 0.96
  ): Promise<Blob> {
    const tempCanvas = document.createElement('canvas');
    const tempEngine = new ThermalStudioEngine(tempCanvas);
    try {
      tempEngine.resize(targetWidth, targetHeight);
      tempEngine.render(state, mediaElement, timePhase, false);

      return await new Promise<Blob>((resolve, reject) => {
        tempCanvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Falha ao gerar arquivo de imagem.'));
          },
          mimeType,
          quality
        );
      });
    } finally {
      tempEngine.dispose();
    }
  }

  public dispose() {
    const gl = this.gl;
    gl.deleteTexture(this.sourceTexture);
    gl.deleteTexture(this.typeSourceTexture);
    gl.deleteTexture(this.typeProcessedTexture);
    gl.deleteTexture(this.mainOutputTexture);
    gl.deleteTexture(this.asciiAtlasTexture);
    gl.deleteFramebuffer(this.typeFbo);
    gl.deleteFramebuffer(this.mainFbo);
    if (this.vao) gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.typeProgram);
    gl.deleteProgram(this.mainProgram);
    gl.deleteProgram(this.postProgram);
  }
}
