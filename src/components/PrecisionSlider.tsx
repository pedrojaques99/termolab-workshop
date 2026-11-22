import React from 'react';

interface PrecisionSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  defaultValue?: number;
  formatValue?: (val: number) => string;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export const PrecisionSlider: React.FC<PrecisionSliderProps> = ({
  label,
  value,
  min,
  max,
  step = 0.01,
  unit = '',
  defaultValue,
  formatValue,
  onChange,
  disabled = false,
}) => {
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min || 1)) * 100));
  const displayValue = formatValue
    ? formatValue(value)
    : `${step >= 1 ? Math.round(value) : value.toFixed(step >= 0.1 ? 1 : 2)}${unit}`;

  const handleDoubleClick = () => {
    if (disabled || defaultValue === undefined) return;
    onChange(defaultValue);
  };

  return (
    <div
      className={`group flex flex-col gap-1.5 select-none ${disabled ? 'opacity-40 pointer-events-none' : ''}`}
      onDoubleClick={handleDoubleClick}
      title={defaultValue !== undefined ? 'Duplo clique para restaurar padrão' : undefined}
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-zinc-300 font-medium tracking-tight truncate">{label}</span>
        <span className="font-mono text-[11px] text-zinc-400 group-hover:text-zinc-200 transition-colors tabular-nums shrink-0">
          {displayValue}
        </span>
      </div>
      <div className="relative flex items-center h-5">
        <div className="absolute inset-x-0 h-[2px] rounded-full bg-zinc-800 overflow-hidden pointer-events-none">
          <div
            className="h-full bg-zinc-200 transition-[width] duration-75"
            style={{ width: `${pct}%` }}
          />
        </div>
        <input
          type="range"
          className="studio-slider relative z-10"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-label={label}
          onChange={(e) => onChange(parseFloat(e.target.value))}
        />
      </div>
    </div>
  );
};
