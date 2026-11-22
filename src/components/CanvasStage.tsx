import React, { useEffect, useRef, useState } from 'react';
import {
  Dices,
  Eye,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Undo2,
  Upload,
  Zap,
} from 'lucide-react';
import { StudioState } from '../types/studio';

interface CanvasStageProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  state: StudioState;
  width: number;
  height: number;
  showOriginal: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onToggleOriginal: (val: boolean) => void;
  onRandomizeLight: () => void;
  onRandomizeAggressive: () => void;
  onTogglePlay: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onDragPosition: (dxNorm: number, dyNorm: number, moveMedia: boolean) => void;
  onInlineEditText: (text: string, enableAtPos?: { x: number; y: number }) => void;
  onDropFile: (file: File) => void;
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  canvasRef,
  state,
  width,
  height,
  showOriginal,
  canUndo,
  canRedo,
  onToggleOriginal,
  onRandomizeLight,
  onRandomizeAggressive,
  onTogglePlay,
  onUndo,
  onRedo,
  onReset,
  onDragPosition,
  onInlineEditText,
  onDropFile,
}) => {
  const [isDraggingCanvas, setIsDraggingCanvas] = useState(false);
  const [isPanningViewport, setIsPanningViewport] = useState(false);
  const [isFileHover, setIsFileHover] = useState(false);
  const [isEditingInline, setIsEditingInline] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const inlineInputRef = useRef<HTMLTextAreaElement | null>(null);

  const resetViewport = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Auto-focus and select inline text editor when opened via double-click
  useEffect(() => {
    if (isEditingInline && inlineInputRef.current) {
      inlineInputRef.current.focus();
      inlineInputRef.current.select();
    }
  }, [isEditingInline]);

  // Smooth mouse-wheel / trackpad zoom centered around cursor
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cursorX = e.clientX - (rect.left + rect.width * 0.5);
      const cursorY = e.clientY - (rect.top + rect.height * 0.5);

      // Exponential zoom feels natural on both trackpads and discrete mouse wheels
      const zoomFactor = Math.exp(-e.deltaY * 0.0018);

      setZoom((prevZoom) => {
        const nextZoom = Math.min(4, Math.max(0.35, Number((prevZoom * zoomFactor).toFixed(4))));
        const ratio = nextZoom / prevZoom;

        setPan((prevPan) => {
          if (nextZoom <= 1.001 && prevZoom > 1.001 && ratio < 1) {
            return { x: prevPan.x * 0.6, y: prevPan.y * 0.6 };
          }
          return {
            x: cursorX - (cursorX - prevPan.x) * ratio,
            y: cursorY - (cursorY - prevPan.y) * ratio,
          };
        });

        return nextZoom;
      });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Keyboard shortcut Ctrl/Cmd + 0 to reset zoom
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === '0') {
        e.preventDefault();
        resetViewport();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Middle-click or Shift + left-click pans the zoomed viewport
    if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsPanningViewport(true);
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanningViewport || !lastPointerRef.current) return;
    const dx = e.clientX - lastPointerRef.current.x;
    const dy = e.clientY - lastPointerRef.current.y;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    setPan((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanningViewport) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    setIsPanningViewport(false);
    lastPointerRef.current = null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || e.shiftKey || isEditingInline) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingCanvas(true);
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingCanvas || !lastPointerRef.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dx = (e.clientX - lastPointerRef.current.x) / Math.max(1, rect.width);
    const dy = (e.clientY - lastPointerRef.current.y) / Math.max(1, rect.height);
    lastPointerRef.current = { x: e.clientX, y: e.clientY };

    const moveMedia = e.altKey || !state.typography.enabled;
    onDragPosition(dx, dy, moveMedia);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingCanvas) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    setIsDraggingCanvas(false);
    lastPointerRef.current = null;
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const clickX = Math.min(0.92, Math.max(0.08, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const clickY = Math.min(0.92, Math.max(0.08, (e.clientY - rect.top) / Math.max(1, rect.height)));

    // If typography was turned off, enable it right where the user double-clicked
    if (!state.typography.enabled) {
      onInlineEditText(state.typography.text || 'THERMAL', { x: clickX, y: clickY });
    }
    setIsEditingInline(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isFileHover) setIsFileHover(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsFileHover(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsFileHover(false);
    const file = e.dataTransfer.files?.[0];
    if (file && (file.type.startsWith('image/') || file.type.startsWith('video/'))) {
      onDropFile(file);
    }
  };

  // Clamp inline overlay box position so it never clips outside the canvas frame
  const editorLeftPct = Math.min(82, Math.max(18, state.typography.x * 100));
  const editorTopPct = Math.min(86, Math.max(14, state.typography.y * 100));
  const zoomPercent = Math.round(zoom * 100);

  return (
    <main
      className="flex-1 min-w-0 min-h-[56vh] lg:h-full flex flex-col items-center justify-between studio-backdrop relative overflow-hidden p-4 lg:p-6"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Top quiet unboxed canvas metadata + interactive zoom readout */}
      <div className="w-full flex items-center justify-between text-xs text-zinc-500 px-1 shrink-0 z-10">
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span>{width} × {height}</span>
          <span aria-hidden="true">·</span>
          <span>{state.aspectRatio}</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={resetViewport}
            className="text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer"
            title="Clique para restaurar zoom 100% (Ctrl+0)"
          >
            {zoomPercent}%
          </button>
          {showOriginal && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-zinc-200 font-sans font-medium">Visualizando Original</span>
            </>
          )}
        </div>
        <div className="hidden sm:block text-zinc-500 truncate">
          Scroll: zoom · Shift + arraste: mover câmera · Duplo clique: digitar
        </div>
      </div>

      {/* Live WebGL Viewport with Scroll Zoom & Pan */}
      <div
        ref={stageRef}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        onPointerCancel={handleViewportPointerUp}
        className={`flex-1 w-full min-h-0 flex items-center justify-center py-4 overflow-hidden select-none ${
          isPanningViewport ? 'cursor-grabbing' : ''
        }`}
      >
        <div
          className="relative flex items-center justify-center max-w-full max-h-full will-change-transform"
          style={{
            aspectRatio: `${width} / ${height}`,
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onDoubleClick={handleCanvasDoubleClick}
            className={`max-w-full max-h-[calc(100vh-190px)] w-auto h-auto object-contain rounded-sm border border-zinc-800/90 shadow-[0_24px_80px_rgba(0,0,0,0.65)] touch-none ${
              isDraggingCanvas ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          />

          {/* Quick Inline Typography Editor (triggered by double-click on canvas) */}
          {isEditingInline && (
            <div
              className="absolute z-20 w-[min(86%,340px)] bg-[#121214]/95 backdrop-blur-md border border-zinc-200/80 rounded-lg p-2.5 shadow-2xl"
              style={{
                left: `${editorLeftPct}%`,
                top: `${editorTopPct}%`,
                transform: `translate(-50%, -50%) scale(${1 / Math.max(0.65, zoom)})`,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <textarea
                ref={inlineInputRef}
                rows={Math.min(5, Math.max(2, state.typography.text.split('\n').length))}
                value={state.typography.text}
                onChange={(e) => onInlineEditText(e.target.value)}
                onBlur={() => setIsEditingInline(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' || ((e.metaKey || e.ctrlKey) && e.key === 'Enter')) {
                    e.preventDefault();
                    setIsEditingInline(false);
                  }
                }}
                placeholder="Digite o texto..."
                style={{
                  fontFamily: `"${state.typography.fontFamily}", sans-serif`,
                  textAlign: state.typography.align,
                }}
                className="w-full bg-transparent text-zinc-100 text-lg font-semibold leading-tight focus:outline-none resize-none placeholder:text-zinc-500"
              />
              <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-zinc-800 text-[11px] text-zinc-400">
                <span>Enter: nova linha · Esc: concluir</span>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setIsEditingInline(false);
                  }}
                  className="text-zinc-100 font-medium hover:underline"
                >
                  OK
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Studio Action Bar */}
      <div className="w-full flex flex-wrap items-center justify-center gap-2 shrink-0">
        <div className="flex items-center gap-1.5 p-1.5 bg-[#121214]/95 border border-zinc-800 rounded-xl shadow-lg">
          <button
            type="button"
            onClick={onRandomizeLight}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-zinc-200 bg-zinc-800/80 hover:bg-zinc-700/90 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-300"
            title="Variações sutis e harmônicas (Atalho: R)"
          >
            <Dices className="w-3.5 h-3.5 text-zinc-300" />
            Randomizar Leve
          </button>

          <button
            type="button"
            onClick={onRandomizeAggressive}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold text-zinc-950 bg-zinc-100 hover:bg-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-300"
            title="Mutações radicais de paleta, motion blur, ASCII e óptica (Atalho: Shift+R)"
          >
            <Zap className="w-3.5 h-3.5" />
            Randomizar Agressivo
          </button>

          <div className="w-px h-5 bg-zinc-800 mx-1" aria-hidden="true" />

          <button
            type="button"
            onClick={onTogglePlay}
            className={`w-9 h-9 flex items-center justify-center rounded-lg transition-colors shrink-0 ${
              state.animation.playing
                ? 'bg-zinc-800 text-zinc-100 hover:bg-zinc-700'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60'
            }`}
            title={state.animation.playing ? 'Pausar animação (Espaço)' : 'Reproduzir animação (Espaço)'}
            aria-label={state.animation.playing ? 'Pausar animação' : 'Reproduzir animação'}
          >
            {state.animation.playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => onToggleOriginal(!showOriginal)}
            className={`w-9 h-9 flex items-center justify-center rounded-lg transition-colors shrink-0 ${
              showOriginal
                ? 'bg-zinc-100 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60'
            }`}
            title={showOriginal ? 'Voltar para composição processada' : 'Comparar com imagem original'}
            aria-label="Comparar original"
            aria-pressed={showOriginal}
          >
            <Eye className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-5 bg-zinc-800 mx-0.5" aria-hidden="true" />

          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60 transition-colors disabled:opacity-30 disabled:pointer-events-none shrink-0"
            title="Desfazer (Ctrl+Z)"
            aria-label="Desfazer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60 transition-colors disabled:opacity-30 disabled:pointer-events-none shrink-0"
            title="Refazer (Ctrl+Shift+Z)"
            aria-label="Refazer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onReset}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60 transition-colors shrink-0"
            title="Restaurar composição padrão"
            aria-label="Restaurar composição padrão"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Drag & Drop File Overlay */}
      {isFileHover && (
        <div className="absolute inset-4 z-30 rounded-xl border-2 border-dashed border-zinc-300 bg-[#0B0B0C]/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3 pointer-events-none">
          <Upload className="w-8 h-8 text-zinc-200" />
          <p className="text-sm font-medium text-zinc-100">
            Solte sua imagem ou vídeo aqui
          </p>
          <p className="text-xs text-zinc-400">
            Suporta PNG, JPG, WebP, SVG, MP4 e WebM
          </p>
        </div>
      )}
    </main>
  );
};
