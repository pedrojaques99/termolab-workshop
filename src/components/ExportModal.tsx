import React, { useEffect, useState } from 'react';
import { Download, Film, Image as ImageIcon, Loader2, X } from 'lucide-react';
import { ThermalStudioEngine } from '../engine/webglEngine';
import { StudioState } from '../types/studio';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  state: StudioState;
  baseWidth: number;
  baseHeight: number;
  engineRef: React.MutableRefObject<ThermalStudioEngine | null>;
  mediaElementRef: React.MutableRefObject<HTMLImageElement | HTMLVideoElement | null>;
  timePhaseRef: React.MutableRefObject<number>;
}

type ExportTab = 'image' | 'video';
type ImageFormat = 'image/png' | 'image/jpeg' | 'image/webp';
type ImageScale = 1 | 2 | 3;
type VideoResolution = '1080' | '1440';

function getSupportedVideoMime(): { mimeType: string; extension: string; label: string } {
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E', extension: 'mp4', label: 'MP4 (H.264)' },
    { mimeType: 'video/mp4', extension: 'mp4', label: 'MP4' },
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm', label: 'WebM (VP9 Alta Qualidade)' },
    { mimeType: 'video/webm;codecs=vp8', extension: 'webm', label: 'WebM (VP8)' },
    { mimeType: 'video/webm', extension: 'webm', label: 'WebM' },
  ];
  if (typeof MediaRecorder !== 'undefined') {
    for (const c of candidates) {
      if (MediaRecorder.isTypeSupported(c.mimeType)) {
        return c;
      }
    }
  }
  return { mimeType: 'video/webm', extension: 'webm', label: 'WebM' };
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  state,
  baseWidth,
  baseHeight,
  engineRef,
  mediaElementRef,
  timePhaseRef,
}) => {
  const [tab, setTab] = useState<ExportTab>('image');
  const [imgFormat, setImgFormat] = useState<ImageFormat>('image/png');
  const [imgScale, setImgScale] = useState<ImageScale>(2);
  const [videoDuration, setVideoDuration] = useState<number>(state.animation.loopDuration || 5);
  const [videoFps, setVideoFps] = useState<30 | 60>(30);
  const [videoRes, setVideoRes] = useState<VideoResolution>('1080');

  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const videoCodec = getSupportedVideoMime();

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setProgress(0);
    setVideoDuration(state.animation.loopDuration || 5);
  }, [open, state.animation.loopDuration]);

  useEffect(() => {
    if (!open || isExporting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, isExporting, onClose]);

  if (!open) return null;

  const targetImgW = Math.round(baseWidth * imgScale);
  const targetImgH = Math.round(baseHeight * imgScale);

  const maxSide = videoRes === '1440' ? 1920 : 1280;
  const aspect = baseWidth / Math.max(1, baseHeight);
  const targetVidW = Math.round((aspect >= 1 ? maxSide : maxSide * aspect) / 2) * 2;
  const targetVidH = Math.round((aspect >= 1 ? maxSide / aspect : maxSide) / 2) * 2;

  const handleExportImage = async () => {
    if (!engineRef.current) return;
    setIsExporting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const blob = await engineRef.current.renderHighResBlob(
        state,
        mediaElementRef.current,
        targetImgW,
        targetImgH,
        timePhaseRef.current,
        imgFormat,
        0.96
      );
      const ext = imgFormat === 'image/png' ? 'png' : imgFormat === 'image/webp' ? 'webp' : 'jpg';
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      triggerDownload(blob, `termolab-${targetImgW}x${targetImgH}-${stamp}.${ext}`);
      setSuccessMsg(`Imagem ${targetImgW}×${targetImgH}px exportada com sucesso.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao exportar imagem.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportVideo = async () => {
    if (typeof MediaRecorder === 'undefined') {
      setErrorMsg('Gravação de vídeo não é suportada por este navegador.');
      return;
    }

    setIsExporting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setProgress(0);

    const recordCanvas = document.createElement('canvas');
    let recordEngine: ThermalStudioEngine | null = null;

    try {
      recordEngine = new ThermalStudioEngine(recordCanvas);
      recordEngine.resize(targetVidW, targetVidH);

      // Force animation playing during video export so loops move smoothly
      const exportState: StudioState = {
        ...state,
        animation: {
          ...state.animation,
          playing: true,
          amplitude: Math.max(0.25, state.animation.amplitude),
        },
      };

      // Render first frame before captureStream starts
      recordEngine.render(exportState, mediaElementRef.current, 0, false);

      const stream = recordCanvas.captureStream(videoFps);
      const recorder = new MediaRecorder(stream, {
        mimeType: videoCodec.mimeType,
        videoBitsPerSecond: videoRes === '1440' ? 18_000_000 : 12_000_000,
      });

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const completedPromise = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: videoCodec.mimeType }));
        };
        recorder.onerror = () => reject(new Error('Erro durante a codificação do vídeo.'));
      });

      recorder.start(100);

      const totalMs = videoDuration * 1000;
      const startTime = performance.now();

      await new Promise<void>((resolve) => {
        const tick = (now: number) => {
          const elapsed = now - startTime;
          const pct = Math.min(1, elapsed / totalMs);
          setProgress(pct);

          // Seamless loop phase 0..1 across duration
          const phase = (pct * exportState.animation.speed) % 1;
          recordEngine?.render(exportState, mediaElementRef.current, phase, false);

          if (elapsed < totalMs) {
            requestAnimationFrame(tick);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(tick);
      });

      recorder.stop();
      stream.getTracks().forEach((t) => t.stop());

      const videoBlob = await completedPromise;
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      triggerDownload(
        videoBlob,
        `termolab-${targetVidW}x${targetVidH}-${videoDuration}s-${stamp}.${videoCodec.extension}`
      );
      setSuccessMsg(`Vídeo ${targetVidW}×${targetVidH} (${videoDuration}s) salvo em .${videoCodec.extension}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha na exportação de vídeo.');
    } finally {
      recordEngine?.dispose();
      setIsExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Exportar Mídia em Alta Resolução"
      onClick={() => {
        if (!isExporting) onClose();
      }}
    >
      <div
        className="w-full max-w-lg bg-[#121214] border border-zinc-800 rounded-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800">
          <div>
            <h2 className="text-base font-semibold text-zinc-100 tracking-tight">
              Exportar Mídia
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Renderização direta via GPU em resolução real, sem perda de nitidez.
            </p>
          </div>
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 transition-colors disabled:opacity-40"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Segmented Tab Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-zinc-900 rounded-lg border border-zinc-800">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => setTab('image')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'image'
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Imagem Estática
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => setTab('video')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'video'
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              Vídeo em Loop
            </button>
          </div>

          {tab === 'image' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-2">
                  Resolução de Saída
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { s: 1 as ImageScale, label: '1x HD', desc: `${baseWidth}×${baseHeight}` },
                    { s: 2 as ImageScale, label: '2x 2K', desc: `${baseWidth * 2}×${baseHeight * 2}` },
                    { s: 3 as ImageScale, label: '3x Ultra', desc: `${baseWidth * 3}×${baseHeight * 3}` },
                  ]).map((opt) => (
                    <button
                      key={opt.s}
                      type="button"
                      disabled={isExporting}
                      onClick={() => setImgScale(opt.s)}
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        imgScale === opt.s
                          ? 'border-zinc-200 bg-zinc-800/80 text-zinc-100'
                          : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      <div className="text-xs font-semibold">{opt.label}</div>
                      <div className="font-mono text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                        {opt.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-2">
                  Formato do Arquivo
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'image/png' as ImageFormat, label: 'PNG', hint: 'Sem perda' },
                    { id: 'image/jpeg' as ImageFormat, label: 'JPEG', hint: 'Qualidade 96%' },
                    { id: 'image/webp' as ImageFormat, label: 'WebP', hint: 'Leve e nítido' },
                  ]).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      disabled={isExporting}
                      onClick={() => setImgFormat(f.id)}
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        imgFormat === f.id
                          ? 'border-zinc-200 bg-zinc-800/80 text-zinc-100'
                          : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      <div className="text-xs font-semibold">{f.label}</div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">{f.hint}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-2">
                  Duração do Loop
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[3, 5, 8, 12].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      disabled={isExporting}
                      onClick={() => setVideoDuration(sec)}
                      className={`py-2 px-3 rounded-lg border font-mono text-xs tabular-nums transition-colors ${
                        videoDuration === sec
                          ? 'border-zinc-200 bg-zinc-800/80 text-zinc-100'
                          : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-2">
                    Taxa de Quadros
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {([30, 60] as const).map((fps) => (
                      <button
                        key={fps}
                        type="button"
                        disabled={isExporting}
                        onClick={() => setVideoFps(fps)}
                        className={`py-2 px-3 rounded-lg border font-mono text-xs tabular-nums transition-colors ${
                          videoFps === fps
                            ? 'border-zinc-200 bg-zinc-800/80 text-zinc-100'
                            : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700'
                        }`}
                      >
                        {fps} fps
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-2">
                    Qualidade
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { id: '1080' as VideoResolution, label: 'HD' },
                      { id: '1440' as VideoResolution, label: 'Full HD+' },
                    ]).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        disabled={isExporting}
                        onClick={() => setVideoRes(r.id)}
                        className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                          videoRes === r.id
                            ? 'border-zinc-200 bg-zinc-800/80 text-zinc-100'
                            : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-400 pt-1">
                <span>Codec detectado: {videoCodec.label}</span>
                <span className="font-mono tabular-nums">
                  {targetVidW}×{targetVidH}
                </span>
              </div>

              {isExporting && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-200">Gravando composição em tempo real...</span>
                    <span className="font-mono text-zinc-300 tabular-nums">
                      {Math.round(progress * 100)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-zinc-100 transition-[width] duration-75"
                      style={{ width: `${Math.round(progress * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <p className="text-xs text-rose-400">{errorMsg}</p>
          )}
          {successMsg && (
            <p className="text-xs text-emerald-400">{successMsg}</p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-800">
            <button
              type="button"
              disabled={isExporting}
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors disabled:opacity-40"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={tab === 'image' ? handleExportImage : handleExportVideo}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-zinc-100 text-zinc-950 text-xs font-semibold hover:bg-white transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {tab === 'image' ? 'Renderizando...' : 'Capturando vídeo...'}
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  {tab === 'image'
                    ? `Baixar ${targetImgW}×${targetImgH}`
                    : `Gravar Vídeo (${videoDuration}s)`}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
