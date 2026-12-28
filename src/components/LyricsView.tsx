import React, {useEffect, useMemo, useRef} from 'react';
import {FileText, Upload} from 'lucide-react';
import type {Track} from '../types';
import {findActiveLyricIndex, parseLyrics} from '../lib/lrcParser';
import {formatTime} from '../lib/format';

interface LyricsViewProps {
  track: Track;
  currentTime: number;
  onSeek: (seconds: number) => void;
  onImportLyrics: (trackId: string, content: string) => void;
}

export const LyricsView: React.FC<LyricsViewProps> = ({
  track,
  currentTime,
  onSeek,
  onImportLyrics,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  const rawLyrics = track.customLyrics || track.embeddedLyrics || '';
  const parsed = useMemo(() => parseLyrics(rawLyrics), [rawLyrics]);
  const activeIndex = parsed.synced ? findActiveLyricIndex(parsed.lines, currentTime) : -1;

  useEffect(() => {
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({behavior: 'smooth', block: 'center'});
    }
  }, [activeIndex]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (text.trim()) {
        onImportLyrics(track.id, text);
      }
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="flex flex-col h-full min-h-[260px]">
      <input
        ref={fileInputRef}
        type="file"
        accept=".lrc,.txt,text/plain"
        onChange={handleFile}
        className="hidden"
      />

      <div className="flex items-center justify-between mb-3 px-1">
        <span className="text-xs text-[var(--aura-text-secondary)]">
          {parsed.lines.length > 0
            ? parsed.synced
              ? 'Synchronized LRC · Tap any line to seek'
              : 'Plain text lyrics'
            : 'No embedded lyrics found'}
        </span>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--aura-accent)] hover:underline cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{parsed.lines.length > 0 ? 'Replace .LRC' : 'Import .LRC / .TXT'}</span>
        </button>
      </div>

      {parsed.lines.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-6 rounded-2xl border border-dashed border-black/15 dark:border-white/15">
          <FileText className="w-8 h-8 text-[var(--aura-text-muted)] mb-3" strokeWidth={1.5} />
          <p className="text-sm font-medium mb-1">Lyrics unavailable for this track</p>
          <p className="text-xs text-[var(--aura-text-secondary)] max-w-xs mb-4">
            AURA MUSIC never generates fake lyrics. Import a local .lrc or .txt file to sync lyrics with playback.
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] text-xs font-medium cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Lyrics File</span>
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto aura-scroll space-y-2 pr-2 py-4">
          {parsed.lines.map((line, idx) => {
            const isActive = parsed.synced && idx === activeIndex;
            const isPast = parsed.synced && activeIndex > idx;
            return (
              <button
                key={`${idx}_${line.time}`}
                ref={isActive ? activeLineRef : undefined}
                type="button"
                disabled={!parsed.synced}
                onClick={() => parsed.synced && onSeek(line.time)}
                className={`w-full text-left px-3 py-2 rounded-xl transition-all flex items-baseline gap-3 ${
                  parsed.synced ? 'cursor-pointer hover:bg-black/5 dark:hover:bg-white/6' : 'cursor-default'
                } ${
                  isActive
                    ? 'text-[var(--aura-accent)] font-semibold text-lg sm:text-xl'
                    : isPast
                      ? 'text-[var(--aura-text-muted)] text-base'
                      : 'text-[var(--aura-text-secondary)] text-base'
                }`}
              >
                {parsed.synced && (
                  <span className="text-[11px] font-mono-num opacity-60 shrink-0 w-10">
                    {formatTime(line.time)}
                  </span>
                )}
                <span className="leading-snug">{line.text}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
