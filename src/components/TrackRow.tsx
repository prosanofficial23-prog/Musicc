import React, {useEffect, useRef, useState} from 'react';
import {
  Heart,
  ListEnd,
  ListPlus,
  MoreVertical,
  Pause,
  Play,
  SkipForward,
  Trash2,
} from 'lucide-react';
import type {Track} from '../types';
import {formatTime} from '../lib/format';
import {Artwork} from './Artwork';

interface TrackRowProps {
  track: Track;
  index?: number;
  isCurrent: boolean;
  isPlaying: boolean;
  onPlay: () => void;
  onToggleFavourite: () => void;
  onPlayNext: () => void;
  onAddToQueue: () => void;
  onAddToPlaylist: () => void;
  onDelete?: () => void;
  customAction?: React.ReactNode;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  isCurrent,
  isPlaying,
  onPlay,
  onToggleFavourite,
  onPlayNext,
  onAddToQueue,
  onAddToPlaylist,
  onDelete,
  customAction,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  return (
    <div
      className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors min-h-[64px] ${
        isCurrent
          ? 'bg-[var(--aura-accent-soft)]'
          : 'hover:bg-black/[0.035] dark:hover:bg-white/[0.05]'
      }`}
    >
      {index !== undefined && (
        <span
          className={`hidden sm:inline-block w-6 text-center text-xs tabular-nums shrink-0 ${
            isCurrent ? 'text-[var(--aura-accent)] font-semibold' : 'text-[var(--aura-text-muted)]'
          }`}
        >
          {index + 1}
        </span>
      )}

      <button
        type="button"
        onClick={onPlay}
        className="relative flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
      >
        <div className="relative shrink-0">
          <Artwork src={track.artworkDataUrl} alt={track.title} size="sm" rounded="rounded-lg" />
          <span
            className={`absolute inset-0 rounded-lg bg-black/50 flex items-center justify-center transition-opacity ${
              isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            {isCurrent && isPlaying ? (
              <Pause className="w-4 h-4 text-white fill-white" />
            ) : (
              <Play className="w-4 h-4 text-white fill-white ml-0.5" />
            )}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p
            className={`text-sm font-medium truncate ${
              isCurrent ? 'text-[var(--aura-accent)]' : 'text-[var(--aura-text)]'
            }`}
          >
            {track.title}
          </p>
          <p className="text-xs text-[var(--aura-text-secondary)] truncate mt-0.5">
            {track.artist}
            <span aria-hidden="true" className="mx-1.5 opacity-60">
              ·
            </span>
            {track.album}
          </p>
        </div>
      </button>

      <div className="flex items-center gap-1 shrink-0">
        {customAction}

        <span className="hidden md:inline-block text-xs font-mono-num text-[var(--aura-text-muted)] mr-2 tabular-nums">
          {formatTime(track.duration)}
        </span>

        <button
          type="button"
          onClick={onToggleFavourite}
          aria-label={track.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 ${
              track.isFavourite
                ? 'text-[var(--aura-accent)] fill-[var(--aura-accent)]'
                : 'text-[var(--aura-text-muted)]'
            }`}
          />
        </button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Track options"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[var(--aura-text-secondary)] transition-colors cursor-pointer"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-1 z-30 w-48 rounded-xl bg-white dark:bg-[#16181f] border border-black/10 dark:border-white/10 shadow-xl py-1.5 text-sm">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onPlayNext();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-black/5 dark:hover:bg-white/8 text-left cursor-pointer"
              >
                <SkipForward className="w-4 h-4 text-[var(--aura-text-muted)]" />
                <span>Play next</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onAddToQueue();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-black/5 dark:hover:bg-white/8 text-left cursor-pointer"
              >
                <ListEnd className="w-4 h-4 text-[var(--aura-text-muted)]" />
                <span>Add to queue</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onAddToPlaylist();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-black/5 dark:hover:bg-white/8 text-left cursor-pointer"
              >
                <ListPlus className="w-4 h-4 text-[var(--aura-text-muted)]" />
                <span>Add to playlist</span>
              </button>
              {onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete();
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-red-500/10 text-red-600 dark:text-red-400 text-left cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete track</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
