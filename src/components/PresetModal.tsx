import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { STUDIO_PRESETS } from '../constants/presets';
import { StudioPreset } from '../types/studio';

interface PresetModalProps {
  open: boolean;
  activePresetId: string | null;
  onClose: () => void;
  onApplyPreset: (preset: StudioPreset) => void;
}

export const PresetModal: React.FC<PresetModalProps> = ({
  open,
  activePresetId,
  onClose,
  onApplyPreset,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Presets de Composição"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[#121214] border border-zinc-800 rounded-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800">
          <div>
            <h2 className="text-base font-semibold text-zinc-100 tracking-tight">
              Presets de Composição
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Configurações calibradas a partir das referências visuais. Todos os parâmetros continuam editáveis.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 transition-colors"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-6">
          {STUDIO_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onApplyPreset(preset);
                  onClose();
                }}
                className={`group text-left rounded-lg border transition-all overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-200 ${
                  isActive
                    ? 'border-zinc-200 bg-zinc-900'
                    : 'border-zinc-800 bg-[#161619] hover:border-zinc-600'
                }`}
              >
                <div
                  className="h-24 w-full relative overflow-hidden"
                  style={{ background: preset.previewGradient }}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                </div>
                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-zinc-100 truncate">
                      {preset.name}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-500 shrink-0">
                      {preset.patch.aspectRatio ?? '4:5'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                    {preset.subtitle}
                  </p>
                  <div className="text-[11px] text-zinc-500 mt-2.5">
                    {preset.referenceHint}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
