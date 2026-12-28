import React, {useMemo, useState} from 'react';
import {Clock, Search as SearchIcon, Trash2, X} from 'lucide-react';
import type {LibrarySection, Playlist, Track} from '../types';
import {Artwork} from './Artwork';
import {TrackRow} from './TrackRow';

interface SearchViewProps {
  tracks: Track[];
  playlists: Playlist[];
  searchHistory: string[];
  currentTrackId: string | null;
  isPlaying: boolean;
  onAddSearchHistory: (query: string) => void;
  onClearSearchHistory: () => void;
  onPlayTrack: (id: string, queue?: string[]) => void;
  onToggleFavourite: (id: string) => void;
  onPlayNext: (id: string) => void;
  onAddToQueue: (id: string) => void;
  onOpenPlaylistPicker: (track: Track) => void;
  onOpenLibrarySection: (section: LibrarySection, key?: string) => void;
}

export const SearchView: React.FC<SearchViewProps> = ({
  tracks,
  playlists,
  searchHistory,
  currentTrackId,
  isPlaying,
  onAddSearchHistory,
  onClearSearchHistory,
  onPlayTrack,
  onToggleFavourite,
  onPlayNext,
  onAddToQueue,
  onOpenPlaylistPicker,
  onOpenLibrarySection,
}) => {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!q) return null;
    const matchedTracks = tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        t.fileName.toLowerCase().includes(q),
    );
    const matchedAlbums = Array.from(
      new Set(
        tracks.filter((t) => t.album.toLowerCase().includes(q)).map((t) => t.album),
      ),
    );
    const matchedArtists = Array.from(
      new Set(
        tracks.filter((t) => t.artist.toLowerCase().includes(q)).map((t) => t.artist),
      ),
    );
    const matchedPlaylists = playlists.filter((p) => p.name.toLowerCase().includes(q));

    return {
      tracks: matchedTracks,
      albums: matchedAlbums,
      artists: matchedArtists,
      playlists: matchedPlaylists,
      total:
        matchedTracks.length +
        matchedAlbums.length +
        matchedArtists.length +
        matchedPlaylists.length,
    };
  }, [q, tracks, playlists]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) onAddSearchHistory(query.trim());
  };

  return (
    <div className="space-y-6 animate-aura-slide-up">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Search</h1>
        <p className="text-sm text-[var(--aura-text-secondary)] mt-0.5">
          Search across your scanned songs, albums, artists, and playlists.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="relative">
        <SearchIcon className="w-4.5 h-4.5 text-[var(--aura-text-muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search songs, artists, albums, or playlists"
          className="w-full pl-11 pr-11 py-3.5 rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] text-sm outline-none focus:border-[var(--aura-accent)] transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </form>

      {!results ? (
        <div className="space-y-6">
          {searchHistory.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--aura-text-secondary)]">Recent searches</h2>
                <button
                  type="button"
                  onClick={onClearSearchHistory}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--aura-text-muted)] hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear history</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {searchHistory.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--aura-surface)] border border-[var(--aura-border)] hover:border-[var(--aura-accent)]/40 text-xs font-medium cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5 text-[var(--aura-text-muted)]" />
                    <span>{term}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {tracks.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-[var(--aura-text-secondary)]">Quick suggestions</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Array.from(new Set(tracks.map((t) => t.artist))).slice(0, 6).map((artist) => (
                  <button
                    key={artist}
                    type="button"
                    onClick={() => {
                      setQuery(artist);
                      onAddSearchHistory(artist);
                    }}
                    className="px-4 py-3 rounded-xl bg-[var(--aura-surface)] border border-[var(--aura-border)] hover:border-[var(--aura-accent)]/40 text-left text-sm font-medium cursor-pointer"
                  >
                    {artist}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : results.total === 0 ? (
        <div className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-10 text-center">
          <p className="font-display text-lg font-semibold">No matching results</p>
          <p className="text-sm text-[var(--aura-text-secondary)] mt-1">
            Try a different title, artist, album, or playlist keyword.
          </p>
        </div>
      ) : (
        <div className="space-y-7">
          {results.tracks.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-display text-lg font-semibold">Songs ({results.tracks.length})</h2>
              <div className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-2">
                {results.tracks.map((track) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    isCurrent={track.id === currentTrackId}
                    isPlaying={isPlaying}
                    onPlay={() => {
                      onAddSearchHistory(query.trim());
                      onPlayTrack(track.id, results.tracks.map((t) => t.id));
                    }}
                    onToggleFavourite={() => onToggleFavourite(track.id)}
                    onPlayNext={() => onPlayNext(track.id)}
                    onAddToQueue={() => onAddToQueue(track.id)}
                    onAddToPlaylist={() => onOpenPlaylistPicker(track)}
                  />
                ))}
              </div>
            </section>
          )}

          {results.albums.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-display text-lg font-semibold">Albums</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {results.albums.map((albumName) => {
                  const sample = tracks.find((t) => t.album === albumName);
                  return (
                    <button
                      key={albumName}
                      type="button"
                      onClick={() => onOpenLibrarySection('album-detail', albumName)}
                      className="flex items-center gap-3 p-3 rounded-xl bg-[var(--aura-surface)] border border-[var(--aura-border)] hover:border-[var(--aura-accent)]/40 text-left cursor-pointer"
                    >
                      <Artwork src={sample?.artworkDataUrl} alt={albumName} size="xs" rounded="rounded-lg" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{albumName}</p>
                        <p className="text-xs text-[var(--aura-text-muted)] truncate">{sample?.artist}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {results.artists.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-display text-lg font-semibold">Artists</h2>
              <div className="flex flex-wrap gap-2">
                {results.artists.map((artistName) => (
                  <button
                    key={artistName}
                    type="button"
                    onClick={() => onOpenLibrarySection('artist-detail', artistName)}
                    className="px-4 py-2.5 rounded-xl bg-[var(--aura-surface)] border border-[var(--aura-border)] hover:border-[var(--aura-accent)]/40 text-sm font-medium cursor-pointer"
                  >
                    {artistName}
                  </button>
                ))}
              </div>
            </section>
          )}

          {results.playlists.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-display text-lg font-semibold">Playlists</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {results.playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onOpenLibrarySection('playlist-detail', pl.id)}
                    className="p-4 rounded-xl bg-[var(--aura-surface)] border border-[var(--aura-border)] hover:border-[var(--aura-accent)]/40 text-left cursor-pointer"
                  >
                    <p className="text-sm font-semibold truncate">{pl.name}</p>
                    <p className="text-xs text-[var(--aura-text-muted)] tabular-nums">
                      {pl.trackIds.length} tracks
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
