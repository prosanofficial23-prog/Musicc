import React, {useEffect, useRef, useState} from 'react';
import {
  Check,
  Download,
  FolderOpen,
  Image as ImageIcon,
  Monitor,
  Moon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  ACCENT_PRESETS,
  ANDROID_PACKAGE,
  APP_VERSION,
  ASSETS,
  PLAYBACK_SPEEDS,
} from '../constants';
import {estimateStorageUsage} from '../lib/db';
import {formatBytes} from '../lib/format';
import {downloadAndroidStudioProject} from '../lib/androidExport';
import type {
  PlaybackPreferences,
  SortOption,
  ThemeMode,
  ThemeSettings,
} from '../types';
import {PWAInstallButton} from './PWAInstallButton';

interface SettingsViewProps {
  theme: ThemeSettings;
  prefs: PlaybackPreferences;
  customWallpaperUrl: string | null;
  trackCount: number;
  linkedFolderName: string | null;
  onUpdateTheme: (patch: Partial<ThemeSettings>) => void;
  onPickCustomWallpaper: (file: File) => void;
  onRemoveCustomWallpaper: () => void;
  onUpdatePrefs: (patch: Partial<PlaybackPreferences>) => void;
  onOpenEqualizer: () => void;
  onRescanLibrary: () => void;
  onChangeStorageFolder: () => void;
  onUnlinkStorageFolder: () => void;
  onClearSearchCache: () => void;
  onResetAllPreferences: () => void;
  onNotify: (message: string, tone?: 'info' | 'success' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  prefs,
  customWallpaperUrl,
  trackCount,
  linkedFolderName,
  onUpdateTheme,
  onPickCustomWallpaper,
  onRemoveCustomWallpaper,
  onUpdatePrefs,
  onOpenEqualizer,
  onRescanLibrary,
  onChangeStorageFolder,
  onUnlinkStorageFolder,
  onClearSearchCache,
  onResetAllPreferences,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [storageInfo, setStorageInfo] = useState<{usage: number; quota: number} | null>(null);
  const [exportingAndroid, setExportingAndroid] = useState(false);

  useEffect(() => {
    void estimateStorageUsage().then(setStorageInfo);
  }, [trackCount]);

  const handleWallpaperFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      onNotify('Choose a JPG, JPEG, PNG, or WebP image for your wallpaper.', 'error');
      e.target.value = '';
      return;
    }
    onPickCustomWallpaper(file);
    e.target.value = '';
  };

  const handleDownloadAndroid = async () => {
    setExportingAndroid(true);
    try {
      await downloadAndroidStudioProject();
      onNotify('Downloaded AuraMusic-AndroidStudio-Project.zip (com.auramusic.player).', 'success');
    } catch {
      onNotify('Could not generate the Android Studio project archive.', 'error');
    } finally {
      setExportingAndroid(false);
    }
  };

  const themeOptions: Array<{id: ThemeMode; label: string; desc: string; icon: typeof Moon}> = [
    {id: 'dark', label: 'AMOLED Dark', desc: 'True obsidian background', icon: Moon},
    {id: 'light', label: 'Light Mode', desc: 'Clean daylight surfaces', icon: Sun},
    {id: 'system', label: 'System Default', desc: 'Follows device preference', icon: Monitor},
    {id: 'gallery', label: 'Custom Wallpaper', desc: 'Gallery image + blur', icon: ImageIcon},
  ];

  const previewWallpaperSrc =
    theme.wallpaperSource === 'preset-obsidian'
      ? ASSETS.wallpaperObsidian
      : theme.wallpaperSource === 'preset-aurora'
        ? ASSETS.wallpaperAurora
        : theme.wallpaperSource === 'custom'
          ? customWallpaperUrl
          : null;

  return (
    <div className="space-y-8 animate-aura-slide-up max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Settings</h1>
          <p className="text-sm text-[var(--aura-text-secondary)] mt-0.5">
            Personalize appearance, audio processing, playback, and offline storage.
          </p>
        </div>
        <PWAInstallButton />
      </div>

      {/* Appearance & 4 Theme Modes */}
      <section className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-5 sm:p-6 space-y-6">
        <div>
          <h2 className="font-display text-lg font-semibold">Appearance & Themes</h2>
          <p className="text-xs text-[var(--aura-text-secondary)] mt-0.5">
            All theme settings persist locally across app restarts.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const active = theme.mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateTheme({mode: opt.id})}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer space-y-2 ${
                  active
                    ? 'border-[var(--aura-accent)] bg-[var(--aura-accent-soft)]'
                    : 'border-[var(--aura-border)] hover:border-black/20 dark:hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Icon className={`w-4.5 h-4.5 ${active ? 'text-[var(--aura-accent)]' : 'text-[var(--aura-text-muted)]'}`} />
                  {active && <Check className="w-4 h-4 text-[var(--aura-accent)]" />}
                </div>
                <div>
                  <p className="text-sm font-semibold">{opt.label}</p>
                  <p className="text-xs text-[var(--aura-text-muted)]">{opt.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Gallery Wallpaper Studio */}
        <div className="space-y-4 pt-2 border-t border-[var(--aura-border)]">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleWallpaperFile}
            className="hidden"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">Custom Wallpaper Picker</h3>
              <p className="text-xs text-[var(--aura-text-muted)]">
                Supports JPG, JPEG, PNG, and WebP saved persistently in browser storage.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] text-xs font-semibold cursor-pointer min-h-[38px]"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{customWallpaperUrl ? 'Replace Image' : 'Choose Image'}</span>
              </button>
              {theme.wallpaperSource !== 'none' && (
                <button
                  type="button"
                  onClick={onRemoveCustomWallpaper}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--aura-border)] text-xs font-medium hover:text-red-500 cursor-pointer min-h-[38px]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>

          {/* Preset Built-in Wallpapers */}
          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => onUpdateTheme({mode: 'gallery', wallpaperSource: 'preset-obsidian'})}
              className={`relative h-20 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                theme.wallpaperSource === 'preset-obsidian' && theme.mode === 'gallery'
                  ? 'border-[var(--aura-accent)]'
                  : 'border-transparent'
              }`}
            >
              <img
                src={ASSETS.wallpaperObsidian}
                alt="Obsidian Silk preset"
                className="w-full h-full object-cover"
              />
              <span className="absolute inset-x-0 bottom-0 px-2 py-1 bg-black/60 text-[11px] text-white font-medium text-left">
                Obsidian Silk
              </span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateTheme({mode: 'gallery', wallpaperSource: 'preset-aurora'})}
              className={`relative h-20 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                theme.wallpaperSource === 'preset-aurora' && theme.mode === 'gallery'
                  ? 'border-[var(--aura-accent)]'
                  : 'border-transparent'
              }`}
            >
              <img
                src={ASSETS.wallpaperAurora}
                alt="Midnight Glass preset"
                className="w-full h-full object-cover"
              />
              <span className="absolute inset-x-0 bottom-0 px-2 py-1 bg-black/60 text-[11px] text-white font-medium text-left">
                Midnight Glass
              </span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`relative h-20 rounded-xl overflow-hidden border-2 border-dashed flex flex-col items-center justify-center gap-1 cursor-pointer ${
                theme.wallpaperSource === 'custom' && theme.mode === 'gallery'
                  ? 'border-[var(--aura-accent)] bg-[var(--aura-accent-soft)]'
                  : 'border-black/15 dark:border-white/20'
              }`}
            >
              {customWallpaperUrl ? (
                <>
                  <img
                    src={customWallpaperUrl}
                    alt="Custom gallery preview"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-0 px-2 py-1 bg-black/60 text-[11px] text-white font-medium text-left">
                    My Gallery
                  </span>
                </>
              ) : (
                <>
                  <ImageIcon className="w-4 h-4 text-[var(--aura-text-muted)]" />
                  <span className="text-[11px] font-medium text-[var(--aura-text-secondary)]">Pick Photo</span>
                </>
              )}
            </button>
          </div>

          {/* Live Wallpaper Preview + Blur / Overlay / Opacity Sliders */}
          {theme.mode === 'gallery' && (
            <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-5 pt-2">
              <div className="relative h-36 rounded-2xl overflow-hidden border border-white/15 bg-black flex items-center justify-center">
                {previewWallpaperSrc && (
                  <img
                    src={previewWallpaperSrc}
                    alt="Theme live preview"
                    className="absolute inset-0 w-full h-full object-cover scale-105"
                    style={{filter: `blur(${theme.wallpaperBlur}px)`}}
                  />
                )}
                <div
                  className="absolute inset-0"
                  style={{backgroundColor: `rgba(5, 5, 7, ${theme.wallpaperOverlay})`}}
                />
                <div
                  className="relative z-10 px-4 py-2.5 rounded-xl border border-white/15 text-center"
                  style={{backgroundColor: `rgba(15, 16, 20, ${theme.surfaceOpacity})`}}
                >
                  <p className="text-xs font-semibold text-white">Live Preview</p>
                  <p className="text-[11px] text-white/70">Readable contrast</p>
                </div>
              </div>

              <div className="space-y-3.5">
                <label className="block space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">Background Blur</span>
                    <span className="font-mono-num text-[var(--aura-text-muted)]">{theme.wallpaperBlur} px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    step={1}
                    value={theme.wallpaperBlur}
                    onChange={(e) => onUpdateTheme({wallpaperBlur: parseInt(e.target.value, 10)})}
                    className="aura-slider w-full bg-black/10 dark:bg-white/10 rounded-full"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">Dark Overlay</span>
                    <span className="font-mono-num text-[var(--aura-text-muted)]">
                      {Math.round(theme.wallpaperOverlay * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.92}
                    step={0.02}
                    value={theme.wallpaperOverlay}
                    onChange={(e) => onUpdateTheme({wallpaperOverlay: parseFloat(e.target.value)})}
                    className="aura-slider w-full bg-black/10 dark:bg-white/10 rounded-full"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">Card Opacity</span>
                    <span className="font-mono-num text-[var(--aura-text-muted)]">
                      {Math.round(theme.surfaceOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.45}
                    max={0.98}
                    step={0.02}
                    value={theme.surfaceOpacity}
                    onChange={(e) => onUpdateTheme({surfaceOpacity: parseFloat(e.target.value)})}
                    className="aura-slider w-full bg-black/10 dark:bg-white/10 rounded-full"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Accent Color & Dynamic Artwork Extraction */}
        <div className="space-y-4 pt-4 border-t border-[var(--aura-border)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">Accent Color</h3>
              <p className="text-xs text-[var(--aura-text-muted)]">
                Choose a preset, pick any custom hex, or adapt dynamically to album artwork.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={theme.dynamicArtworkColor}
                onChange={(e) => onUpdateTheme({dynamicArtworkColor: e.target.checked})}
                className="accent-[var(--aura-accent)] w-4 h-4"
              />
              <span>Dynamic artwork color</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {ACCENT_PRESETS.map((preset) => {
              const active = theme.accentColor.toLowerCase() === preset.value.toLowerCase();
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => onUpdateTheme({accentColor: preset.value})}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                    active ? 'border-[var(--aura-accent)] bg-[var(--aura-accent-soft)]' : 'border-[var(--aura-border)]'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{backgroundColor: preset.value}} />
                  <span>{preset.name}</span>
                </button>
              );
            })}
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--aura-border)] text-xs font-medium cursor-pointer">
              <input
                type="color"
                value={theme.accentColor}
                onChange={(e) => onUpdateTheme({accentColor: e.target.value})}
                className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
              />
              <span>Custom</span>
            </label>
          </div>
        </div>
      </section>

      {/* Playback & Audio Settings */}
      <section className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">Playback & Audio</h2>
          <button
            type="button"
            onClick={onOpenEqualizer}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--aura-accent)] hover:underline cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Open Equalizer</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--aura-text-secondary)]">Playback Speed</span>
            <select
              value={prefs.playbackRate}
              onChange={(e) => onUpdatePrefs({playbackRate: parseFloat(e.target.value)})}
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-[var(--aura-border)] text-sm outline-none"
            >
              {PLAYBACK_SPEEDS.map((spd) => (
                <option key={spd} value={spd} className="bg-white dark:bg-[#121318]">
                  {spd}x
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--aura-text-secondary)]">Default Library Sort</span>
            <select
              value={prefs.defaultSort}
              onChange={(e) => onUpdatePrefs({defaultSort: e.target.value as SortOption})}
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-[var(--aura-border)] text-sm outline-none"
            >
              <option value="dateAdded" className="bg-white dark:bg-[#121318]">Date Added</option>
              <option value="title" className="bg-white dark:bg-[#121318]">Song Title</option>
              <option value="artist" className="bg-white dark:bg-[#121318]">Artist Name</option>
              <option value="album" className="bg-white dark:bg-[#121318]">Album Name</option>
              <option value="duration" className="bg-white dark:bg-[#121318]">Duration</option>
            </select>
          </label>
        </div>

        <div className="divide-y divide-[var(--aura-border)]">
          {[
            {
              label: 'Resume last playback on launch',
              desc: 'Restore the last active song and queue when reopening AURA MUSIC.',
              checked: prefs.resumeOnLoad,
              onToggle: () => onUpdatePrefs({resumeOnLoad: !prefs.resumeOnLoad}),
            },
            {
              label: 'Shuffle by default',
              desc: 'Randomize next track order across active playback queues.',
              checked: prefs.shuffle,
              onToggle: () => onUpdatePrefs({shuffle: !prefs.shuffle}),
            },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <p className="text-sm font-medium">{row.label}</p>
                <p className="text-xs text-[var(--aura-text-muted)]">{row.desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={row.checked}
                onClick={row.onToggle}
                className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                  row.checked ? 'bg-[var(--aura-accent)]' : 'bg-black/15 dark:bg-white/20'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    row.checked ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Android Studio Project Export */}
      <section className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-xl">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4.5 h-4.5 text-[var(--aura-accent)]" />
            <h2 className="font-display text-lg font-semibold">Android Studio Source Project</h2>
          </div>
          <p className="text-xs sm:text-sm text-[var(--aura-text-secondary)] leading-relaxed">
            Download a ready-to-open Kotlin + Jetpack Compose + Material 3 + Media3 ExoPlayer + Room + DataStore project (<span className="font-mono-num">{ANDROID_PACKAGE}</span>) to compile a native APK inside Android Studio.
          </p>
        </div>
        <button
          type="button"
          disabled={exportingAndroid}
          onClick={() => void handleDownloadAndroid()}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] text-sm font-semibold hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          <span>{exportingAndroid ? 'Preparing ZIP...' : 'Download Android Project'}</span>
        </button>
      </section>

      {/* Storage, Library & Privacy */}
      <section className="rounded-2xl bg-[var(--aura-surface)] border border-[var(--aura-border)] p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold">Storage & General</h2>

        {storageInfo && (
          <p className="text-xs text-[var(--aura-text-secondary)] tabular-nums">
            IndexedDB local usage: {formatBytes(storageInfo.usage)} of {formatBytes(storageInfo.quota)} available ·{' '}
            {trackCount} {trackCount === 1 ? 'track' : 'tracks'} stored offline
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-[var(--aura-border)] p-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <FolderOpen className="w-4 h-4 text-[var(--aura-accent)] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">
                {linkedFolderName ? `Auto-scan folder: ${linkedFolderName}` : 'No auto-scan folder linked'}
              </p>
              <p className="text-[11px] text-[var(--aura-text-muted)]">
                Automatically scans this folder on launch when permission is active.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onChangeStorageFolder}
              className="px-3 py-1.5 rounded-lg bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] text-xs font-semibold cursor-pointer"
            >
              {linkedFolderName ? 'Change Folder' : 'Link Folder'}
            </button>
            {linkedFolderName && (
              <button
                type="button"
                onClick={onUnlinkStorageFolder}
                className="px-3 py-1.5 rounded-lg border border-[var(--aura-border)] text-xs font-medium hover:text-red-500 cursor-pointer"
              >
                Unlink
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRescanLibrary}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--aura-border)] text-xs font-medium hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer min-h-[40px]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Rescan Library</span>
          </button>
          <button
            type="button"
            onClick={onClearSearchCache}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--aura-border)] text-xs font-medium hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer min-h-[40px]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Search Cache</span>
          </button>
          <button
            type="button"
            onClick={onResetAllPreferences}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-500/25 text-red-600 dark:text-red-400 text-xs font-medium hover:bg-red-500/10 cursor-pointer min-h-[40px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Preferences</span>
          </button>
        </div>

        <div className="pt-4 border-t border-[var(--aura-border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--aura-text-muted)]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--aura-accent)]" />
            <span>Offline-first privacy · Your audio files never leave this device.</span>
          </div>
          <span className="font-mono-num">AURA MUSIC v{APP_VERSION} · {ANDROID_PACKAGE}</span>
        </div>
      </section>
    </div>
  );
};
