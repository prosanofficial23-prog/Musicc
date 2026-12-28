import type {EqualizerPreset, EqualizerSettings, PlaybackPreferences, ThemeSettings} from './types';

export const APP_NAME = 'AURA MUSIC';
export const APP_VERSION = '2.0.0';
export const ANDROID_PACKAGE = 'com.auramusic.player';

export const ASSETS = {
  heroBanner: '/src/assets/images/aura_hero_banner_1798467518477.jpg',
  emptyVinyl: '/src/assets/images/aura_empty_vinyl_1798467518721.jpg',
  wallpaperObsidian: '/src/assets/images/aura_wallpaper_obsidian_1798467517140.jpg',
  wallpaperAurora: '/src/assets/images/aura_wallpaper_aurora_1798467519754.jpg',
  appIcon: '/src/assets/images/aura_app_icon_1798467519797.jpg',
} as const;

export const ACCENT_PRESETS = [
  {name: 'Emerald Pulse', value: '#10b981'},
  {name: 'Coral Ember', value: '#f97316'},
  {name: 'Cobalt Wave', value: '#3b82f6'},
  {name: 'Amber Gold', value: '#eab308'},
  {name: 'Rose Quartz', value: '#ec4899'},
  {name: 'Slate Silver', value: '#94a3b8'},
] as const;

export const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000] as const;
export const EQ_LABELS = ['60 Hz', '230 Hz', '910 Hz', '3.6 kHz', '14 kHz'] as const;

export const EQUALIZER_PRESETS: EqualizerPreset[] = [
  {id: 'normal', name: 'Normal', bands: [0, 0, 0, 0, 0], bassBoost: 0, virtualizer: 0},
  {id: 'pop', name: 'Pop', bands: [-1.5, 2, 4, 2.5, -1], bassBoost: 2, virtualizer: 15},
  {id: 'rock', name: 'Rock', bands: [4.5, 2.5, -1, 3, 4.5], bassBoost: 4, virtualizer: 20},
  {id: 'classical', name: 'Classical', bands: [3, 2, -1, 2.5, 4], bassBoost: 1, virtualizer: 35},
  {id: 'jazz', name: 'Jazz', bands: [3, 1.5, -1.5, 2, 3.5], bassBoost: 2, virtualizer: 30},
  {id: 'dance', name: 'Dance', bands: [5.5, 4, 0, 3, 3.5], bassBoost: 6, virtualizer: 25},
  {id: 'hiphop', name: 'Hip-Hop', bands: [5, 3.5, 0, 1.5, 3], bassBoost: 7, virtualizer: 20},
  {id: 'acoustic', name: 'Acoustic', bands: [2.5, 1.5, 1, 2.5, 3], bassBoost: 1.5, virtualizer: 25},
  {id: 'custom', name: 'Custom', bands: [0, 0, 0, 0, 0], bassBoost: 0, virtualizer: 0},
];

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  mode: 'dark',
  accentColor: '#10b981',
  dynamicArtworkColor: true,
  wallpaperSource: 'none',
  wallpaperBlur: 8,
  wallpaperOverlay: 0.62,
  surfaceOpacity: 0.84,
};

export const DEFAULT_EQ_SETTINGS: EqualizerSettings = {
  enabled: false,
  presetId: 'normal',
  bands: [0, 0, 0, 0, 0],
  bassBoost: 0,
  virtualizer: 0,
};

export const DEFAULT_PLAYBACK_PREFS: PlaybackPreferences = {
  playbackRate: 1,
  volume: 0.9,
  muted: false,
  shuffle: false,
  repeat: 'off',
  resumeOnLoad: true,
  gaplessHint: true,
  crossfadeSeconds: 0,
  defaultSort: 'dateAdded',
  visualizerMode: 'bars',
};

export const SUPPORTED_AUDIO_EXTENSIONS = [
  '.mp3',
  '.wav',
  '.flac',
  '.aac',
  '.m4a',
  '.ogg',
  '.opus',
  '.webm',
  '.weba',
];

export const ACCEPTED_AUDIO_MIME =
  'audio/*,.mp3,.wav,.flac,.aac,.m4a,.ogg,.opus,.weba';

export const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
