import React, {useState} from 'react';
import {Check, ListPlus, Plus, X} from 'lucide-react';
import type {Playlist, Track} from '../types';

interface PlaylistModalProps {
  track?: Track | null;
  playlists: Playlist[];
  onClose: () => void;
  onCreatePlaylist: (name: string, initialTrackId?: string) => void;
  onToggleTrackInPlaylist: (playlistId: string, trackId: string) => void;
}

export const PlaylistModal: React.FC<PlaylistModalProps> = ({
  track,
  playlists,
  onClose,
  onCreatePlaylist,
  onToggleTrackInPlaylist,
}) => {
  const [name, setName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed, track?.id);
    setName('');
    if (!track) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#121318] border border-black/10 dark:border-white/10 p-6 shadow-2xl animate-aura-slide-up">
        <div className="flex items-center justify-between mb-4">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-semibold">
              {track ? 'Add to playlist' : 'Create playlist'}
            </h3>
            {track && (
              <p className="text-xs text-[var(--aura-text-secondary)] truncate mt-0.5">
                {track.title} · {track.artist}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2 mb-4">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New playlist name"
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/10 dark:border-white/10 text-sm outline-none focus:border-[var(--aura-accent)]"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] text-sm font-medium hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
          >
            <Plus className="w-4 h-4" />
            <span>Create</span>
          </button>
        </form>

        {track && (
          <div className="max-h-64 overflow-y-auto aura-scroll space-y-1 border-t border-black/8 dark:border-white/8 pt-3">
            {playlists.length === 0 ? (
              <p className="text-xs text-[var(--aura-text-muted)] py-4 text-center">
                No playlists yet. Create your first one above.
              </p>
            ) : (
              playlists.map((pl) => {
                const included = pl.trackIds.includes(track.id);
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onToggleTrackInPlaylist(pl.id, track.id)}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/6 transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ListPlus className="w-4 h-4 text-[var(--aura-text-muted)] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{pl.name}</p>
                        <p className="text-xs text-[var(--aura-text-muted)] tabular-nums">
                          {pl.trackIds.length} {pl.trackIds.length === 1 ? 'track' : 'tracks'}
                        </p>
                      </div>
                    </div>
                    {included && (
                      <Check className="w-4 h-4 text-[var(--aura-accent)] shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};
