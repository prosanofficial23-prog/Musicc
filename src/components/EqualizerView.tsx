import React from 'react';
import {RotateCcw, SlidersHorizontal, Volume2} from 'lucide-react';
import {EQ_LABELS, EQUALIZER_PRESETS} from '../constants';
import type {EqualizerSettings} from '../types';

interface EqualizerViewProps {
  settings: EqualizerSettings;
  onChange: (next: EqualizerSettings) => void;
  audioEngineReady: boolean;
  onBack?: () => void;
}

export const EqualizerView: React.FC<EqualizerViewProps> = ({
  settings,
  onChange,
  audioEngineReady,
  onBack,
}) => {
  const handlePreset = (presetId: string) => {
    const preset = EQUALIZER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    onChange({
      ...settings,
      enabled: true,
      presetId: preset.id,
      bands: [...preset.bands] as [number, number, number, number, number],
      bassBoost: preset.bassBoost,
      virtualizer: preset.virtualizer,
    });
  };

  const handleBand = (idx: number, db: number) => {
    const nextBands = [...settings.bands] as [number, number, number, number, number];
    nextBands[idx] = db;
    onChange({
      ...settings,
      enabled: true,
      presetId: 'custom',
      bands: nextBands,
    });
  };

  const handleReset = () => {
    onChange({
      enabled: false,
      presetId: 'normal',
      bands: [0, 0, 0, 0, 0],
      bassBoost: 0,
      virtualizer: 0,
    });
  };

  return (
    <div className="space-y-6 animate-aura-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="text-xs font-medium text-[var(--aura-text-secondary)] hover:text-[var(--aura-text)] mb-1 cursor-pointer"
            >
              ← Back to Music
            </button>
          )}
          <h2 className="font-display text-2xl font-semibold tracking-tight">Equalizer</h2>
          <p className="text-sm text-[var(--aura-text-secondary)] mt-0.5">
            5-band parametric Web Audio processor ·{' '}
            {audioEngineReady ? 'Active on current session' : 'Engages automatically on playback'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-black/10 dark:border-white/12 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer min-h-[40px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled}
            onClick={() => onChange({...settings, enabled: !settings.enabled})}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer min-h-[40px] ${
              settings.enabled
                ? 'bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)]'
                : 'bg-black/8 dark:bg-white/10 text-[var(--aura-text)]'
            }`}
          >
            {settings.enabled ? 'Effects On' : 'Effects Off'}
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {EQUALIZER_PRESETS.map((preset) => {
          const active = settings.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handlePreset(preset.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[38px] ${
                active
                  ? 'bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)]'
                  : 'bg-black/[0.04] dark:bg-white/[0.06] text-[var(--aura-text-secondary)] hover:text-[var(--aura-text)]'
              }`}
            >
              {preset.name}
            </button>
          );
        })}
      </div>

      {/* 5-Band Sliders */}
      <div className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-5 sm:p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2 text-sm font-medium">
            <SlidersHorizontal className="w-4 h-4 text-[var(--aura-accent)]" />
            <span>Frequency Bands</span>
          </div>
          <span className="text-xs font-mono-num text-[var(--aura-text-muted)]">-12 dB to +12 dB</span>
        </div>

        <div className="grid grid-cols-5 gap-3 sm:gap-6">
          {settings.bands.map((val, idx) => (
            <div key={EQ_LABELS[idx]} className="flex flex-col items-center gap-3">
              <span className="text-xs font-mono-num font-medium tabular-nums text-[var(--aura-accent)]">
                {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}
              </span>

              <div className="relative h-44 w-10 flex items-center justify-center">
                <div className="absolute inset-y-2 w-1 rounded-full bg-black/10 dark:bg-white/10" />
                <div
                  className="absolute w-1 rounded-full bg-[var(--aura-accent)] transition-opacity"
                  style={{
                    opacity: settings.enabled ? 1 : 0.35,
                    bottom: val >= 0 ? '50%' : `${50 + (val / 12) * 44}%`,
                    top: val >= 0 ? `${50 - (val / 12) * 44}%` : '50%',
                  }}
                />
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={0.5}
                  value={val}
                  aria-label={`${EQ_LABELS[idx]} gain`}
                  onChange={(e) => handleBand(idx, parseFloat(e.target.value))}
                  className="aura-slider absolute w-40 -rotate-90 origin-center"
                />
              </div>

              <span className="text-[11px] sm:text-xs font-mono-num text-[var(--aura-text-secondary)] whitespace-nowrap">
                {EQ_LABELS[idx]}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Bass Boost & Spatial Virtualizer */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[var(--aura-accent)]" />
              <h3 className="text-sm font-semibold">Bass Boost</h3>
            </div>
            <span className="text-xs font-mono-num text-[var(--aura-accent)] tabular-nums">
              +{settings.bassBoost.toFixed(1)} dB
            </span>
          </div>
          <p className="text-xs text-[var(--aura-text-secondary)]">
            Low-shelf warmth centered at 95 Hz for richer sub-bass presence.
          </p>
          <input
            type="range"
            min={0}
            max={12}
            step={0.5}
            value={settings.bassBoost}
            aria-label="Bass boost level"
            onChange={(e) =>
              onChange({...settings, enabled: true, presetId: 'custom', bassBoost: parseFloat(e.target.value)})
            }
            className="aura-slider w-full bg-black/10 dark:bg-white/10 rounded-full"
          />
        </div>

        <div className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[var(--aura-accent)]" />
              <h3 className="text-sm font-semibold">Spatial Virtualizer</h3>
            </div>
            <span className="text-xs font-mono-num text-[var(--aura-accent)] tabular-nums">
              {Math.round(settings.virtualizer)}%
            </span>
          </div>
          <p className="text-xs text-[var(--aura-text-secondary)]">
            Subtle acoustic room width via short-delay parallel matrix.
          </p>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={settings.virtualizer}
            aria-label="Spatial virtualizer width"
            onChange={(e) =>
              onChange({...settings, enabled: true, presetId: 'custom', virtualizer: parseInt(e.target.value, 10)})
            }
            className="aura-slider w-full bg-black/10 dark:bg-white/10 rounded-full"
          />
        </div>
      </div>
    </div>
  );
};
