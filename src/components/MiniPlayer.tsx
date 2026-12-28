import React from 'react';
import {
  Heart,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {PlaybackPreferences, Track} from '../types';
import {formatTime} from '../lib/format';
import {Artwork} from './Artwork';

interface MiniPlayerProps {
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  prefs: PlaybackPreferences;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (sec: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFavourite: () => void;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onExpand: () => void;
}

export const MiniPlayer: React.FC<MiniPlayerProps> = ({
  track,
  isPlaying,
  currentTime,
  duration,
  prefs,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFavourite,
  onVolumeChange,
  onToggleMute,
  onExpand,
}) => {
  if (!track) return null;

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="relative w-full bg-white/95 dark:bg-[#0c0d11]/95 backdrop-blur-xl border-t border-black/8 dark:border-white/10">
      {/* Subtle top progress line for mobile quick glance */}
      <div className="md:hidden h-[2px] w-full bg-black/8 dark:bg-white/10">
        <div
          className="h-full bg-[var(--aura-accent)] transition-all duration-150"
          style={{width: `${progress}%`}}
        />
      </div>

      {/* Mobile Compact Mini Player */}
      <div className="flex md:hidden items-center gap-3 px-3 py-2">
        <button
          type="button"
          onClick={onExpand}
          className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
        >
          <Artwork src={track.artworkDataUrl} alt={track.title} size="xs" rounded="rounded-lg" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate text-[var(--aura-text)]">{track.title}</p>
            <p className="text-xs truncate text-[var(--aura-text-secondary)]">{track.artist}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] shrink-0 cursor-pointer"
        >
          {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label="Next track"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[var(--aura-text)] shrink-0 cursor-pointer"
        >
          <SkipForward className="w-5 h-5" />
        </button>
      </div>

      {/* Desktop Full Playback Bar */}
      <div className="hidden md:grid grid-cols-[minmax(200px,1fr)_minmax(340px,1.5fr)_minmax(180px,1fr)] items-center gap-6 px-6 py-3">
        {/* Track Info */}
        <div className="flex items-center gap-3.5 min-w-0">
          <button type="button" onClick={onExpand} className="shrink-0 cursor-pointer">
            <Artwork src={track.artworkDataUrl} alt={track.title} size="sm" rounded="rounded-lg" />
          </button>
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={onExpand}
              className="text-sm font-semibold truncate block max-w-full hover:underline text-left cursor-pointer"
            >
              {track.title}
            </button>
            <p className="text-xs text-[var(--aura-text-secondary)] truncate">{track.artist}</p>
          </div>
          <button
            type="button"
            onClick={onToggleFavourite}
            aria-label={track.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${
                track.isFavourite ? 'text-[var(--aura-accent)] fill-[var(--aura-accent)]' : 'text-[var(--aura-text-muted)]'
              }`}
            />
          </button>
        </div>

        {/* Center Transport Controls & Seekbar */}
        <div className="flex flex-col items-center gap-1.5 w-full max-w-xl mx-auto">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Toggle shuffle"
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                prefs.shuffle ? 'text-[var(--aura-accent)]' : 'text-[var(--aura-text-muted)] hover:text-[var(--aura-text)]'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="p-2 rounded-lg text-[var(--aura-text)] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <SkipBack className="w-4.5 h-4.5 fill-current" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-10 h-10 rounded-full bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] flex items-center justify-center hover:opacity-90 transition-transform active:scale-95 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="p-2 rounded-lg text-[var(--aura-text)] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <SkipForward className="w-4.5 h-4.5 fill-current" />
            </button>
            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={`Repeat mode: ${prefs.repeat}`}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                prefs.repeat !== 'off' ? 'text-[var(--aura-accent)]' : 'text-[var(--aura-text-muted)] hover:text-[var(--aura-text)]'
              }`}
            >
              {prefs.repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
          </div>

          <div className="w-full flex items-center gap-2.5">
            <span className="text-[11px] font-mono-num text-[var(--aura-text-muted)] w-9 text-right">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={Math.min(currentTime, duration || 1)}
              aria-label="Playback position"
              onChange={(e) => onSeek(parseFloat(e.target.value))}
              className="aura-slider flex-1"
              style={{
                background: `linear-gradient(to right, var(--aura-accent) ${progress}%, rgba(128,128,140,0.28) ${progress}%)`,
              }}
            />
            <span className="text-[11px] font-mono-num text-[var(--aura-text-muted)] w-9">
              {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* Right Volume & Expand */}
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={prefs.muted ? 'Unmute' : 'Mute'}
            className="p-2 rounded-lg text-[var(--aura-text-secondary)] hover:text-[var(--aura-text)] cursor-pointer"
          >
            {prefs.muted || prefs.volume === 0 ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={prefs.muted ? 0 : prefs.volume}
            aria-label="Volume"
            onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
            className="aura-slider w-24"
            style={{
              background: `linear-gradient(to right, var(--aura-accent) ${(prefs.muted ? 0 : prefs.volume) * 100}%, rgba(128,128,140,0.28) ${(prefs.muted ? 0 : prefs.volume) * 100}%)`,
            }}
          />
          <button
            type="button"
            onClick={onExpand}
            aria-label="Open full player"
            className="p-2 rounded-lg text-[var(--aura-text-secondary)] hover:text-[var(--aura-text)] hover:bg-black/5 dark:hover:bg-white/10 ml-1 cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
