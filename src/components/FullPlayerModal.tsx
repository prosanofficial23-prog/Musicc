import React, {useState} from 'react';
import {
  Activity,
  ChevronDown,
  FileText,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Trash2,
  ArrowUp,
  ArrowDown,
  Disc3,
} from 'lucide-react';
import {PLAYBACK_SPEEDS} from '../constants';
import type {
  PlaybackPreferences,
  PlayerPanelTab,
  Track,
  VisualizerMode,
} from '../types';
import {formatTime} from '../lib/format';
import {Artwork} from './Artwork';
import {AudioVisualizer} from './AudioVisualizer';
import {LyricsView} from './LyricsView';

interface FullPlayerModalProps {
  track: Track;
  queueTracks: Track[];
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  prefs: PlaybackPreferences;
  accentColor: string;
  analyser: AnalyserNode | null;
  onClose: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (sec: number) => void;
  onSeekBy: (delta: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFavourite: (id: string) => void;
  onUpdatePrefs: (patch: Partial<PlaybackPreferences>) => void;
  onPlayTrack: (id: string) => void;
  onRemoveFromQueue: (id: string) => void;
  onMoveQueueItem: (from: number, to: number) => void;
  onClearQueue: () => void;
  onImportLyrics: (trackId: string, content: string) => void;
  onOpenEqualizer: () => void;
}

export const FullPlayerModal: React.FC<FullPlayerModalProps> = ({
  track,
  queueTracks,
  isPlaying,
  currentTime,
  duration,
  prefs,
  accentColor,
  analyser,
  onClose,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onSeekBy,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFavourite,
  onUpdatePrefs,
  onPlayTrack,
  onRemoveFromQueue,
  onMoveQueueItem,
  onClearQueue,
  onImportLyrics,
  onOpenEqualizer,
}) => {
  const [tab, setTab] = useState<PlayerPanelTab>('artwork');
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const cycleSpeed = () => {
    const idx = PLAYBACK_SPEEDS.indexOf(prefs.playbackRate);
    const next = PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
    onUpdatePrefs({playbackRate: next});
  };

  return (
    <div className="fixed inset-0 z-50 bg-neutral-50 dark:bg-[#050507] text-[var(--aura-text)] flex flex-col overflow-hidden animate-aura-slide-up">
      {/* Subtle atmospheric artwork backdrop */}
      {track.artworkDataUrl && (
        <div
          className="absolute inset-0 pointer-events-none opacity-20 dark:opacity-25 blur-3xl scale-110"
          style={{
            backgroundImage: `url(${track.artworkDataUrl})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
      )}

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between px-4 sm:px-8 pt-safe py-3 border-b border-black/5 dark:border-white/8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Minimize player"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
        >
          <ChevronDown className="w-6 h-6" />
        </button>

        <div className="text-center min-w-0 px-2">
          <p className="text-xs text-[var(--aura-text-secondary)]">Now Playing</p>
          <p className="text-sm font-medium truncate">{track.album}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenEqualizer();
          }}
          aria-label="Open equalizer"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
        >
          <SlidersHorizontal className="w-5 h-5" />
        </button>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="relative z-10 flex items-center justify-center gap-1 px-4 pt-3">
        {(
          [
            {id: 'artwork', label: 'Artwork', icon: Disc3},
            {id: 'visualizer', label: 'Visualizer', icon: Activity},
            {id: 'lyrics', label: 'Lyrics', icon: FileText},
            {id: 'queue', label: `Queue (${queueTracks.length})`, icon: ListMusic},
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer min-h-[38px] ${
                active
                  ? 'bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)]'
                  : 'text-[var(--aura-text-secondary)] hover:bg-black/5 dark:hover:bg-white/8'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Dynamic Stage */}
      <div className="relative z-10 flex-1 min-h-0 overflow-hidden px-5 sm:px-10 py-5 flex items-center justify-center">
        {tab === 'artwork' && (
          <div className="flex flex-col items-center justify-center gap-6 w-full max-w-md">
            <Artwork
              src={track.artworkDataUrl}
              alt={track.title}
              size="xl"
              rounded="rounded-3xl"
              className="shadow-2xl border border-black/10 dark:border-white/15"
            />
            <div className="w-full h-14">
              <AudioVisualizer
                analyser={analyser}
                isPlaying={isPlaying}
                mode="bars"
                accentColor={accentColor}
              />
            </div>
          </div>
        )}

        {tab === 'visualizer' && (
          <div className="w-full max-w-3xl h-full flex flex-col gap-4">
            <div className="flex items-center justify-center gap-2">
              {(['bars', 'waveform', 'circular'] as VisualizerMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdatePrefs({visualizerMode: m})}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                    prefs.visualizerMode === m
                      ? 'bg-black/10 dark:bg-white/15 text-[var(--aura-text)]'
                      : 'text-[var(--aura-text-muted)] hover:text-[var(--aura-text)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="flex-1 min-h-[220px] rounded-3xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/8 dark:border-white/8 p-4">
              <AudioVisualizer
                analyser={analyser}
                isPlaying={isPlaying}
                mode={prefs.visualizerMode}
                accentColor={accentColor}
              />
            </div>
            <p className="text-center text-xs text-[var(--aura-text-muted)]">
              Live Web Audio FFT spectrum driven by the active playback stream
            </p>
          </div>
        )}

        {tab === 'lyrics' && (
          <div className="w-full max-w-2xl h-full">
            <LyricsView
              track={track}
              currentTime={currentTime}
              onSeek={onSeek}
              onImportLyrics={onImportLyrics}
            />
          </div>
        )}

        {tab === 'queue' && (
          <div className="w-full max-w-2xl h-full flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">Up Next</h3>
              {queueTracks.length > 1 && (
                <button
                  type="button"
                  onClick={onClearQueue}
                  className="text-xs font-medium text-[var(--aura-text-secondary)] hover:text-red-500 cursor-pointer"
                >
                  Clear queue
                </button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto aura-scroll space-y-1.5 pr-1">
              {queueTracks.map((qt, idx) => {
                const isCur = qt.id === track.id;
                return (
                  <div
                    key={qt.id}
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl ${
                      isCur ? 'bg-[var(--aura-accent-soft)]' : 'hover:bg-black/5 dark:hover:bg-white/6'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayTrack(qt.id)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <Artwork src={qt.artworkDataUrl} alt={qt.title} size="xs" rounded="rounded-lg" />
                      <div className="min-w-0">
                        <p className={`text-sm font-medium truncate ${isCur ? 'text-[var(--aura-accent)]' : ''}`}>
                          {qt.title}
                        </p>
                        <p className="text-xs text-[var(--aura-text-secondary)] truncate">{qt.artist}</p>
                      </div>
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveQueueItem(idx, idx - 1)}
                        aria-label="Move up"
                        className="p-1.5 rounded-lg disabled:opacity-25 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === queueTracks.length - 1}
                        onClick={() => onMoveQueueItem(idx, idx + 1)}
                        aria-label="Move down"
                        className="p-1.5 rounded-lg disabled:opacity-25 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      {!isCur && (
                        <button
                          type="button"
                          onClick={() => onRemoveFromQueue(qt.id)}
                          aria-label="Remove from queue"
                          className="p-1.5 rounded-lg text-[var(--aura-text-muted)] hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Transport Controls */}
      <div className="relative z-10 w-full max-w-2xl mx-auto px-5 sm:px-8 pb-6 pb-safe space-y-4">
        {/* Track Title & Favourite */}
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-semibold truncate">{track.title}</h2>
            <p className="text-sm text-[var(--aura-text-secondary)] truncate">{track.artist}</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={cycleSpeed}
              className="px-2.5 py-1.5 rounded-lg text-xs font-mono-num font-medium bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 cursor-pointer"
            >
              {prefs.playbackRate}x
            </button>
            <button
              type="button"
              onClick={() => onToggleFavourite(track.id)}
              aria-label={track.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <Heart
                className={`w-5 h-5 ${
                  track.isFavourite ? 'text-[var(--aura-accent)] fill-[var(--aura-accent)]' : 'text-[var(--aura-text-secondary)]'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Seek Bar */}
        <div className="space-y-1.5">
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(currentTime, duration || 1)}
            aria-label="Seek position"
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            className="aura-slider w-full"
            style={{
              background: `linear-gradient(to right, var(--aura-accent) ${progress}%, rgba(128,128,140,0.28) ${progress}%)`,
            }}
          />
          <div className="flex items-center justify-between text-xs font-mono-num text-[var(--aura-text-muted)]">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Transport Buttons */}
        <div className="flex items-center justify-between sm:justify-center sm:gap-6">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Toggle shuffle"
            className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl cursor-pointer ${
              prefs.shuffle ? 'text-[var(--aura-accent)]' : 'text-[var(--aura-text-muted)] hover:text-[var(--aura-text)]'
            }`}
          >
            <Shuffle className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onSeekBy(-10)}
            aria-label="Seek back 10 seconds"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--aura-text-secondary)] hover:text-[var(--aura-text)] cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous track"
            className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-xl text-[var(--aura-text)] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <SkipBack className="w-6 h-6 fill-current" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-16 h-16 rounded-full bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] flex items-center justify-center shadow-lg hover:opacity-92 transition-transform active:scale-95 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 fill-current ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next track"
            className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-xl text-[var(--aura-text)] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <SkipForward className="w-6 h-6 fill-current" />
          </button>
          <button
            type="button"
            onClick={() => onSeekBy(10)}
            aria-label="Seek forward 10 seconds"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--aura-text-secondary)] hover:text-[var(--aura-text)] cursor-pointer"
          >
            <RotateCw className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label={`Repeat mode: ${prefs.repeat}`}
            className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl cursor-pointer ${
              prefs.repeat !== 'off' ? 'text-[var(--aura-accent)]' : 'text-[var(--aura-text-muted)] hover:text-[var(--aura-text)]'
            }`}
          >
            {prefs.repeat === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
