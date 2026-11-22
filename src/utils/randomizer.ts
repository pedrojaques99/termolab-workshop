import { CURATED_GOOGLE_FONTS, THERMAL_PALETTES } from '../constants/presets';
import {
  AnimationMode,
  AsciiColorMode,
  MotionBlurMode,
  StudioState,
  ThermalPaletteId,
  TypeMotionAnimMode,
} from '../types/studio';

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function jitter(val: number, range: number, min: number, max: number): number {
  const next = val + (Math.random() * 2 - 1) * range;
  return Number(clamp(next, min, max).toFixed(3));
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

const BLUR_MODES: MotionBlurMode[] = ['directional', 'radial', 'rotational', 'wave'];
const TYPE_ANIM_MODES: TypeMotionAnimMode[] = [
  'none',
  'drift',
  'wave',
  'tracking_pulse',
  'kinetic_jitter',
];
const ANIM_MODES: AnimationMode[] = [
  'breathe',
  'drift',
  'spectral_pulse',
  'kinetic_sweep',
  'turbulence',
];

/**
 * Light Randomizer: Subtle, tasteful harmonic nudges around the user's current look.
 * Preserves subject, typography content, and overall palette mood while discovering fine variations.
 */
export function randomizeLight(state: StudioState): StudioState {
  return {
    ...state,
    seed: Math.floor(Math.random() * 9999),
    media: {
      ...state.media,
      contrast: jitter(state.media.contrast, 0.22, 0.75, 1.9),
      brightness: jitter(state.media.brightness, 0.08, -0.25, 0.25),
    },
    typography: state.typography.enabled
      ? {
          ...state.typography,
          blur: jitter(state.typography.blur, 0.12, 0, 0.55),
          inkBleed: jitter(state.typography.inkBleed, 0.18, 0, 0.8),
          inkThreshold: jitter(state.typography.inkThreshold, 0.15, 0.15, 0.85),
          inkRoughness: jitter(state.typography.inkRoughness, 0.18, 0, 0.85),
          motionBlurStrength: jitter(state.typography.motionBlurStrength, 0.16, 0, 0.7),
          motionBlurAngle: Math.round(
            (state.typography.motionBlurAngle + (Math.random() * 50 - 25) + 360) % 360
          ),
        }
      : state.typography,
    thermal: {
      ...state.thermal,
      enabled: true,
      intensity: jitter(state.thermal.intensity, 0.14, 0.7, 1.0),
      shift: jitter(state.thermal.shift, 0.12, -0.3, 0.3),
      exposure: jitter(state.thermal.exposure, 0.2, 0.65, 1.65),
      bloom: jitter(state.thermal.bloom, 0.22, 0.05, 0.85),
    },
    motionBlur: {
      ...state.motionBlur,
      enabled: true,
      strength: jitter(state.motionBlur.strength, 0.2, 0.08, 0.8),
      angle: Math.round((state.motionBlur.angle + (Math.random() * 60 - 30) + 360) % 360),
      dispersion: jitter(state.motionBlur.dispersion, 0.22, 0.15, 0.9),
      waveFrequency: jitter(state.motionBlur.waveFrequency, 1.5, 1.5, 8.5),
    },
    optical: {
      ...state.optical,
      sliceDisplacement: jitter(state.optical.sliceDisplacement, 0.14, 0, 0.55),
      pixelateAmount: jitter(state.optical.pixelateAmount, 0.1, 0, 0.45),
      chromaticAberration: jitter(state.optical.chromaticAberration, 0.2, 0, 0.8),
      chromaticAngle: Math.round((state.optical.chromaticAngle + (Math.random() * 60 - 30) + 360) % 360),
      asciiAmount: state.optical.asciiAmount > 0.05 ? jitter(state.optical.asciiAmount, 0.2, 0.15, 1) : 0,
      grain: jitter(state.optical.grain, 0.14, 0.1, 0.55),
      softFocus: jitter(state.optical.softFocus, 0.18, 0, 0.65),
      vignette: jitter(state.optical.vignette, 0.08, 0, 0.35),
    },
    animation: {
      ...state.animation,
      amplitude: jitter(state.animation.amplitude, 0.18, 0.2, 0.8),
    },
  };
}

/**
 * Aggressive Randomizer: Bold experimental exploration — swaps thermal palettes,
 * motion blur modes, slice distortion, mosaic pixelation, halftone, chromatic split,
 * and typography blur/inkbleed/motion when typography is active.
 */
export function randomizeAggressive(state: StudioState): StudioState {
  const palettes: ThermalPaletteId[] = THERMAL_PALETTES.filter((p) => p.id !== 'custom').map(
    (p) => p.id
  );
  const nextPalette = pick(palettes);
  const nextBlurMode = pick(BLUR_MODES);
  const nextAnimMode = pick(ANIM_MODES);

  const highSlice = Math.random() > 0.35;
  const highPixel = Math.random() > 0.52;
  const highHalftone = Math.random() > 0.6;
  const dreamySoft = Math.random() > 0.55;

  const randomFont = pick(CURATED_GOOGLE_FONTS).family;
  const accentOptions = ['#e11d48', '#2563eb', '#16a34a', '#f97316', '#7c3aed', '#06b6d4'];

  return {
    ...state,
    seed: Math.floor(Math.random() * 99999),
    media: {
      ...state.media,
      contrast: Number((0.95 + Math.random() * 0.95).toFixed(2)),
      brightness: Number((Math.random() * 0.3 - 0.15).toFixed(2)),
      invertSource: Math.random() > 0.72,
    },
    typography: state.typography.enabled
      ? {
          ...state.typography,
          fontFamily: Math.random() > 0.4 ? randomFont : state.typography.fontFamily,
          letterSpacing: Number((Math.random() * 0.24 - 0.08).toFixed(3)),
          rotation: Math.random() > 0.72 ? Math.round(Math.random() * 24 - 12) : 0,
          passThroughShader: Math.random() > 0.22,
          strokeOnly: Math.random() > 0.82,
          blur: Number((Math.random() * 0.58).toFixed(2)),
          inkBleed: Number((0.15 + Math.random() * 0.78).toFixed(2)),
          inkThreshold: Number((0.25 + Math.random() * 0.55).toFixed(2)),
          inkRoughness: Number((0.15 + Math.random() * 0.75).toFixed(2)),
          motionBlurMode: pick(BLUR_MODES),
          motionBlurStrength: Number((0.1 + Math.random() * 0.72).toFixed(2)),
          motionBlurAngle: Math.round(Math.random() * 360),
          motionBlurDispersion: Number((0.25 + Math.random() * 0.7).toFixed(2)),
          motionAnimMode: pick(TYPE_ANIM_MODES),
          motionAnimSpeed: Number((0.5 + Math.random() * 1.6).toFixed(2)),
          motionAnimAmplitude: Number((0.2 + Math.random() * 0.65).toFixed(2)),
          editorialOverlay: Math.random() > 0.55,
          accentColor: pick(accentOptions),
        }
      : state.typography,
    thermal: {
      ...state.thermal,
      enabled: true,
      palette: nextPalette,
      intensity: Number((0.82 + Math.random() * 0.18).toFixed(2)),
      shift: Number((Math.random() * 0.56 - 0.28).toFixed(2)),
      exposure: Number((0.72 + Math.random() * 0.85).toFixed(2)),
      bloom: Number((0.15 + Math.random() * 0.75).toFixed(2)),
      invertMap: Math.random() > 0.65,
    },
    motionBlur: {
      ...state.motionBlur,
      enabled: true,
      mode: nextBlurMode,
      strength: Number((0.2 + Math.random() * 0.75).toFixed(2)),
      angle: Math.round(Math.random() * 360),
      dispersion: Number((0.25 + Math.random() * 0.7).toFixed(2)),
      waveFrequency: Number((1.8 + Math.random() * 7.5).toFixed(1)),
    },
    optical: {
      ...state.optical,
      sliceDisplacement: highSlice ? Number((0.25 + Math.random() * 0.7).toFixed(2)) : 0,
      sliceCount: Math.round(5 + Math.random() * 16),
      pixelateAmount: highPixel ? Number((0.18 + Math.random() * 0.6).toFixed(2)) : 0,
      pixelateBands: Math.random() > 0.25,
      chromaticAberration: Number((0.18 + Math.random() * 0.82).toFixed(2)),
      chromaticAngle: Math.round(Math.random() * 360),
      asciiAmount: Math.random() > 0.65 ? Number((0.45 + Math.random() * 0.55).toFixed(2)) : 0,
      asciiCellSize: Math.round(8 + Math.random() * 18),
      asciiContrast: Number((0.9 + Math.random() * 1.1).toFixed(2)),
      asciiColorMode: pick<AsciiColorMode>(['thermal', 'monochrome', 'phosphor']),
      grain: Number((0.18 + Math.random() * 0.52).toFixed(2)),
      halftone: highHalftone ? Number((0.18 + Math.random() * 0.52).toFixed(2)) : 0,
      softFocus: dreamySoft ? Number((0.2 + Math.random() * 0.62).toFixed(2)) : 0.06,
      vignette: Number((Math.random() * 0.32).toFixed(2)),
    },
    animation: {
      ...state.animation,
      mode: nextAnimMode,
      speed: Number((0.5 + Math.random() * 1.4).toFixed(2)),
      amplitude: Number((0.35 + Math.random() * 0.6).toFixed(2)),
    },
  };
}
