export type AspectRatioId = '4:5' | '1:1' | '3:4' | '9:16' | '16:9' | 'original';

export type ThermalPaletteId =
  | 'phosphor_green'
  | 'cobalt_cyan'
  | 'xray_specimen'
  | 'silver_spectral'
  | 'flir_ironbow'
  | 'solar_infrared'
  | 'acid_ultraviolet'
  | 'custom';

export type MotionBlurMode = 'directional' | 'radial' | 'rotational' | 'wave';

export type AnimationMode = 'breathe' | 'drift' | 'spectral_pulse' | 'kinetic_sweep' | 'turbulence';

export type TypeMotionAnimMode = 'none' | 'drift' | 'wave' | 'tracking_pulse' | 'kinetic_jitter';

export type ProceduralSubjectId =
  | 'silhouette_figure'
  | 'kinetic_hand'
  | 'specimen_form'
  | 'orbital_rings'
  | 'none';

export type MediaSourceType = 'procedural' | 'image' | 'video' | 'reference';

export interface MediaSettings {
  sourceType: MediaSourceType;
  proceduralSubject: ProceduralSubjectId;
  mediaUrl: string | null;
  mediaName: string;
  scale: number; // 0.3 to 2.5
  offsetX: number; // -0.5 to 0.5
  offsetY: number; // -0.5 to 0.5
  rotation: number; // -180 to 180
  brightness: number; // -0.6 to 0.6
  contrast: number; // 0.4 to 2.5
  invertSource: boolean;
  backgroundTone: 'light' | 'dark';
}

export interface TypographySettings {
  enabled: boolean;
  text: string;
  fontFamily: string;
  fontWeight: number; // 300 to 900
  fontSize: number; // 24 to 340
  letterSpacing: number; // -0.12 to 0.4 em
  lineHeight: number; // 0.75 to 1.8
  align: 'left' | 'center' | 'right';
  x: number; // 0 to 1
  y: number; // 0 to 1
  rotation: number; // -90 to 90
  opacity: number; // 0 to 1
  color: string; // hex
  passThroughShader: boolean; // true = receives thermal + blur; false = crisp overlay
  italic: boolean;
  uppercase: boolean;
  strokeOnly: boolean;
  strokeWidth: number;
  // Typography-only optical blur & inkbleed
  blur: number; // 0 to 1
  inkBleed: number; // 0 to 1
  inkThreshold: number; // 0 to 1
  inkRoughness: number; // 0 to 1
  // Typography-only motion blur & kinetic animation
  motionBlurMode: MotionBlurMode;
  motionBlurStrength: number; // 0 to 1
  motionBlurAngle: number; // 0 to 360
  motionBlurDispersion: number; // 0 to 1
  motionAnimMode: TypeMotionAnimMode;
  motionAnimSpeed: number; // 0.1 to 3.0
  motionAnimAmplitude: number; // 0 to 1
  // Secondary editorial caption / registration marks (Refs 3, 4, 5)
  editorialOverlay: boolean;
  captionText: string;
  accentColor: string;
}

export interface ThermalSettings {
  enabled: boolean;
  palette: ThermalPaletteId;
  intensity: number; // 0 to 1
  shift: number; // -0.5 to 0.5
  exposure: number; // 0.4 to 2.2
  bloom: number; // 0 to 1
  invertMap: boolean;
  customCold: string;
  customMid: string;
  customHot: string;
}

export interface MotionBlurSettings {
  enabled: boolean;
  mode: MotionBlurMode;
  strength: number; // 0 to 1
  angle: number; // 0 to 360
  dispersion: number; // 0 to 1
  waveFrequency: number; // 1 to 12
}

export type AsciiColorMode = 'thermal' | 'monochrome' | 'phosphor';

export interface OpticalSettings {
  sliceDisplacement: number; // 0 to 1 (Ref 3 & 5)
  sliceCount: number; // 3 to 24
  pixelateAmount: number; // 0 to 1 (Ref 4)
  pixelateBands: boolean; // selective horizontal bands like Ref 4
  chromaticAberration: number; // 0 to 1
  chromaticAngle: number; // 0 to 360
  asciiAmount: number; // 0 to 1
  asciiCellSize: number; // 6 to 36 px
  asciiContrast: number; // 0.5 to 2.5
  asciiColorMode: AsciiColorMode;
  grain: number; // 0 to 1
  halftone: number; // 0 to 1 (Ref 4)
  vignette: number; // 0 to 0.8
  softFocus: number; // 0 to 1 (Ref 1)
}

export interface AnimationSettings {
  playing: boolean;
  mode: AnimationMode;
  speed: number; // 0.1 to 3.0
  amplitude: number; // 0 to 1
  loopDuration: number; // seconds: 3, 5, 8, 12
}

export interface StudioState {
  aspectRatio: AspectRatioId;
  media: MediaSettings;
  typography: TypographySettings;
  thermal: ThermalSettings;
  motionBlur: MotionBlurSettings;
  optical: OpticalSettings;
  animation: AnimationSettings;
  seed: number;
}

export interface ThermalPaletteDefinition {
  id: ThermalPaletteId;
  name: string;
  description: string;
  /** 5 RGB color stops (0..1) from cold/low luminance to hot/high luminance */
  stops: [number, number, number][];
  cssGradient: string;
}

export interface StudioPreset {
  id: string;
  name: string;
  subtitle: string;
  referenceHint: string;
  previewGradient: string;
  patch: {
    aspectRatio?: AspectRatioId;
    media?: Partial<MediaSettings>;
    typography?: Partial<TypographySettings>;
    thermal?: Partial<ThermalSettings>;
    motionBlur?: Partial<MotionBlurSettings>;
    optical?: Partial<OpticalSettings>;
    animation?: Partial<AnimationSettings>;
  };
}
