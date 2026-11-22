import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Check,
  Loader2,
  Plus,
  Upload,
} from 'lucide-react';
import {
  ASPECT_RATIOS,
  CURATED_GOOGLE_FONTS,
  DEFAULT_STUDIO_STATE,
  REFERENCE_SAMPLES,
  THERMAL_PALETTES,
} from '../constants/presets';
import {
  AnimationMode,
  AsciiColorMode,
  MotionBlurMode,
  ProceduralSubjectId,
  StudioState,
  TypeMotionAnimMode,
} from '../types/studio';
import { loadGoogleFont } from '../utils/googleFonts';
import { PrecisionSlider } from './PrecisionSlider';

export type InspectorTab = 'media' | 'typography' | 'thermal' | 'motion';

interface ControlPanelProps {
  state: StudioState;
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  onUpdate: (updater: (prev: StudioState) => StudioState, recordHistory?: boolean) => void;
  onUploadFile: (file: File) => void;
  onSelectReference: (url: string, name: string) => void;
}

const PROCEDURAL_OPTIONS: { id: ProceduralSubjectId; label: string }[] = [
  { id: 'silhouette_figure', label: 'Silhueta' },
  { id: 'kinetic_hand', label: 'Mão Cinética' },
  { id: 'specimen_form', label: 'Espécime' },
  { id: 'orbital_rings', label: 'Órbitas' },
  { id: 'none', label: 'Fundo Limpo' },
];

const BLUR_MODES: { id: MotionBlurMode; label: string }[] = [
  { id: 'directional', label: 'Direcional' },
  { id: 'wave', label: 'Onda / Vento' },
  { id: 'radial', label: 'Radial' },
  { id: 'rotational', label: 'Rotacional' },
];

const ANIM_MODES: { id: AnimationMode; label: string }[] = [
  { id: 'drift', label: 'Deriva' },
  { id: 'breathe', label: 'Respiração' },
  { id: 'spectral_pulse', label: 'Pulso Termal' },
  { id: 'kinetic_sweep', label: 'Varredura' },
  { id: 'turbulence', label: 'Turbulência' },
];

const TYPE_ANIM_MODES: { id: TypeMotionAnimMode; label: string }[] = [
  { id: 'none', label: 'Parado' },
  { id: 'drift', label: 'Deriva' },
  { id: 'wave', label: 'Onda' },
  { id: 'tracking_pulse', label: 'Tracking' },
  { id: 'kinetic_jitter', label: 'Tremor' },
];

const ASCII_COLOR_MODES: { id: AsciiColorMode; label: string }[] = [
  { id: 'thermal', label: 'Termal' },
  { id: 'monochrome', label: 'Mono' },
  { id: 'phosphor', label: 'Fósforo' },
];

export const ControlPanel: React.FC<ControlPanelProps> = ({
  state,
  activeTab,
  onTabChange,
  onUpdate,
  onUploadFile,
  onSelectReference,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [customFontInput, setCustomFontInput] = useState('');
  const [fontLoading, setFontLoading] = useState(false);
  const [fontStatus, setFontStatus] = useState<string | null>(null);

  const handleSelectFont = async (family: string) => {
    setFontLoading(true);
    setFontStatus(null);
    await loadGoogleFont(family);
    onUpdate(
      (prev) => ({
        ...prev,
        typography: { ...prev.typography, fontFamily: family },
      }),
      true
    );
    setFontLoading(false);
  };

  const handleLoadCustomFont = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customFontInput.trim();
    if (!cleaned) return;
    setFontLoading(true);
    setFontStatus(null);
    const ok = await loadGoogleFont(cleaned);
    setFontLoading(false);
    if (ok) {
      onUpdate(
        (prev) => ({
          ...prev,
          typography: { ...prev.typography, fontFamily: cleaned },
        }),
        true
      );
      setFontStatus(`Fonte "${cleaned}" carregada.`);
      setCustomFontInput('');
    } else {
      setFontStatus(`Não foi possível carregar "${cleaned}". Verifique o nome no Google Fonts.`);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
      e.target.value = '';
    }
  };

  return (
    <aside className="w-full lg:w-[364px] shrink-0 h-full bg-[#121214] border-t lg:border-t-0 lg:border-l border-zinc-800/90 flex flex-col overflow-hidden">
      {/* Segmented Inspector Tabs */}
      <div className="p-3 border-b border-zinc-800/90 shrink-0">
        <div className="grid grid-cols-4 gap-1 p-1 bg-[#0B0B0C] rounded-lg border border-zinc-800/80">
          {(
            [
              { id: 'media', label: 'Mídia' },
              { id: 'typography', label: 'Texto' },
              { id: 'thermal', label: 'Termal' },
              { id: 'motion', label: 'Motion' },
            ] as { id: InspectorTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? 'bg-zinc-100 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Inspector Controls */}
      <div className="flex-1 overflow-y-auto studio-scroll p-5 space-y-6">
        {activeTab === 'media' && (
          <>
            {/* Upload Media */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                  Arquivo de Mídia
                </h3>
                <span className="text-[11px] text-zinc-500 truncate max-w-[160px]">
                  {state.media.mediaName}
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={handleFileChange}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-dashed border-zinc-700 bg-zinc-900/50 hover:bg-zinc-800/70 hover:border-zinc-500 text-xs font-medium text-zinc-200 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                Enviar Imagem ou Vídeo
              </button>
            </section>

            {/* Procedural Starters */}
            <section className="space-y-2.5 pt-4 border-t border-zinc-800/80">
              <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                Formas Generativas
              </h3>
              <div className="grid grid-cols-3 gap-1.5">
                {PROCEDURAL_OPTIONS.map((opt) => {
                  const active =
                    state.media.sourceType === 'procedural' &&
                    state.media.proceduralSubject === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdate(
                          (prev) => ({
                            ...prev,
                            media: {
                              ...prev.media,
                              sourceType: 'procedural',
                              proceduralSubject: opt.id,
                              mediaName: `${opt.label} (Generativa)`,
                            },
                          }),
                          true
                        )
                      }
                      className={`py-2 px-2 rounded-md border text-[11px] font-medium transition-colors truncate ${
                        active
                          ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                          : 'border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* User Uploaded Reference Images Gallery */}
            <section className="space-y-2.5 pt-4 border-t border-zinc-800/80">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                  Imagens de Referência
                </h3>
                <span className="text-[11px] text-zinc-500">Testar efeitos</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {REFERENCE_SAMPLES.map((ref) => {
                  const active =
                    state.media.sourceType === 'reference' && state.media.mediaUrl === ref.url;
                  return (
                    <button
                      key={ref.id}
                      type="button"
                      onClick={() => onSelectReference(ref.url, ref.name)}
                      className={`group relative aspect-[3/4] rounded-md overflow-hidden border transition-all ${
                        active
                          ? 'border-zinc-100 ring-1 ring-zinc-100'
                          : 'border-zinc-800 hover:border-zinc-500'
                      }`}
                      title={ref.name}
                    >
                      <img
                        src={ref.url}
                        alt={ref.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Aspect Ratio */}
            <section className="space-y-2.5 pt-4 border-t border-zinc-800/80">
              <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                Proporção do Canvas
              </h3>
              <div className="grid grid-cols-3 gap-1.5">
                {ASPECT_RATIOS.map((ar) => (
                  <button
                    key={ar.id}
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({ ...prev, aspectRatio: ar.id }), true)
                    }
                    className={`py-2 px-2 rounded-md border font-mono text-[11px] transition-colors ${
                      state.aspectRatio === ar.id
                        ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                        : 'border-zinc-800 bg-zinc-900/40 text-zinc-400 hover:border-zinc-700'
                    }`}
                  >
                    {ar.label}
                  </button>
                ))}
              </div>
            </section>

            {/* Media Transform & Tone */}
            <section className="space-y-4 pt-4 border-t border-zinc-800/80">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                  Ajustes da Mídia
                </h3>
                <div className="flex items-center gap-1 bg-zinc-900 p-0.5 rounded-md border border-zinc-800">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate(
                        (prev) => ({
                          ...prev,
                          media: { ...prev.media, backgroundTone: 'light' },
                        }),
                        true
                      )
                    }
                    className={`px-2 py-1 rounded text-[11px] transition-colors ${
                      state.media.backgroundTone === 'light'
                        ? 'bg-zinc-200 text-zinc-950 font-medium'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Claro
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate(
                        (prev) => ({
                          ...prev,
                          media: { ...prev.media, backgroundTone: 'dark' },
                        }),
                        true
                      )
                    }
                    className={`px-2 py-1 rounded text-[11px] transition-colors ${
                      state.media.backgroundTone === 'dark'
                        ? 'bg-zinc-200 text-zinc-950 font-medium'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Escuro
                  </button>
                </div>
              </div>

              <PrecisionSlider
                label="Escala"
                value={state.media.scale}
                min={0.35}
                max={2.4}
                step={0.01}
                defaultValue={DEFAULT_STUDIO_STATE.media.scale}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) =>
                  onUpdate((prev) => ({ ...prev, media: { ...prev.media, scale: v } }))
                }
              />

              <PrecisionSlider
                label="Rotação"
                value={state.media.rotation}
                min={-180}
                max={180}
                step={1}
                unit="°"
                defaultValue={0}
                onChange={(v) =>
                  onUpdate((prev) => ({ ...prev, media: { ...prev.media, rotation: v } }))
                }
              />

              <PrecisionSlider
                label="Contraste de Entrada"
                value={state.media.contrast}
                min={0.4}
                max={2.4}
                step={0.02}
                defaultValue={1.15}
                onChange={(v) =>
                  onUpdate((prev) => ({ ...prev, media: { ...prev.media, contrast: v } }))
                }
              />

              <PrecisionSlider
                label="Brilho de Entrada"
                value={state.media.brightness}
                min={-0.5}
                max={0.5}
                step={0.01}
                defaultValue={0}
                onChange={(v) =>
                  onUpdate((prev) => ({ ...prev, media: { ...prev.media, brightness: v } }))
                }
              />

              <label className="flex items-center justify-between pt-1 cursor-pointer">
                <span className="text-xs text-zinc-300">Inverter Luminância de Entrada</span>
                <input
                  type="checkbox"
                  checked={state.media.invertSource}
                  onChange={(e) =>
                    onUpdate(
                      (prev) => ({
                        ...prev,
                        media: { ...prev.media, invertSource: e.target.checked },
                      }),
                      true
                    )
                  }
                  className="accent-zinc-100 w-4 h-4 rounded"
                />
              </label>
            </section>
          </>
        )}

        {activeTab === 'typography' && (
          <>
            {/* Enable Typography */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                  Camada Tipográfica
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate(
                      (prev) => ({
                        ...prev,
                        typography: {
                          ...prev.typography,
                          enabled: !prev.typography.enabled,
                        },
                      }),
                      true
                    )
                  }
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                    state.typography.enabled
                      ? 'border-zinc-200 bg-zinc-100 text-zinc-950'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  {state.typography.enabled ? 'Ativada' : 'Desativada'}
                </button>
              </div>

              <textarea
                rows={3}
                value={state.typography.text}
                disabled={!state.typography.enabled}
                placeholder="Digite seu texto experimental..."
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, text: e.target.value },
                  }))
                }
                className="w-full rounded-lg bg-[#0B0B0C] border border-zinc-800 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500 resize-none disabled:opacity-40"
              />
            </section>

            {/* Google Fonts Picker & Custom Loader */}
            <section className="space-y-3 pt-4 border-t border-zinc-800/80">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                  Google Fonts
                </h3>
                <span className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                  {fontLoading && <Loader2 className="w-3 h-3 animate-spin" />}
                  {state.typography.fontFamily}
                </span>
              </div>

              <select
                value={
                  CURATED_GOOGLE_FONTS.some((f) => f.family === state.typography.fontFamily)
                    ? state.typography.fontFamily
                    : '__custom__'
                }
                disabled={!state.typography.enabled}
                onChange={(e) => {
                  if (e.target.value !== '__custom__') {
                    handleSelectFont(e.target.value);
                  }
                }}
                className="w-full rounded-lg bg-[#0B0B0C] border border-zinc-800 px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:border-zinc-500 disabled:opacity-40"
              >
                {!CURATED_GOOGLE_FONTS.some((f) => f.family === state.typography.fontFamily) && (
                  <option value="__custom__">{state.typography.fontFamily} (Personalizada)</option>
                )}
                {CURATED_GOOGLE_FONTS.map((f) => (
                  <option key={f.family} value={f.family}>
                    {f.family} — {f.category}
                  </option>
                ))}
              </select>

              {/* Load ANY Google Font by name */}
              <form onSubmit={handleLoadCustomFont} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={customFontInput}
                  disabled={!state.typography.enabled || fontLoading}
                  onChange={(e) => setCustomFontInput(e.target.value)}
                  placeholder="Qualquer Google Font (ex: Instrument Serif)"
                  className="flex-1 min-w-0 rounded-lg bg-[#0B0B0C] border border-zinc-800 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500 disabled:opacity-40"
                />
                <button
                  type="submit"
                  disabled={!state.typography.enabled || fontLoading || !customFontInput.trim()}
                  className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-medium flex items-center gap-1 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Usar
                </button>
              </form>
              {fontStatus && <p className="text-[11px] text-zinc-400">{fontStatus}</p>}
            </section>

            {/* Pipeline Mode & Style Buttons */}
            <section className="space-y-3 pt-4 border-t border-zinc-800/80">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-zinc-300">Aplicar Termal &amp; Blur no Texto</span>
                <input
                  type="checkbox"
                  checked={state.typography.passThroughShader}
                  disabled={!state.typography.enabled}
                  onChange={(e) =>
                    onUpdate(
                      (prev) => ({
                        ...prev,
                        typography: {
                          ...prev.typography,
                          passThroughShader: e.target.checked,
                        },
                      }),
                      true
                    )
                  }
                  className="accent-zinc-100 w-4 h-4 rounded"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {/* Alignment */}
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#0B0B0C] rounded-lg border border-zinc-800">
                  {(
                    [
                      { id: 'left', icon: AlignLeft },
                      { id: 'center', icon: AlignCenter },
                      { id: 'right', icon: AlignRight },
                    ] as const
                  ).map(({ id, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      disabled={!state.typography.enabled}
                      onClick={() =>
                        onUpdate(
                          (prev) => ({
                            ...prev,
                            typography: { ...prev.typography, align: id },
                          }),
                          true
                        )
                      }
                      className={`py-1.5 flex items-center justify-center rounded transition-colors ${
                        state.typography.align === id
                          ? 'bg-zinc-800 text-zinc-100'
                          : 'text-zinc-500 hover:text-zinc-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>

                {/* Color Picker */}
                <label className="flex items-center justify-between px-3 py-1.5 bg-[#0B0B0C] rounded-lg border border-zinc-800 cursor-pointer">
                  <span className="text-xs text-zinc-400">Cor</span>
                  <input
                    type="color"
                    value={state.typography.color}
                    disabled={!state.typography.enabled}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        typography: { ...prev.typography, color: e.target.value },
                      }))
                    }
                    className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  disabled={!state.typography.enabled}
                  onClick={() =>
                    onUpdate(
                      (prev) => ({
                        ...prev,
                        typography: { ...prev.typography, uppercase: !prev.typography.uppercase },
                      }),
                      true
                    )
                  }
                  className={`py-1.5 rounded-md border text-[11px] font-medium transition-colors ${
                    state.typography.uppercase
                      ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                      : 'border-zinc-800 bg-zinc-900/40 text-zinc-400'
                  }`}
                >
                  Maiúsculas
                </button>
                <button
                  type="button"
                  disabled={!state.typography.enabled}
                  onClick={() =>
                    onUpdate(
                      (prev) => ({
                        ...prev,
                        typography: { ...prev.typography, italic: !prev.typography.italic },
                      }),
                      true
                    )
                  }
                  className={`py-1.5 rounded-md border text-[11px] font-medium transition-colors ${
                    state.typography.italic
                      ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                      : 'border-zinc-800 bg-zinc-900/40 text-zinc-400'
                  }`}
                >
                  Itálico
                </button>
                <button
                  type="button"
                  disabled={!state.typography.enabled}
                  onClick={() =>
                    onUpdate(
                      (prev) => ({
                        ...prev,
                        typography: { ...prev.typography, strokeOnly: !prev.typography.strokeOnly },
                      }),
                      true
                    )
                  }
                  className={`py-1.5 rounded-md border text-[11px] font-medium transition-colors ${
                    state.typography.strokeOnly
                      ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                      : 'border-zinc-800 bg-zinc-900/40 text-zinc-400'
                  }`}
                >
                  Contorno
                </button>
              </div>
            </section>

            {/* Typographic Metrics */}
            <section className="space-y-4 pt-4 border-t border-zinc-800/80">
              <PrecisionSlider
                label="Tamanho"
                value={state.typography.fontSize}
                min={24}
                max={340}
                step={2}
                unit="px"
                defaultValue={128}
                disabled={!state.typography.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, fontSize: v },
                  }))
                }
              />

              <PrecisionSlider
                label="Peso da Fonte"
                value={state.typography.fontWeight}
                min={300}
                max={900}
                step={100}
                defaultValue={700}
                disabled={!state.typography.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, fontWeight: v },
                  }))
                }
              />

              <PrecisionSlider
                label="Espaçamento (Tracking)"
                value={state.typography.letterSpacing}
                min={-0.12}
                max={0.35}
                step={0.005}
                unit="em"
                defaultValue={-0.04}
                disabled={!state.typography.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, letterSpacing: v },
                  }))
                }
              />

              <PrecisionSlider
                label="Entrelinha"
                value={state.typography.lineHeight}
                min={0.7}
                max={1.7}
                step={0.02}
                defaultValue={0.9}
                disabled={!state.typography.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, lineHeight: v },
                  }))
                }
              />

              <PrecisionSlider
                label="Rotação do Texto"
                value={state.typography.rotation}
                min={-90}
                max={90}
                step={1}
                unit="°"
                defaultValue={0}
                disabled={!state.typography.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, rotation: v },
                  }))
                }
              />

              <PrecisionSlider
                label="Opacidade"
                value={state.typography.opacity}
                min={0.1}
                max={1}
                step={0.02}
                defaultValue={0.95}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                disabled={!state.typography.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, opacity: v },
                  }))
                }
              />
            </section>

            {/* Typography-Only Blur & Inkbleed */}
            <section className="space-y-4 pt-4 border-t border-zinc-800/80">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                  Blur &amp; Inkbleed no Texto
                </h3>
                <span className="text-[11px] text-zinc-500">Só na tipografia</span>
              </div>

              <PrecisionSlider
                label="Desfoque Óptico (Blur)"
                value={state.typography.blur}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.08}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                disabled={!state.typography.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, blur: v },
                  }))
                }
              />

              <PrecisionSlider
                label="Inkbleed (Espalhamento)"
                value={state.typography.inkBleed}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.24}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                disabled={!state.typography.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, inkBleed: v },
                  }))
                }
              />

              <PrecisionSlider
                label="Densidade / Limiar de Tinta"
                value={state.typography.inkThreshold}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.42}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                disabled={!state.typography.enabled || state.typography.inkBleed <= 0.005}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, inkThreshold: v },
                  }))
                }
              />

              <PrecisionSlider
                label="Rugosidade da Tinta"
                value={state.typography.inkRoughness}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.35}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                disabled={!state.typography.enabled || state.typography.inkBleed <= 0.005}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, inkRoughness: v },
                  }))
                }
              />
            </section>

            {/* Typography-Only Motion Blur & Kinetic Animation */}
            <section className="space-y-4 pt-4 border-t border-zinc-800/80">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                  Motion da Tipografia
                </h3>
                <span className="text-[11px] text-zinc-500">Independente da mídia</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {BLUR_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!state.typography.enabled}
                    onClick={() =>
                      onUpdate(
                        (prev) => ({
                          ...prev,
                          typography: { ...prev.typography, motionBlurMode: m.id },
                        }),
                        true
                      )
                    }
                    className={`py-1.5 px-2 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap disabled:opacity-40 ${
                      state.typography.motionBlurMode === m.id
                        ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                        : 'border-zinc-800 bg-[#0B0B0C] text-zinc-400 hover:border-zinc-700'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <PrecisionSlider
                label="Motion Blur do Texto"
                value={state.typography.motionBlurStrength}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.14}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                disabled={!state.typography.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, motionBlurStrength: v },
                  }))
                }
              />

              {(state.typography.motionBlurMode === 'directional' ||
                state.typography.motionBlurMode === 'wave') && (
                <PrecisionSlider
                  label="Ângulo do Motion"
                  value={state.typography.motionBlurAngle}
                  min={0}
                  max={360}
                  step={1}
                  unit="°"
                  defaultValue={0}
                  disabled={!state.typography.enabled}
                  onChange={(v) =>
                    onUpdate((prev) => ({
                      ...prev,
                      typography: { ...prev.typography, motionBlurAngle: v },
                    }))
                  }
                />
              )}

              <PrecisionSlider
                label="Dispersão do Rastro"
                value={state.typography.motionBlurDispersion}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.45}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                disabled={!state.typography.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, motionBlurDispersion: v },
                  }))
                }
              />

              <div className="space-y-2 pt-1">
                <span className="block text-xs text-zinc-300 font-medium">
                  Animação Contínua do Texto
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {TYPE_ANIM_MODES.map((am) => (
                    <button
                      key={am.id}
                      type="button"
                      disabled={!state.typography.enabled}
                      onClick={() =>
                        onUpdate(
                          (prev) => ({
                            ...prev,
                            typography: { ...prev.typography, motionAnimMode: am.id },
                            animation:
                              am.id !== 'none'
                                ? { ...prev.animation, playing: true }
                                : prev.animation,
                          }),
                          true
                        )
                      }
                      className={`py-1.5 px-2 rounded-md border text-[11px] font-medium transition-colors truncate disabled:opacity-40 ${
                        state.typography.motionAnimMode === am.id
                          ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                          : 'border-zinc-800 bg-[#0B0B0C] text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      {am.label}
                    </button>
                  ))}
                </div>
              </div>

              {state.typography.motionAnimMode !== 'none' && (
                <>
                  <PrecisionSlider
                    label="Velocidade do Texto"
                    value={state.typography.motionAnimSpeed}
                    min={0.15}
                    max={3.0}
                    step={0.05}
                    unit="x"
                    defaultValue={1.0}
                    disabled={!state.typography.enabled}
                    onChange={(v) =>
                      onUpdate((prev) => ({
                        ...prev,
                        typography: { ...prev.typography, motionAnimSpeed: v },
                      }))
                    }
                  />

                  <PrecisionSlider
                    label="Amplitude do Texto"
                    value={state.typography.motionAnimAmplitude}
                    min={0}
                    max={1}
                    step={0.01}
                    defaultValue={0.35}
                    formatValue={(v) => `${Math.round(v * 100)}%`}
                    disabled={!state.typography.enabled}
                    onChange={(v) =>
                      onUpdate((prev) => ({
                        ...prev,
                        typography: { ...prev.typography, motionAnimAmplitude: v },
                      }))
                    }
                  />
                </>
              )}
            </section>

            {/* Editorial Registration Overlay (Refs 03, 04, 05) */}
            <section className="space-y-3 pt-4 border-t border-zinc-800/80">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                  Marcas de Registro &amp; Legenda
                </h3>
                <input
                  type="checkbox"
                  checked={state.typography.editorialOverlay}
                  onChange={(e) =>
                    onUpdate(
                      (prev) => ({
                        ...prev,
                        typography: {
                          ...prev.typography,
                          editorialOverlay: e.target.checked,
                        },
                      }),
                      true
                    )
                  }
                  className="accent-zinc-100 w-4 h-4 rounded"
                />
              </div>

              {state.typography.editorialOverlay && (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={state.typography.captionText}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        typography: { ...prev.typography, captionText: e.target.value },
                      }))
                    }
                    placeholder="Texto da legenda inferior..."
                    className="w-full rounded-lg bg-[#0B0B0C] border border-zinc-800 px-3 py-2 text-xs font-mono text-zinc-200 focus:outline-none focus:border-zinc-500"
                  />
                  <label className="flex items-center justify-between px-3 py-1.5 bg-[#0B0B0C] rounded-lg border border-zinc-800 cursor-pointer">
                    <span className="text-xs text-zinc-400">Cor das Marcas</span>
                    <input
                      type="color"
                      value={state.typography.accentColor}
                      onChange={(e) =>
                        onUpdate((prev) => ({
                          ...prev,
                          typography: { ...prev.typography, accentColor: e.target.value },
                        }))
                      }
                      className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'thermal' && (
          <>
            {/* Thermal Toggle & Palettes */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                  Câmera Termal
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate(
                      (prev) => ({
                        ...prev,
                        thermal: { ...prev.thermal, enabled: !prev.thermal.enabled },
                      }),
                      true
                    )
                  }
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                    state.thermal.enabled
                      ? 'border-zinc-200 bg-zinc-100 text-zinc-950'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  {state.thermal.enabled ? 'Ativada' : 'Desativada'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {THERMAL_PALETTES.map((pal) => {
                  const selected = state.thermal.palette === pal.id;
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      disabled={!state.thermal.enabled}
                      onClick={() =>
                        onUpdate(
                          (prev) => ({
                            ...prev,
                            thermal: { ...prev.thermal, palette: pal.id },
                          }),
                          true
                        )
                      }
                      className={`p-2 rounded-lg border text-left transition-all disabled:opacity-40 ${
                        selected
                          ? 'border-zinc-200 bg-zinc-800/80'
                          : 'border-zinc-800 bg-[#0B0B0C] hover:border-zinc-600'
                      }`}
                    >
                      <div
                        className="h-4 w-full rounded-sm mb-2"
                        style={{
                          background:
                            pal.id === 'custom'
                              ? `linear-gradient(90deg, ${state.thermal.customCold}, ${state.thermal.customMid}, ${state.thermal.customHot})`
                              : pal.cssGradient,
                        }}
                      />
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-medium text-zinc-200 truncate">
                          {pal.name}
                        </span>
                        {selected && <Check className="w-3 h-3 text-zinc-100 shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              {state.thermal.palette === 'custom' && (
                <div className="grid grid-cols-3 gap-2 pt-2">
                  {(
                    [
                      { key: 'customCold', label: 'Frio' },
                      { key: 'customMid', label: 'Médio' },
                      { key: 'customHot', label: 'Quente' },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex flex-col items-center gap-1.5 p-2 rounded-lg border border-zinc-800 bg-[#0B0B0C] cursor-pointer"
                    >
                      <input
                        type="color"
                        value={state.thermal[item.key]}
                        onChange={(e) =>
                          onUpdate((prev) => ({
                            ...prev,
                            thermal: { ...prev.thermal, [item.key]: e.target.value },
                          }))
                        }
                        className="w-full h-6 rounded bg-transparent border-0 cursor-pointer"
                      />
                      <span className="text-[11px] text-zinc-400">{item.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </section>

            {/* Thermal Parameters */}
            <section className="space-y-4 pt-4 border-t border-zinc-800/80">
              <PrecisionSlider
                label="Intensidade Termal"
                value={state.thermal.intensity}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.95}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                disabled={!state.thermal.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    thermal: { ...prev.thermal, intensity: v },
                  }))
                }
              />

              <PrecisionSlider
                label="Deslocamento de Temperatura"
                value={state.thermal.shift}
                min={-0.45}
                max={0.45}
                step={0.01}
                defaultValue={0}
                formatValue={(v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`}
                disabled={!state.thermal.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    thermal: { ...prev.thermal, shift: v },
                  }))
                }
              />

              <PrecisionSlider
                label="Exposição Térmica"
                value={state.thermal.exposure}
                min={0.4}
                max={2.2}
                step={0.02}
                defaultValue={1.05}
                disabled={!state.thermal.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    thermal: { ...prev.thermal, exposure: v },
                  }))
                }
              />

              <PrecisionSlider
                label="Halo / Bloom Infravermelho"
                value={state.thermal.bloom}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.42}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                disabled={!state.thermal.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    thermal: { ...prev.thermal, bloom: v },
                  }))
                }
              />

              <label className="flex items-center justify-between pt-1 cursor-pointer">
                <span className="text-xs text-zinc-300">Inverter Espectro (Fundo Claro / Escuro)</span>
                <input
                  type="checkbox"
                  checked={state.thermal.invertMap}
                  disabled={!state.thermal.enabled}
                  onChange={(e) =>
                    onUpdate(
                      (prev) => ({
                        ...prev,
                        thermal: { ...prev.thermal, invertMap: e.target.checked },
                      }),
                      true
                    )
                  }
                  className="accent-zinc-100 w-4 h-4 rounded"
                />
              </label>
            </section>
          </>
        )}

        {activeTab === 'motion' && (
          <>
            {/* Motion Blur */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                  Motion Blur
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate(
                      (prev) => ({
                        ...prev,
                        motionBlur: { ...prev.motionBlur, enabled: !prev.motionBlur.enabled },
                      }),
                      true
                    )
                  }
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                    state.motionBlur.enabled
                      ? 'border-zinc-200 bg-zinc-100 text-zinc-950'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  {state.motionBlur.enabled ? 'Ativado' : 'Desativado'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {BLUR_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!state.motionBlur.enabled}
                    onClick={() =>
                      onUpdate(
                        (prev) => ({
                          ...prev,
                          motionBlur: { ...prev.motionBlur, mode: m.id },
                        }),
                        true
                      )
                    }
                    className={`py-2 px-2.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-40 ${
                      state.motionBlur.mode === m.id
                        ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                        : 'border-zinc-800 bg-[#0B0B0C] text-zinc-400 hover:border-zinc-700'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <PrecisionSlider
                label="Intensidade do Motion Blur"
                value={state.motionBlur.strength}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.36}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                disabled={!state.motionBlur.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    motionBlur: { ...prev.motionBlur, strength: v },
                  }))
                }
              />

              {(state.motionBlur.mode === 'directional' || state.motionBlur.mode === 'wave') && (
                <PrecisionSlider
                  label="Ângulo do Rastro"
                  value={state.motionBlur.angle}
                  min={0}
                  max={360}
                  step={1}
                  unit="°"
                  defaultValue={12}
                  disabled={!state.motionBlur.enabled}
                  onChange={(v) =>
                    onUpdate((prev) => ({
                      ...prev,
                      motionBlur: { ...prev.motionBlur, angle: v },
                    }))
                  }
                />
              )}

              <PrecisionSlider
                label="Dispersão das Amostras"
                value={state.motionBlur.dispersion}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.48}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                disabled={!state.motionBlur.enabled}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    motionBlur: { ...prev.motionBlur, dispersion: v },
                  }))
                }
              />

              {state.motionBlur.mode === 'wave' && (
                <PrecisionSlider
                  label="Frequência da Onda"
                  value={state.motionBlur.waveFrequency}
                  min={1}
                  max={10}
                  step={0.1}
                  defaultValue={3.5}
                  disabled={!state.motionBlur.enabled}
                  onChange={(v) =>
                    onUpdate((prev) => ({
                      ...prev,
                      motionBlur: { ...prev.motionBlur, waveFrequency: v },
                    }))
                  }
                />
              )}
            </section>

            {/* Experimental Optical Effects */}
            <section className="space-y-4 pt-4 border-t border-zinc-800/80">
              <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                Óptica &amp; Textura Experimental
              </h3>

              <PrecisionSlider
                label="Foco Suave (Difusão)"
                value={state.optical.softFocus}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.22}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) =>
                  onUpdate((prev) => ({ ...prev, optical: { ...prev.optical, softFocus: v } }))
                }
              />

              <PrecisionSlider
                label="Fatias de Vidro (Deslocamento)"
                value={state.optical.sliceDisplacement}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.14}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    optical: { ...prev.optical, sliceDisplacement: v },
                  }))
                }
              />

              {state.optical.sliceDisplacement > 0.01 && (
                <PrecisionSlider
                  label="Quantidade de Fatias"
                  value={state.optical.sliceCount}
                  min={3}
                  max={24}
                  step={1}
                  defaultValue={9}
                  onChange={(v) =>
                    onUpdate((prev) => ({ ...prev, optical: { ...prev.optical, sliceCount: v } }))
                  }
                />
              )}

              <PrecisionSlider
                label="Mosaico / Pixelização"
                value={state.optical.pixelateAmount}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    optical: { ...prev.optical, pixelateAmount: v },
                  }))
                }
              />

              {state.optical.pixelateAmount > 0.01 && (
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs text-zinc-300">Pixelizar apenas em faixas seletivas</span>
                  <input
                    type="checkbox"
                    checked={state.optical.pixelateBands}
                    onChange={(e) =>
                      onUpdate(
                        (prev) => ({
                          ...prev,
                          optical: { ...prev.optical, pixelateBands: e.target.checked },
                        }),
                        true
                      )
                    }
                    className="accent-zinc-100 w-4 h-4 rounded"
                  />
                </label>
              )}

              <PrecisionSlider
                label="Aberração Cromática (RGB)"
                value={state.optical.chromaticAberration}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.28}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    optical: { ...prev.optical, chromaticAberration: v },
                  }))
                }
              />

              {state.optical.chromaticAberration > 0.01 && (
                <PrecisionSlider
                  label="Ângulo da Aberração"
                  value={state.optical.chromaticAngle}
                  min={0}
                  max={360}
                  step={1}
                  unit="°"
                  defaultValue={18}
                  onChange={(v) =>
                    onUpdate((prev) => ({
                      ...prev,
                      optical: { ...prev.optical, chromaticAngle: v },
                    }))
                  }
                />
              )}

              <PrecisionSlider
                label="Granulação de Filme"
                value={state.optical.grain}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.28}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) =>
                  onUpdate((prev) => ({ ...prev, optical: { ...prev.optical, grain: v } }))
                }
              />

              <PrecisionSlider
                label="Retícula Halftone"
                value={state.optical.halftone}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) =>
                  onUpdate((prev) => ({ ...prev, optical: { ...prev.optical, halftone: v } }))
                }
              />

              <PrecisionSlider
                label="Vinheta Óptica"
                value={state.optical.vignette}
                min={0}
                max={0.75}
                step={0.01}
                defaultValue={0.1}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) =>
                  onUpdate((prev) => ({ ...prev, optical: { ...prev.optical, vignette: v } }))
                }
              />
            </section>

            {/* GPU ASCII Shader Effect */}
            <section className="space-y-4 pt-4 border-t border-zinc-800/80">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                  ASCII Shader
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate(
                      (prev) => ({
                        ...prev,
                        optical: {
                          ...prev.optical,
                          asciiAmount: prev.optical.asciiAmount > 0.05 ? 0 : 1,
                        },
                      }),
                      true
                    )
                  }
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                    state.optical.asciiAmount > 0.01
                      ? 'border-zinc-200 bg-zinc-100 text-zinc-950'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  {state.optical.asciiAmount > 0.01 ? 'Ativado' : 'Desativado'}
                </button>
              </div>

              <PrecisionSlider
                label="Intensidade ASCII"
                value={state.optical.asciiAmount}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    optical: { ...prev.optical, asciiAmount: v },
                  }))
                }
              />

              {state.optical.asciiAmount > 0.01 && (
                <>
                  <div className="grid grid-cols-3 gap-1.5">
                    {ASCII_COLOR_MODES.map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() =>
                          onUpdate(
                            (prev) => ({
                              ...prev,
                              optical: { ...prev.optical, asciiColorMode: mode.id },
                            }),
                            true
                          )
                        }
                        className={`py-1.5 px-2 rounded-md border text-[11px] font-medium transition-colors ${
                          state.optical.asciiColorMode === mode.id
                            ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                            : 'border-zinc-800 bg-[#0B0B0C] text-zinc-400 hover:border-zinc-700'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>

                  <PrecisionSlider
                    label="Tamanho da Célula"
                    value={state.optical.asciiCellSize}
                    min={6}
                    max={36}
                    step={1}
                    unit="px"
                    defaultValue={14}
                    onChange={(v) =>
                      onUpdate((prev) => ({
                        ...prev,
                        optical: { ...prev.optical, asciiCellSize: v },
                      }))
                    }
                  />

                  <PrecisionSlider
                    label="Contraste dos Glifos"
                    value={state.optical.asciiContrast}
                    min={0.5}
                    max={2.4}
                    step={0.05}
                    defaultValue={1.2}
                    onChange={(v) =>
                      onUpdate((prev) => ({
                        ...prev,
                        optical: { ...prev.optical, asciiContrast: v },
                      }))
                    }
                  />
                </>
              )}
            </section>

            {/* Generative Animation Controls */}
            <section className="space-y-4 pt-4 border-t border-zinc-800/80">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-200 tracking-tight">
                  Animação Generativa
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate(
                      (prev) => ({
                        ...prev,
                        animation: { ...prev.animation, playing: !prev.animation.playing },
                      }),
                      true
                    )
                  }
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                    state.animation.playing
                      ? 'border-zinc-200 bg-zinc-100 text-zinc-950'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                  }`}
                >
                  {state.animation.playing ? 'Em Movimento' : 'Estática'}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {ANIM_MODES.map((am) => (
                  <button
                    key={am.id}
                    type="button"
                    onClick={() =>
                      onUpdate(
                        (prev) => ({
                          ...prev,
                          animation: { ...prev.animation, mode: am.id, playing: true },
                        }),
                        true
                      )
                    }
                    className={`py-1.5 px-2 rounded-md border text-[11px] font-medium transition-colors truncate ${
                      state.animation.mode === am.id
                        ? 'border-zinc-200 bg-zinc-800 text-zinc-100'
                        : 'border-zinc-800 bg-[#0B0B0C] text-zinc-400 hover:border-zinc-700'
                    }`}
                  >
                    {am.label}
                  </button>
                ))}
              </div>

              <PrecisionSlider
                label="Velocidade"
                value={state.animation.speed}
                min={0.15}
                max={2.5}
                step={0.05}
                unit="x"
                defaultValue={0.85}
                onChange={(v) =>
                  onUpdate((prev) => ({ ...prev, animation: { ...prev.animation, speed: v } }))
                }
              />

              <PrecisionSlider
                label="Amplitude do Movimento"
                value={state.animation.amplitude}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.42}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) =>
                  onUpdate((prev) => ({ ...prev, animation: { ...prev.animation, amplitude: v } }))
                }
              />
            </section>
          </>
        )}
      </div>
    </aside>
  );
};
