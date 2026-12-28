import React, {useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  FolderOpen,
  HardDrive,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Shuffle,
  Trash2,
  TrendingUp,
  Upload,
  Waves,
} from 'lucide-react';
import {ASSETS} from '../constants';
import type {
  EqualizerSettings,
  LibrarySection,
  Playlist,
  SortOption,
  Track,
} from '../types';
import {formatBytes, formatRelativeDate} from '../lib/format';
import {Artwork} from './Artwork';
import {EqualizerView} from './EqualizerView';
import {TrackRow} from './TrackRow';

interface LibraryViewProps {
  section: LibrarySection;
  detailKey?: string;
  tracks: Track[];
  playlists: Playlist[];
  sortBy: SortOption;
  eqSettings: EqualizerSettings;
  audioEngineReady: boolean;
  currentTrackId: string | null;
  isPlaying: boolean;
  isScanning: boolean;
  scanFoundCount: number;
  linkedFolderName: string | null;
  needsFolderPermission: boolean;
  isGeneratingSamples: boolean;
  onChangeSection: (section: LibrarySection, key?: string) => void;
  onChangeSort: (sort: SortOption) => void;
  onChangeEq: (next: EqualizerSettings) => void;
  onPlayTrack: (id: string, queue?: string[]) => void;
  onShuffleList: (ids: string[]) => void;
  onToggleFavourite: (id: string) => void;
  onPlayNext: (id: string) => void;
  onAddToQueue: (id: string) => void;
  onDeleteTrack: (id: string) => void;
  onOpenPlaylistPicker: (track?: Track) => void;
  onRenamePlaylist: (id: string, name: string) => void;
  onDeletePlaylist: (id: string) => void;
  onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  onMoveTrackInPlaylist: (playlistId: string, from: number, to: number) => void;
  onScanStorage: () => void;
  onResumeFolderScan: () => void;
  onImportFiles: () => void;
  onLoadReferenceTracks: () => void;
}

const SORT_LABELS: Record<SortOption, string> = {
  title: 'Name',
  artist: 'Artist',
  album: 'Album',
  duration: 'Duration',
  dateAdded: 'Date Added',
};

export const LibraryView: React.FC<LibraryViewProps> = ({
  section,
  detailKey,
  tracks,
  playlists,
  sortBy,
  eqSettings,
  audioEngineReady,
  currentTrackId,
  isPlaying,
  isScanning,
  scanFoundCount,
  linkedFolderName,
  needsFolderPermission,
  isGeneratingSamples,
  onChangeSection,
  onChangeSort,
  onChangeEq,
  onPlayTrack,
  onShuffleList,
  onToggleFavourite,
  onPlayNext,
  onAddToQueue,
  onDeleteTrack,
  onOpenPlaylistPicker,
  onRenamePlaylist,
  onDeletePlaylist,
  onRemoveTrackFromPlaylist,
  onMoveTrackInPlaylist,
  onScanStorage,
  onResumeFolderScan,
  onImportFiles,
  onLoadReferenceTracks,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');

  const sortedTracks = useMemo(() => {
    const copy = [...tracks];
    copy.sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'artist') return a.artist.localeCompare(b.artist);
      if (sortBy === 'album') return a.album.localeCompare(b.album);
      if (sortBy === 'duration') return b.duration - a.duration;
      return b.dateAdded - a.dateAdded;
    });
    return copy;
  }, [tracks, sortBy]);

  const albums = useMemo(() => {
    const map = new Map<string, {name: string; artist: string; artwork?: string; tracks: Track[]}>();
    for (const t of tracks) {
      const ex = map.get(t.album);
      if (ex) ex.tracks.push(t);
      else map.set(t.album, {name: t.album, artist: t.artist, artwork: t.artworkDataUrl, tracks: [t]});
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks]);

  const artists = useMemo(() => {
    const map = new Map<string, {name: string; artwork?: string; tracks: Track[]}>();
    for (const t of tracks) {
      const ex = map.get(t.artist);
      if (ex) ex.tracks.push(t);
      else map.set(t.artist, {name: t.artist, artwork: t.artworkDataUrl, tracks: [t]});
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks]);

  const folders = useMemo(() => {
    const map = new Map<string, Track[]>();
    for (const t of tracks) {
      const key = t.folder || 'Device Storage';
      map.set(key, [...(map.get(key) || []), t]);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [tracks]);

  if (section === 'equalizer') {
    return (
      <EqualizerView
        settings={eqSettings}
        onChange={onChangeEq}
        audioEngineReady={audioEngineReady}
        onBack={() => onChangeSection('songs')}
      />
    );
  }

  const renderTrackList = (list: Track[], emptyText: string) =>
    list.length === 0 ? (
      <div className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-10 text-center">
        <p className="text-sm text-[var(--aura-text-secondary)]">{emptyText}</p>
      </div>
    ) : (
      <div className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-2">
        {list.map((track, idx) => (
          <TrackRow
            key={track.id}
            track={track}
            index={idx}
            isCurrent={track.id === currentTrackId}
            isPlaying={isPlaying}
            onPlay={() => onPlayTrack(track.id, list.map((t) => t.id))}
            onToggleFavourite={() => onToggleFavourite(track.id)}
            onPlayNext={() => onPlayNext(track.id)}
            onAddToQueue={() => onAddToQueue(track.id)}
            onAddToPlaylist={() => onOpenPlaylistPicker(track)}
            onDelete={() => onDeleteTrack(track.id)}
          />
        ))}
      </div>
    );

  // Playlist Detail
  if (section === 'playlist-detail' && detailKey) {
    const pl = playlists.find((p) => p.id === detailKey);
    if (!pl) {
      return (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => onChangeSection('playlists')}
            className="text-xs font-medium text-[var(--aura-text-secondary)] hover:text-[var(--aura-text)] cursor-pointer"
          >
            ← Back to Playlists
          </button>
          <p className="text-sm text-[var(--aura-text-muted)]">Playlist not found.</p>
        </div>
      );
    }

    const plTracks = pl.trackIds
      .map((id) => tracks.find((t) => t.id === id))
      .filter((t): t is Track => Boolean(t));

    return (
      <div className="space-y-6 animate-aura-slide-up">
        <button
          type="button"
          onClick={() => onChangeSection('playlists')}
          className="text-xs font-medium text-[var(--aura-text-secondary)] hover:text-[var(--aura-text)] cursor-pointer"
        >
          ← Back to Playlists
        </button>

        <div className="flex flex-col sm:flex-row sm:items-end gap-5">
          <Artwork src={plTracks[0]?.artworkDataUrl} alt={pl.name} size="lg" rounded="rounded-2xl" />
          <div className="space-y-2 flex-1 min-w-0">
            <p className="text-xs text-[var(--aura-text-muted)]">Playlist</p>
            {editingName ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (renameDraft.trim()) onRenamePlaylist(pl.id, renameDraft.trim());
                  setEditingName(false);
                }}
                className="flex items-center gap-2"
              >
                <input
                  autoFocus
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-[var(--aura-surface)] border border-[var(--aura-accent)] text-lg font-display font-semibold outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] text-xs font-semibold cursor-pointer"
                >
                  Save
                </button>
              </form>
            ) : (
              <h1 className="font-display text-2xl sm:text-3xl font-semibold truncate">{pl.name}</h1>
            )}
            <p className="text-xs text-[var(--aura-text-secondary)] tabular-nums">
              {plTracks.length} {plTracks.length === 1 ? 'track' : 'tracks'}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {plTracks.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => onPlayTrack(plTracks[0].id, plTracks.map((t) => t.id))}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] text-sm font-semibold cursor-pointer min-h-[42px]"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Play</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onShuffleList(plTracks.map((t) => t.id))}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black/6 dark:bg-white/10 text-sm font-medium cursor-pointer min-h-[42px]"
                  >
                    <Shuffle className="w-4 h-4" />
                    <span>Shuffle</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setRenameDraft(pl.name);
                  setEditingName(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--aura-border)] text-xs font-medium cursor-pointer min-h-[42px]"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Rename</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeletePlaylist(pl.id);
                  onChangeSection('playlists');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-500/25 text-red-600 dark:text-red-400 text-xs font-medium hover:bg-red-500/10 cursor-pointer min-h-[42px]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>

        {plTracks.length === 0 ? (
          <div className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-10 text-center">
            <p className="text-sm text-[var(--aura-text-secondary)]">
              This playlist is empty. Use the track menu (⋮) on any song to add it here.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-2">
            {plTracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                isCurrent={track.id === currentTrackId}
                isPlaying={isPlaying}
                onPlay={() => onPlayTrack(track.id, plTracks.map((t) => t.id))}
                onToggleFavourite={() => onToggleFavourite(track.id)}
                onPlayNext={() => onPlayNext(track.id)}
                onAddToQueue={() => onAddToQueue(track.id)}
                onAddToPlaylist={() => onOpenPlaylistPicker(track)}
                onDelete={() => onRemoveTrackFromPlaylist(pl.id, track.id)}
                customAction={
                  <div className="flex items-center gap-0.5 mr-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveTrackInPlaylist(pl.id, idx, idx - 1)}
                      aria-label="Move track up"
                      className="p-1.5 rounded-lg disabled:opacity-25 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === plTracks.length - 1}
                      onClick={() => onMoveTrackInPlaylist(pl.id, idx, idx + 1)}
                      aria-label="Move track down"
                      className="p-1.5 rounded-lg disabled:opacity-25 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                }
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // Album Detail
  if (section === 'album-detail' && detailKey) {
    const albumTracks = tracks.filter((t) => t.album === detailKey);
    return (
      <div className="space-y-6 animate-aura-slide-up">
        <button
          type="button"
          onClick={() => onChangeSection('albums')}
          className="text-xs font-medium text-[var(--aura-text-secondary)] hover:text-[var(--aura-text)] cursor-pointer"
        >
          ← Back to Albums
        </button>
        <div className="flex flex-col sm:flex-row sm:items-end gap-5">
          <Artwork src={albumTracks[0]?.artworkDataUrl} alt={detailKey} size="lg" rounded="rounded-2xl" />
          <div className="space-y-2">
            <p className="text-xs text-[var(--aura-text-muted)]">Album</p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold">{detailKey}</h1>
            <p className="text-sm text-[var(--aura-text-secondary)] tabular-nums">
              {albumTracks[0]?.artist} · {albumTracks.length} {albumTracks.length === 1 ? 'track' : 'tracks'}
            </p>
            {albumTracks.length > 0 && (
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onPlayTrack(albumTracks[0].id, albumTracks.map((t) => t.id))}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] text-sm font-semibold cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Play Album</span>
                </button>
              </div>
            )}
          </div>
        </div>
        {renderTrackList(albumTracks, 'No tracks in this album.')}
      </div>
    );
  }

  // Artist Detail
  if (section === 'artist-detail' && detailKey) {
    const artistTracks = tracks.filter((t) => t.artist === detailKey);
    return (
      <div className="space-y-6 animate-aura-slide-up">
        <button
          type="button"
          onClick={() => onChangeSection('artists')}
          className="text-xs font-medium text-[var(--aura-text-secondary)] hover:text-[var(--aura-text)] cursor-pointer"
        >
          ← Back to Artists
        </button>
        <div className="flex flex-col sm:flex-row sm:items-end gap-5">
          <Artwork src={artistTracks[0]?.artworkDataUrl} alt={detailKey} size="lg" rounded="rounded-full" />
          <div className="space-y-2">
            <p className="text-xs text-[var(--aura-text-muted)]">Artist</p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold">{detailKey}</h1>
            <p className="text-sm text-[var(--aura-text-secondary)] tabular-nums">
              {artistTracks.length} {artistTracks.length === 1 ? 'track' : 'tracks'}
            </p>
            {artistTracks.length > 0 && (
              <button
                type="button"
                onClick={() => onPlayTrack(artistTracks[0].id, artistTracks.map((t) => t.id))}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] text-sm font-semibold cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play Artist</span>
              </button>
            )}
          </div>
        </div>
        {renderTrackList(artistTracks, 'No tracks found for this artist.')}
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-aura-slide-up">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Music</h1>
          <p className="text-sm text-[var(--aura-text-secondary)] mt-0.5 tabular-nums">
            {tracks.length > 0
              ? `${tracks.length} ${tracks.length === 1 ? 'song' : 'songs'} · ${albums.length} ${albums.length === 1 ? 'album' : 'albums'} · ${formatBytes(tracks.reduce((sum, t) => sum + t.fileSize, 0))}`
              : linkedFolderName
                ? `Linked folder: ${linkedFolderName}`
                : 'Scan your storage to show all audio files'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tracks.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => onPlayTrack(sortedTracks[0].id, sortedTracks.map((t) => t.id))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] text-xs font-semibold hover:opacity-90 cursor-pointer min-h-[40px]"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play All</span>
              </button>
              <button
                type="button"
                onClick={() => onShuffleList(sortedTracks.map((t) => t.id))}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--aura-border)] text-xs font-medium hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer min-h-[40px]"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Shuffle</span>
              </button>
            </>
          )}
          <button
            type="button"
            disabled={isScanning}
            onClick={needsFolderPermission ? onResumeFolderScan : onScanStorage}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--aura-border)] text-xs font-medium hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer min-h-[40px] disabled:opacity-60"
          >
            {isScanning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--aura-accent)]" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>{isScanning ? `Scanning (${scanFoundCount})` : 'Scan Storage'}</span>
          </button>
          <button
            type="button"
            onClick={onImportFiles}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--aura-border)] text-xs font-medium hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer min-h-[40px]"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Add Files</span>
          </button>
        </div>
      </div>

      {/* Saved Folder Auto-Scan Prompt (when browser requires 1-tap permission after reload) */}
      {needsFolderPermission && linkedFolderName && !isScanning && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-[var(--aura-accent-soft)] border border-[var(--aura-accent)]/25">
          <div className="flex items-center gap-3 min-w-0">
            <HardDrive className="w-4.5 h-4.5 text-[var(--aura-accent)] shrink-0" />
            <p className="text-xs sm:text-sm truncate">
              Saved folder <span className="font-semibold">{linkedFolderName}</span> is ready for automatic rescanning.
            </p>
          </div>
          <button
            type="button"
            onClick={onResumeFolderScan}
            className="px-3.5 py-2 rounded-xl bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Rescan Now
          </button>
        </div>
      )}

      {/* Active Scan Banner */}
      {isScanning && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] text-xs sm:text-sm">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--aura-accent)] shrink-0" />
          <span>
            Scanning storage for audio files... {scanFoundCount > 0 ? `${scanFoundCount} new tracks added` : ''}
          </span>
        </div>
      )}

      {/* Simple Direct Empty State */}
      {tracks.length === 0 && !isScanning && section === 'songs' ? (
        <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-center rounded-3xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-6 sm:p-8 mt-4">
          <div className="overflow-hidden rounded-2xl aspect-square w-full max-w-[200px] mx-auto md:mx-0">
            <img
              src={ASSETS.emptyVinyl}
              alt="Minimalist obsidian vinyl record"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="space-y-3">
            <h2 className="font-display text-xl sm:text-2xl font-semibold">No audio files found yet</h2>
            <p className="text-sm text-[var(--aura-text-secondary)] max-w-lg leading-relaxed">
              Select your Music or storage folder once—AURA MUSIC will remember it and automatically scan for MP3, WAV, FLAC, AAC, M4A, and OGG files every time you open the app.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={onScanStorage}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] text-sm font-semibold hover:opacity-90 cursor-pointer min-h-[44px]"
              >
                <FolderOpen className="w-4 h-4" />
                <span>Scan Music Folder</span>
              </button>
              <button
                type="button"
                onClick={onImportFiles}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--aura-border)] text-sm font-medium hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer min-h-[44px]"
              >
                <Upload className="w-4 h-4" />
                <span>Pick Audio Files</span>
              </button>
              <button
                type="button"
                disabled={isGeneratingSamples}
                onClick={onLoadReferenceTracks}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-[var(--aura-text-secondary)] hover:text-[var(--aura-text)] cursor-pointer min-h-[44px] disabled:opacity-60"
              >
                <Waves className="w-4 h-4 text-[var(--aura-accent)]" />
                <span>{isGeneratingSamples ? 'Generating...' : 'Test Audio (.WAV)'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(
              [
                {id: 'songs', label: `Songs (${tracks.length})`},
                {id: 'albums', label: 'Albums'},
                {id: 'artists', label: 'Artists'},
                {id: 'folders', label: 'Folders'},
                {id: 'playlists', label: 'Playlists'},
                {id: 'favourites', label: 'Favourites'},
                {id: 'recent', label: 'Recent'},
                {id: 'most-played', label: 'Most Played'},
              ] as {id: LibrarySection; label: string}[]
            ).map((tab) => {
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeSection(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[38px] tabular-nums ${
                    active
                      ? 'bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)]'
                      : 'bg-black/[0.04] dark:bg-white/[0.06] text-[var(--aura-text-secondary)] hover:text-[var(--aura-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* All Songs with Sort */}
          {section === 'songs' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[var(--aura-text-muted)]">Sort by</span>
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {(Object.keys(SORT_LABELS) as SortOption[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onChangeSort(opt)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                        sortBy === opt
                          ? 'bg-black/10 dark:bg-white/15 text-[var(--aura-text)]'
                          : 'text-[var(--aura-text-muted)] hover:text-[var(--aura-text)]'
                      }`}
                    >
                      {SORT_LABELS[opt]}
                    </button>
                  ))}
                </div>
              </div>
              {renderTrackList(sortedTracks, 'No audio files scanned yet.')}
            </div>
          )}

          {section === 'albums' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {albums.length === 0 ? (
                <p className="col-span-full text-sm text-[var(--aura-text-muted)]">No albums found.</p>
              ) : (
                albums.map((alb) => (
                  <button
                    key={alb.name}
                    type="button"
                    onClick={() => onChangeSection('album-detail', alb.name)}
                    className="p-3 rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] hover:border-[var(--aura-accent)]/40 text-left cursor-pointer"
                  >
                    <Artwork src={alb.artwork} alt={alb.name} size="fill" rounded="rounded-xl" />
                    <p className="text-sm font-semibold truncate mt-2.5">{alb.name}</p>
                    <p className="text-xs text-[var(--aura-text-secondary)] truncate tabular-nums">
                      {alb.artist} · {alb.tracks.length} {alb.tracks.length === 1 ? 'track' : 'tracks'}
                    </p>
                  </button>
                ))
              )}
            </div>
          )}

          {section === 'artists' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {artists.length === 0 ? (
                <p className="col-span-full text-sm text-[var(--aura-text-muted)]">No artists found.</p>
              ) : (
                artists.map((art) => (
                  <button
                    key={art.name}
                    type="button"
                    onClick={() => onChangeSection('artist-detail', art.name)}
                    className="flex items-center gap-3.5 p-4 rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] hover:border-[var(--aura-accent)]/40 text-left cursor-pointer"
                  >
                    <Artwork src={art.artwork} alt={art.name} size="sm" rounded="rounded-full" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{art.name}</p>
                      <p className="text-xs text-[var(--aura-text-muted)] tabular-nums">
                        {art.tracks.length} {art.tracks.length === 1 ? 'track' : 'tracks'}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}

          {section === 'folders' && (
            <div className="space-y-4">
              {folders.length === 0 ? (
                <div className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-10 text-center text-sm text-[var(--aura-text-muted)]">
                  Scan a music folder to browse tracks by directory.
                </div>
              ) : (
                folders.map(([folderName, list]) => (
                  <div key={folderName} className="space-y-2">
                    <div className="flex items-center gap-2 text-sm font-semibold px-1">
                      <FolderOpen className="w-4 h-4 text-[var(--aura-accent)]" />
                      <span>{folderName}</span>
                      <span className="text-xs font-normal text-[var(--aura-text-muted)] tabular-nums">
                        · {list.length} {list.length === 1 ? 'track' : 'tracks'}
                      </span>
                    </div>
                    {renderTrackList(list, '')}
                  </div>
                ))
              )}
            </div>
          )}

          {section === 'playlists' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => onOpenPlaylistPicker(undefined)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] text-xs font-semibold cursor-pointer min-h-[40px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Playlist</span>
                </button>
              </div>
              {playlists.length === 0 ? (
                <div className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-10 text-center">
                  <p className="text-sm font-medium">No playlists yet</p>
                  <p className="text-xs text-[var(--aura-text-secondary)] mt-1">
                    Create a playlist to organize favourites and custom listening queues.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {playlists.map((pl) => {
                    const coverTrack = tracks.find((t) => pl.trackIds.includes(t.id));
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => onChangeSection('playlist-detail', pl.id)}
                        className="flex items-center gap-4 p-4 rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] hover:border-[var(--aura-accent)]/40 text-left cursor-pointer"
                      >
                        <Artwork src={coverTrack?.artworkDataUrl} alt={pl.name} size="md" rounded="rounded-xl" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold truncate">{pl.name}</p>
                          <p className="text-xs text-[var(--aura-text-muted)] tabular-nums mt-0.5">
                            {pl.trackIds.length} {pl.trackIds.length === 1 ? 'track' : 'tracks'} · Updated{' '}
                            {formatRelativeDate(pl.updatedAt)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {section === 'favourites' &&
            renderTrackList(
              tracks.filter((t) => t.isFavourite),
              'No favourite songs yet. Tap the heart icon on any track.',
            )}

          {section === 'recent' &&
            renderTrackList(
              [...tracks]
                .filter((t) => Boolean(t.lastPlayed))
                .sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0)),
              'Play a track to build your listening history.',
            )}

          {section === 'most-played' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-[var(--aura-text-muted)] px-1">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Ranked by total play count</span>
              </div>
              {renderTrackList(
                [...tracks]
                  .filter((t) => t.playCount > 0)
                  .sort((a, b) => b.playCount - a.playCount),
                'Play counts will appear here after you listen to tracks.',
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
