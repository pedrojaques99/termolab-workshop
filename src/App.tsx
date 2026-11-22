import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CanvasStage } from './components/CanvasStage';
import { ControlPanel, InspectorTab } from './components/ControlPanel';
import { ExportModal } from './components/ExportModal';
import { PresetModal } from './components/PresetModal';
import { ASPECT_RATIOS, DEFAULT_STUDIO_STATE } from './constants/presets';
import { ThermalStudioEngine } from './engine/webglEngine';
import { StudioPreset, StudioState } from './types/studio';
import { loadGoogleFont } from './utils/googleFonts';
import { randomizeAggressive, randomizeLight } from './utils/randomizer';

const MAX_HISTORY = 30;

export default function App() {
  const [state, setState] = useState<StudioState>(DEFAULT_STUDIO_STATE);
  const [activeTab, setActiveTab] = useState<InspectorTab>('thermal');
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [mediaNaturalSize, setMediaNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Undo / Redo history stacks
  const [past, setPast] = useState<StudioState[]>([]);
  const [future, setFuture] = useState<StudioState[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ThermalStudioEngine | null>(null);
  const mediaElementRef = useRef<HTMLImageElement | HTMLVideoElement | null>(null);
  const stateRef = useRef<StudioState>(state);
  const showOriginalRef = useRef<boolean>(showOriginal);
  const timePhaseRef = useRef<number>(0);
  const objectUrlRef = useRef<string | null>(null);

  stateRef.current = state;
  showOriginalRef.current = showOriginal;

  // Compute live canvas resolution from aspect ratio (or natural media dimensions)
  const { width: canvasWidth, height: canvasHeight } = useMemo(() => {
    if (state.aspectRatio === 'original' && mediaNaturalSize) {
      const maxDim = 1400;
      const scale = Math.min(1, maxDim / Math.max(mediaNaturalSize.w, mediaNaturalSize.h));
      return {
        width: Math.max(256, Math.round(mediaNaturalSize.w * scale)),
        height: Math.max(256, Math.round(mediaNaturalSize.h * scale)),
      };
    }
    const found = ASPECT_RATIOS.find((a) => a.id === state.aspectRatio) ?? ASPECT_RATIOS[0];
    return { width: found.width, height: found.height };
  }, [state.aspectRatio, mediaNaturalSize]);

  // Preload default typography font on mount
  useEffect(() => {
    loadGoogleFont(DEFAULT_STUDIO_STATE.typography.fontFamily);
  }, []);

  // Push history helper
  const updateState = useCallback(
    (updater: (prev: StudioState) => StudioState, recordHistory = false) => {
      setState((prev) => {
        const next = updater(prev);
        if (recordHistory) {
          setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
          setFuture([]);
          setActivePresetId(null);
        }
        return next;
      });
    },
    []
  );

  // Initialize WebGL2 engine and animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let engine: ThermalStudioEngine;
    try {
      engine = new ThermalStudioEngine(canvas);
      engineRef.current = engine;
      setWebglError(null);
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'Erro ao inicializar o motor gráfico WebGL2.'
      );
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      const cur = stateRef.current;
      if (cur.animation.playing) {
        const loopSec = Math.max(1, cur.animation.loopDuration);
        timePhaseRef.current = (timePhaseRef.current + (dt * cur.animation.speed) / loopSec) % 1;
      }

      engine.render(cur, mediaElementRef.current, timePhaseRef.current, showOriginalRef.current);
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Resize WebGL buffers when aspect ratio changes
  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.resize(canvasWidth, canvasHeight);
    }
  }, [canvasWidth, canvasHeight]);

  // Cleanup uploaded object URL on unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  // Load image or video file
  const handleUploadFile = useCallback(
    (file: File) => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      const url = URL.createObjectURL(file);
      objectUrlRef.current = url;

      if (file.type.startsWith('video/')) {
        const video = document.createElement('video');
        video.src = url;
        video.loop = true;
        video.muted = true;
        video.playsInline = true;
        video.crossOrigin = 'anonymous';
        video.onloadedmetadata = () => {
          setMediaNaturalSize({ w: video.videoWidth, h: video.videoHeight });
          video.play().catch(() => {});
          mediaElementRef.current = video;
          updateState(
            (prev) => ({
              ...prev,
              media: {
                ...prev.media,
                sourceType: 'video',
                mediaUrl: url,
                mediaName: file.name,
                scale: 1,
                offsetX: 0,
                offsetY: 0,
                rotation: 0,
              },
            }),
            true
          );
        };
      } else {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          setMediaNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
          mediaElementRef.current = img;
          updateState(
            (prev) => ({
              ...prev,
              media: {
                ...prev.media,
                sourceType: 'image',
                mediaUrl: url,
                mediaName: file.name,
                scale: 1,
                offsetX: 0,
                offsetY: 0,
                rotation: 0,
              },
            }),
            true
          );
        };
        img.src = url;
      }
    },
    [updateState]
  );

  // Load one of the user's 5 reference images from /assets/aistudio/
  const handleSelectReference = useCallback(
    (url: string, name: string) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        setMediaNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
        mediaElementRef.current = img;
        updateState(
          (prev) => ({
            ...prev,
            media: {
              ...prev.media,
              sourceType: 'reference',
              mediaUrl: url,
              mediaName: name,
              scale: 1,
              offsetX: 0,
              offsetY: 0,
              rotation: 0,
            },
          }),
          true
        );
      };
      img.src = url;
    },
    [updateState]
  );

  // Apply curated preset
  const handleApplyPreset = useCallback(async (preset: StudioPreset) => {
    if (preset.patch.typography?.fontFamily) {
      await loadGoogleFont(preset.patch.typography.fontFamily);
    }
    setState((prev) => {
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
      setFuture([]);

      // Preserve user's uploaded image/video if they already uploaded one
      const preserveUserMedia =
        prev.media.sourceType === 'image' ||
        prev.media.sourceType === 'video' ||
        prev.media.sourceType === 'reference';

      const nextMedia = preserveUserMedia
        ? {
            ...prev.media,
            contrast: preset.patch.media?.contrast ?? prev.media.contrast,
            brightness: preset.patch.media?.brightness ?? prev.media.brightness,
          }
        : {
            ...prev.media,
            ...preset.patch.media,
          };

      return {
        ...prev,
        aspectRatio: preset.patch.aspectRatio ?? prev.aspectRatio,
        media: nextMedia,
        typography: { ...prev.typography, ...preset.patch.typography },
        thermal: { ...prev.thermal, ...preset.patch.thermal },
        motionBlur: { ...prev.motionBlur, ...preset.patch.motionBlur },
        optical: { ...prev.optical, ...preset.patch.optical },
        animation: { ...prev.animation, ...preset.patch.animation },
        seed: Math.floor(Math.random() * 9999),
      };
    });
    setActivePresetId(preset.id);
  }, []);

  // Randomizers
  const handleRandomizeLight = useCallback(() => {
    updateState((prev) => randomizeLight(prev), true);
  }, [updateState]);

  const handleRandomizeAggressive = useCallback(async () => {
    const next = randomizeAggressive(stateRef.current);
    if (next.typography.enabled) {
      await loadGoogleFont(next.typography.fontFamily);
    }
    setState((prev) => {
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
      setFuture([]);
      return next;
    });
    setActivePresetId(null);
  }, []);

  const handleUndo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setFuture((f) => [stateRef.current, ...f.slice(0, MAX_HISTORY - 1)]);
      setState(previous);
      return p.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), stateRef.current]);
      setState(next);
      return f.slice(1);
    });
  }, []);

  const handleReset = useCallback(() => {
    mediaElementRef.current = null;
    setMediaNaturalSize(null);
    updateState(() => DEFAULT_STUDIO_STATE, true);
  }, [updateState]);

  const handleDragPosition = useCallback((dxNorm: number, dyNorm: number, moveMedia: boolean) => {
    setState((prev) => {
      if (moveMedia) {
        return {
          ...prev,
          media: {
            ...prev.media,
            offsetX: Math.min(0.6, Math.max(-0.6, prev.media.offsetX + dxNorm)),
            offsetY: Math.min(0.6, Math.max(-0.6, prev.media.offsetY + dyNorm)),
          },
        };
      }
      return {
        ...prev,
        typography: {
          ...prev.typography,
          x: Math.min(1, Math.max(0, prev.typography.x + dxNorm)),
          y: Math.min(1, Math.max(0, prev.typography.y + dyNorm)),
        },
      };
    });
  }, []);

  const handleInlineEditText = useCallback(
    (text: string, enableAtPos?: { x: number; y: number }) => {
      setState((prev) => ({
        ...prev,
        typography: {
          ...prev.typography,
          enabled: true,
          text,
          x: enableAtPos ? enableAtPos.x : prev.typography.x,
          y: enableAtPos ? enableAtPos.y : prev.typography.y,
        },
      }));
    },
    []
  );

  // Studio keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.code === 'Space') {
        e.preventDefault();
        updateState(
          (prev) => ({
            ...prev,
            animation: { ...prev.animation, playing: !prev.animation.playing },
          }),
          false
        );
      } else if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        if (e.shiftKey) handleRandomizeAggressive();
        else handleRandomizeLight();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleRandomizeLight, handleRandomizeAggressive, updateState]);

  return (
    <div className="min-h-screen lg:h-screen w-screen flex flex-col bg-[#0B0B0C] text-zinc-100 lg:overflow-hidden">
      {/* Top Bar — Strict 3-Zone Contract */}
      <header className="h-14 px-6 border-b border-zinc-800/90 bg-[#121214] flex items-center justify-between gap-8 shrink-0">
        {/* Zone 1: Single-line Brand Wordmark */}
        <span className="font-display text-base font-bold tracking-tight text-zinc-100 whitespace-nowrap shrink-0">
          TermoLab
        </span>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-zinc-400">
          <button
            type="button"
            onClick={() => setPresetsOpen(true)}
            className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
          >
            Presets
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('media')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'media' ? 'text-zinc-100' : 'hover:text-zinc-100'
            }`}
          >
            Mídia
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('typography')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'typography' ? 'text-zinc-100' : 'hover:text-zinc-100'
            }`}
          >
            Tipografia
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('thermal')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'thermal' ? 'text-zinc-100' : 'hover:text-zinc-100'
            }`}
          >
            Termal
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('motion')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'motion' ? 'text-zinc-100' : 'hover:text-zinc-100'
            }`}
          >
            Motion
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="px-4 py-2 rounded-lg bg-zinc-100 text-zinc-950 text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-300"
          >
            Exportar
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      {webglError ? (
        <div className="flex-1 flex items-center justify-center p-8 text-center">
          <div className="max-w-md space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">WebGL2 indisponível</h2>
            <p className="text-xs text-zinc-400">{webglError}</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <CanvasStage
            canvasRef={canvasRef}
            state={state}
            width={canvasWidth}
            height={canvasHeight}
            showOriginal={showOriginal}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
            onToggleOriginal={setShowOriginal}
            onRandomizeLight={handleRandomizeLight}
            onRandomizeAggressive={handleRandomizeAggressive}
            onTogglePlay={() =>
              updateState(
                (prev) => ({
                  ...prev,
                  animation: { ...prev.animation, playing: !prev.animation.playing },
                }),
                false
              )
            }
            onUndo={handleUndo}
            onRedo={handleRedo}
            onReset={handleReset}
            onDragPosition={handleDragPosition}
            onInlineEditText={handleInlineEditText}
            onDropFile={handleUploadFile}
          />

          <ControlPanel
            state={state}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onUpdate={updateState}
            onUploadFile={handleUploadFile}
            onSelectReference={handleSelectReference}
          />
        </div>
      )}

      {/* Modals */}
      <PresetModal
        open={presetsOpen}
        activePresetId={activePresetId}
        onClose={() => setPresetsOpen(false)}
        onApplyPreset={handleApplyPreset}
      />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        state={state}
        baseWidth={canvasWidth}
        baseHeight={canvasHeight}
        engineRef={engineRef}
        mediaElementRef={mediaElementRef}
        timePhaseRef={timePhaseRef}
      />
    </div>
  );
}
