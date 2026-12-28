export type NavTab = 'music' | 'search' | 'settings';

export type LibrarySection =
  | 'songs'
  | 'albums'
  | 'artists'
  | 'folders'
  | 'playlists'
  | 'favourites'
  | 'recent'
  | 'most-played'
  | 'equalizer'
  | 'album-detail'
  | 'artist-detail'
  | 'playlist-detail';

export type ThemeMode = 'dark' | 'light' | 'system' | 'gallery';

export type RepeatMode = 'off' | 'all' | 'one';

export type SortOption = 'title' | 'artist' | 'album' | 'duration' | 'dateAdded';

export type VisualizerMode = 'bars' | 'waveform' | 'circular';

export type PlayerPanelTab = 'artwork' | 'visualizer' | 'lyrics' | 'queue';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number; // seconds
  fileName: string;
  fileSize: number; // bytes
  mimeType: string;
  folder: string;
  source: 'local' | 'download' | 'generated';
  sourceUrl?: string;
  artworkDataUrl?: string;
  embeddedLyrics?: string;
  customLyrics?: string;
  dateAdded: number;
  playCount: number;
  lastPlayed?: number;
  isFavourite: boolean;
  sampleRate?: number;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

export type DownloadStatus = 'downloading' | 'paused' | 'completed' | 'failed' | 'cancelled';

export interface DownloadItem {
  id: string;
  url: string;
  fileName: string;
  title: string;
  artist: string;
  status: DownloadStatus;
  progress: number; // 0..100
  downloadedBytes: number;
  totalBytes: number;
  speedBytesPerSec: number;
  error?: string;
  trackId?: string;
  createdAt: number;
  completedAt?: number;
  mimeType?: string;
}

export interface EqualizerPreset {
  id: string;
  name: string;
  bands: [number, number, number, number, number]; // dB (-12 to +12)
  bassBoost: number; // 0..12 dB
  virtualizer: number; // 0..100%
}

export interface EqualizerSettings {
  enabled: boolean;
  presetId: string;
  bands: [number, number, number, number, number]; // 60, 230, 910, 3600, 14000 Hz
  bassBoost: number; // 0..12 dB
  virtualizer: number; // 0..100%
}

export interface ThemeSettings {
  mode: ThemeMode;
  accentColor: string;
  dynamicArtworkColor: boolean;
  wallpaperSource: 'none' | 'preset-obsidian' | 'preset-aurora' | 'custom';
  wallpaperBlur: number; // 0..24 px
  wallpaperOverlay: number; // 0..0.92
  surfaceOpacity: number; // 0.45..0.98
}

export interface PlaybackPreferences {
  playbackRate: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  resumeOnLoad: boolean;
  gaplessHint: boolean;
  crossfadeSeconds: number;
  defaultSort: SortOption;
  visualizerMode: VisualizerMode;
}

export interface LrcLine {
  time: number; // seconds
  text: string;
}

export interface LastPlaybackState {
  trackId: string | null;
  position: number;
  queueIds: string[];
  updatedAt: number;
}

export interface ToastMessage {
  id: string;
  message: string;
  tone?: 'info' | 'success' | 'error';
}
