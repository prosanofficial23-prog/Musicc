/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ListMusic,
  Music2,
  Search,
  Settings,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import {
  ACCEPTED_AUDIO_MIME,
  APP_NAME,
  ASSETS,
  DEFAULT_EQ_SETTINGS,
  DEFAULT_PLAYBACK_PREFS,
  DEFAULT_THEME_SETTINGS,
  SUPPORTED_AUDIO_EXTENSIONS,
} from './constants';
import {useAudioEngine} from './hooks/useAudioEngine';
import {buildTrackFromFile} from './lib/audioMetadata';
import {extractDominantAccent} from './lib/colorExtract';
import {
  clearAllPreferences,
  deleteKv,
  deletePlaylistFromDb,
  deleteTrackFromDb,
  getAllPlaylists,
  getAllTracks,
  getKv,
  KV_KEYS,
  loadInitialPreferences,
  savePlaylist,
  saveTrack,
  setKv,
  updateTrackMeta,
} from './lib/db';
import {generateId, getReadableContrast, hexToRgba} from './lib/format';
import {generateReferenceTracks} from './lib/sampleStudio';
import {
  checkDirectoryPermission,
  type DirectoryHandleLike,
  pickStorageDirectory,
  scanDirectoryHandle,
  supportsDirectoryPicker,
} from './lib/storageScanner';
import type {
  EqualizerSettings,
  LibrarySection,
  NavTab,
  PlaybackPreferences,
  Playlist,
  ThemeSettings,
  ToastMessage,
  Track,
} from './types';
import {FullPlayerModal} from './components/FullPlayerModal';
import {LibraryView} from './components/LibraryView';
import {MiniPlayer} from './components/MiniPlayer';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PlaylistModal} from './components/PlaylistModal';
import {PWAInstallButton} from './components/PWAInstallButton';
import {SearchView} from './components/SearchView';
import {SettingsView} from './components/SettingsView';

const NAV_ITEMS: Array<{id: NavTab; label: string; icon: typeof Music2}> = [
  {id: 'music', label: 'Music', icon: Music2},
  {id: 'search', label: 'Search', icon: Search},
  {id: 'settings', label: 'Settings', icon: Settings},
];

export default function App() {
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('music');
  const [librarySection, setLibrarySection] = useState<LibrarySection>('songs');
  const [libraryDetailKey, setLibraryDetailKey] = useState<string | undefined>(undefined);

  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [theme, setTheme] = useState<ThemeSettings>(DEFAULT_THEME_SETTINGS);
  const [eqSettings, setEqSettings] = useState<EqualizerSettings>(DEFAULT_EQ_SETTINGS);
  const [prefs, setPrefs] = useState<PlaybackPreferences>(DEFAULT_PLAYBACK_PREFS);
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string | null>(null);
  const [dynamicAccent, setDynamicAccent] = useState<string | null>(null);

  const [isScanning, setIsScanning] = useState(false);
  const [scanFoundCount, setScanFoundCount] = useState(0);
  const [linkedFolderHandle, setLinkedFolderHandle] = useState<DirectoryHandleLike | null>(null);
  const [needsFolderPermission, setNeedsFolderPermission] = useState(false);

  const [playerOpen, setPlayerOpen] = useState(false);
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [playlistModalTrack, setPlaylistModalTrack] = useState<Track | null>(null);
  const [isGeneratingSamples, setIsGeneratingSamples] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const customWallpaperUrlRef = useRef<string | null>(null);
  const tracksRef = useRef<Track[]>([]);

  useEffect(() => {
    tracksRef.current = tracks;
  }, [tracks]);

  const notify = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-2), {id, message, tone}]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const handleTrackPlayed = useCallback((trackId: string) => {
    setTracks((prev) =>
      prev.map((t) => {
        if (t.id !== trackId) return t;
        const updated: Track = {
          ...t,
          playCount: (t.playCount || 0) + 1,
          lastPlayed: Date.now(),
        };
        void updateTrackMeta(updated);
        return updated;
      }),
    );
  }, []);

  const handleUpdatePrefs = useCallback((patch: Partial<PlaybackPreferences>) => {
    setPrefs((prev) => {
      const next = {...prev, ...patch};
      void setKv(KV_KEYS.playback, next);
      return next;
    });
  }, []);

  const audio = useAudioEngine({
    tracks,
    eqSettings,
    prefs,
    onTrackPlayed: handleTrackPlayed,
    onUpdatePrefs: handleUpdatePrefs,
    onError: (msg) => notify(msg, 'error'),
  });

  // Run recursive directory scan and merge newly discovered audio files
  const runDirectoryScan = useCallback(
    async (handle: DirectoryHandleLike, baseTracks?: Track[], silentIfNone = false) => {
      setIsScanning(true);
      setScanFoundCount(0);
      setNeedsFolderPermission(false);
      try {
        const added = await scanDirectoryHandle(handle, baseTracks ?? tracksRef.current, {
          onProgress: (count) => setScanFoundCount(count),
        });
        if (added.length > 0) {
          setTracks((prev) => [...added, ...prev]);
          notify(`Found ${added.length} new audio ${added.length === 1 ? 'file' : 'files'}.`, 'success');
        } else if (!silentIfNone) {
          notify('Folder scan complete · library is up to date.', 'info');
        }
      } catch {
        notify('Could not read the selected folder. Try selecting it again.', 'error');
      } finally {
        setIsScanning(false);
      }
    },
    [notify],
  );

  // Initial IndexedDB hydration + automatic saved folder scan
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [loadedTracks, loadedPlaylists, saved, savedDirHandle] = await Promise.all([
          getAllTracks(),
          getAllPlaylists(),
          loadInitialPreferences(),
          getKv<DirectoryHandleLike>(KV_KEYS.storageDirHandle).catch(() => undefined),
        ]);

        if (cancelled) return;
        setTracks(loadedTracks);
        setPlaylists(loadedPlaylists);
        if (saved.theme) setTheme({...DEFAULT_THEME_SETTINGS, ...saved.theme});
        if (saved.eq) setEqSettings({...DEFAULT_EQ_SETTINGS, ...saved.eq});
        if (saved.playback) setPrefs({...DEFAULT_PLAYBACK_PREFS, ...saved.playback});
        if (saved.searchHistory) setSearchHistory(saved.searchHistory);
        if (saved.customWallpaperBlob) {
          const objUrl = URL.createObjectURL(saved.customWallpaperBlob);
          customWallpaperUrlRef.current = objUrl;
          setCustomWallpaperUrl(objUrl);
        }

        if (
          saved.lastPlayback?.trackId &&
          (saved.playback?.resumeOnLoad ?? true) &&
          loadedTracks.some((t) => t.id === saved.lastPlayback!.trackId)
        ) {
          audio.setQueueIds(
            saved.lastPlayback.queueIds.filter((id) => loadedTracks.some((t) => t.id === id)),
          );
          window.setTimeout(() => {
            void audio.loadAndPlay(saved.lastPlayback!.trackId!, {
              autoPlay: false,
              startTime: saved.lastPlayback!.position,
            });
          }, 80);
        }

        // Automatically scan saved storage folder if browser permission is already granted
        if (savedDirHandle) {
          setLinkedFolderHandle(savedDirHandle);
          const granted = await checkDirectoryPermission(savedDirHandle, false).catch(() => false);
          if (granted && !cancelled) {
            void runDirectoryScan(savedDirHandle, loadedTracks, true);
          } else if (!cancelled) {
            setNeedsFolderPermission(true);
          }
        }
      } catch {
        notify('Local storage could not be initialized.', 'error');
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
      if (customWallpaperUrlRef.current) {
        URL.revokeObjectURL(customWallpaperUrlRef.current);
      }
    };
  }, []);

  // Resolve active dark/light class for all 4 theme modes
  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : true,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isDark =
    theme.mode === 'dark' || theme.mode === 'gallery'
      ? true
      : theme.mode === 'light'
        ? false
        : systemPrefersDark;

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#050507' : '#f4f5f8');
  }, [isDark]);

  // Dynamic accent extraction from active track album artwork
  useEffect(() => {
    if (!theme.dynamicArtworkColor || !audio.currentTrack?.artworkDataUrl) {
      setDynamicAccent(null);
      return;
    }
    let alive = true;
    void extractDominantAccent(audio.currentTrack.artworkDataUrl).then((hex) => {
      if (alive) setDynamicAccent(hex);
    });
    return () => {
      alive = false;
    };
  }, [theme.dynamicArtworkColor, audio.currentTrack?.artworkDataUrl]);

  const activeAccent = dynamicAccent || theme.accentColor;

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--aura-accent', activeAccent);
    root.style.setProperty('--aura-accent-soft', hexToRgba(activeAccent, 0.14));
    root.style.setProperty('--aura-accent-contrast', getReadableContrast(activeAccent));
    if (theme.mode === 'gallery') {
      root.style.setProperty('--aura-surface', `rgba(15, 16, 20, ${theme.surfaceOpacity})`);
    } else if (isDark) {
      root.style.setProperty('--aura-surface', '#0f1014');
    } else {
      root.style.setProperty('--aura-surface', '#ffffff');
    }
  }, [activeAccent, theme.mode, theme.surfaceOpacity, isDark]);

  const handleUpdateTheme = useCallback((patch: Partial<ThemeSettings>) => {
    setTheme((prev) => {
      const next = {...prev, ...patch};
      void setKv(KV_KEYS.theme, next);
      return next;
    });
  }, []);

  const handlePickCustomWallpaper = useCallback(
    async (file: File) => {
      await setKv(KV_KEYS.customWallpaper, file);
      if (customWallpaperUrlRef.current) URL.revokeObjectURL(customWallpaperUrlRef.current);
      const objUrl = URL.createObjectURL(file);
      customWallpaperUrlRef.current = objUrl;
      setCustomWallpaperUrl(objUrl);
      handleUpdateTheme({mode: 'gallery', wallpaperSource: 'custom'});
      notify('Custom wallpaper applied and saved locally.', 'success');
    },
    [handleUpdateTheme, notify],
  );

  const handleRemoveCustomWallpaper = useCallback(async () => {
    await deleteKv(KV_KEYS.customWallpaper);
    if (customWallpaperUrlRef.current) {
      URL.revokeObjectURL(customWallpaperUrlRef.current);
      customWallpaperUrlRef.current = null;
    }
    setCustomWallpaperUrl(null);
    handleUpdateTheme({mode: 'dark', wallpaperSource: 'none'});
    notify('Custom wallpaper removed.', 'info');
  }, [handleUpdateTheme, notify]);

  const handleUpdateEq = useCallback((next: EqualizerSettings) => {
    setEqSettings(next);
    void setKv(KV_KEYS.eq, next);
  }, []);

  // Import fallback (for individual files or browsers without File System Access API)
  const ingestFiles = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      const validFiles = Array.from(fileList).filter((f) => {
        const lower = f.name.toLowerCase();
        return f.type.startsWith('audio/') || SUPPORTED_AUDIO_EXTENSIONS.some((ext) => lower.endsWith(ext));
      });

      if (validFiles.length === 0) {
        notify('No supported audio files found in that selection.', 'error');
        return;
      }

      setIsScanning(true);
      setScanFoundCount(0);
      const existingKeys = new Set(
        tracksRef.current.map((t) => `${t.folder}::${t.fileName}::${t.fileSize}`),
      );
      const createdTracks: Track[] = [];
      for (const file of validFiles) {
        const rel = (file as File & {webkitRelativePath?: string}).webkitRelativePath || '';
        const folder = rel.includes('/') ? rel.split('/').slice(0, -1).join('/') : 'Device Storage';
        const key = `${folder}::${file.name}::${file.size}`;
        if (existingKeys.has(key)) continue;
        try {
          const track = await buildTrackFromFile(file, {
            fileName: file.name,
            folder,
            source: 'local',
          });
          await saveTrack(track, file);
          existingKeys.add(key);
          createdTracks.push(track);
          setScanFoundCount(createdTracks.length);
        } catch {
          // skip unreadable file
        }
      }
      setIsScanning(false);

      if (createdTracks.length > 0) {
        setTracks((prev) => [...createdTracks, ...prev]);
        notify(
          `Added ${createdTracks.length} audio ${createdTracks.length === 1 ? 'file' : 'files'}.`,
          'success',
        );
      } else {
        notify('Selected audio files are already in your library.', 'info');
      }
    },
    [notify],
  );

  // One-click persistent storage folder scan
  const handleScanStorage = useCallback(async () => {
    if (supportsDirectoryPicker()) {
      const handle = await pickStorageDirectory();
      if (!handle) return;
      setLinkedFolderHandle(handle);
      try {
        await setKv(KV_KEYS.storageDirHandle, handle);
      } catch {
        // Persist handle best-effort
      }
      await runDirectoryScan(handle, undefined, false);
    } else {
      folderInputRef.current?.click();
    }
  }, [runDirectoryScan]);

  const handleResumeFolderScan = useCallback(async () => {
    if (!linkedFolderHandle) {
      await handleScanStorage();
      return;
    }
    const granted = await checkDirectoryPermission(linkedFolderHandle, true).catch(() => false);
    if (granted) {
      await runDirectoryScan(linkedFolderHandle, undefined, false);
    } else {
      notify('Folder permission was denied. Grant access to scan automatically.', 'error');
    }
  }, [handleScanStorage, linkedFolderHandle, notify, runDirectoryScan]);

  const handleUnlinkStorageFolder = useCallback(async () => {
    await deleteKv(KV_KEYS.storageDirHandle);
    setLinkedFolderHandle(null);
    setNeedsFolderPermission(false);
    notify('Unlinked auto-scan folder. Existing songs remain in your library.', 'info');
  }, [notify]);

  const handleLoadReferenceTracks = useCallback(async () => {
    setIsGeneratingSamples(true);
    try {
      const generated = await generateReferenceTracks();
      for (const item of generated) {
        await saveTrack(item.track, item.blob);
      }
      setTracks((prev) => [...generated.map((g) => g.track), ...prev]);
      notify('Generated 3 real stereo PCM WAV reference tracks.', 'success');
    } catch {
      notify('Could not generate reference audio files.', 'error');
    } finally {
      setIsGeneratingSamples(false);
    }
  }, [notify]);

  const handleRescanLibrary = useCallback(async () => {
    if (linkedFolderHandle) {
      await handleResumeFolderScan();
    } else {
      const refreshed = await getAllTracks();
      setTracks(refreshed);
      notify(`Library refreshed · ${refreshed.length} ${refreshed.length === 1 ? 'track' : 'tracks'} loaded.`, 'success');
    }
  }, [handleResumeFolderScan, linkedFolderHandle, notify]);

  // Track actions
  const handleToggleFavourite = useCallback((trackId: string) => {
    setTracks((prev) =>
      prev.map((t) => {
        if (t.id !== trackId) return t;
        const updated = {...t, isFavourite: !t.isFavourite};
        void updateTrackMeta(updated);
        return updated;
      }),
    );
  }, []);

  const handleDeleteTrack = useCallback(
    async (trackId: string) => {
      await deleteTrackFromDb(trackId);
      audio.clearIfDeleted(trackId);
      setTracks((prev) => prev.filter((t) => t.id !== trackId));
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (!pl.trackIds.includes(trackId)) return pl;
          const next = {...pl, trackIds: pl.trackIds.filter((id) => id !== trackId), updatedAt: Date.now()};
          void savePlaylist(next);
          return next;
        }),
      );
      notify('Removed track from library.', 'info');
    },
    [audio, notify],
  );

  const handleImportLyrics = useCallback(
    (trackId: string, content: string) => {
      setTracks((prev) =>
        prev.map((t) => {
          if (t.id !== trackId) return t;
          const updated = {...t, customLyrics: content};
          void updateTrackMeta(updated);
          return updated;
        }),
      );
      notify('Lyrics attached to track.', 'success');
    },
    [notify],
  );

  // Playlists
  const handleCreatePlaylist = useCallback(
    (name: string, initialTrackId?: string) => {
      const pl: Playlist = {
        id: generateId('pl'),
        name,
        trackIds: initialTrackId ? [initialTrackId] : [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      void savePlaylist(pl);
      setPlaylists((prev) => [pl, ...prev]);
      notify(`Created playlist "${name}".`, 'success');
    },
    [notify],
  );

  const handleToggleTrackInPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const exists = pl.trackIds.includes(trackId);
        const next: Playlist = {
          ...pl,
          trackIds: exists ? pl.trackIds.filter((id) => id !== trackId) : [...pl.trackIds, trackId],
          updatedAt: Date.now(),
        };
        void savePlaylist(next);
        return next;
      }),
    );
  }, []);

  const handleRenamePlaylist = useCallback((id: string, name: string) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== id) return pl;
        const next = {...pl, name, updatedAt: Date.now()};
        void savePlaylist(next);
        return next;
      }),
    );
  }, []);

  const handleDeletePlaylist = useCallback(
    (id: string) => {
      void deletePlaylistFromDb(id);
      setPlaylists((prev) => prev.filter((p) => p.id !== id));
      notify('Playlist deleted.', 'info');
    },
    [notify],
  );

  const handleMoveTrackInPlaylist = useCallback((playlistId: string, from: number, to: number) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if (to < 0 || to >= pl.trackIds.length) return pl;
        const ids = [...pl.trackIds];
        const [item] = ids.splice(from, 1);
        ids.splice(to, 0, item);
        const next = {...pl, trackIds: ids, updatedAt: Date.now()};
        void savePlaylist(next);
        return next;
      }),
    );
  }, []);

  const handleShuffleList = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const shuffled = [...ids].sort(() => Math.random() - 0.5);
      handleUpdatePrefs({shuffle: true});
      audio.playTrack(shuffled[0], shuffled);
    },
    [audio, handleUpdatePrefs],
  );

  // Search history
  const handleAddSearchHistory = useCallback((raw: string) => {
    const q = raw.trim();
    if (!q) return;
    setSearchHistory((prev) => {
      const next = [q, ...prev.filter((t) => t.toLowerCase() !== q.toLowerCase())].slice(0, 10);
      void setKv(KV_KEYS.searchHistory, next);
      return next;
    });
  }, []);

  const handleClearSearchHistory = useCallback(() => {
    setSearchHistory([]);
    void deleteKv(KV_KEYS.searchHistory);
    notify('Search history cleared.', 'info');
  }, [notify]);

  const handleResetAllPreferences = useCallback(async () => {
    await clearAllPreferences();
    setTheme(DEFAULT_THEME_SETTINGS);
    setEqSettings(DEFAULT_EQ_SETTINGS);
    setPrefs(DEFAULT_PLAYBACK_PREFS);
    setSearchHistory([]);
    setLinkedFolderHandle(null);
    setNeedsFolderPermission(false);
    if (customWallpaperUrlRef.current) {
      URL.revokeObjectURL(customWallpaperUrlRef.current);
      customWallpaperUrlRef.current = null;
    }
    setCustomWallpaperUrl(null);
    notify('All preferences reset to defaults.', 'info');
  }, [notify]);

  const openLibrarySection = useCallback((section: LibrarySection, detailKey?: string) => {
    setActiveTab('music');
    setLibrarySection(section);
    setLibraryDetailKey(detailKey);
  }, []);

  const queueTracks = useMemo(
    () =>
      audio.queueIds
        .map((id) => tracks.find((t) => t.id === id))
        .filter((t): t is Track => Boolean(t)),
    [audio.queueIds, tracks],
  );

  const activeWallpaperSrc =
    theme.mode === 'gallery'
      ? theme.wallpaperSource === 'preset-obsidian'
        ? ASSETS.wallpaperObsidian
        : theme.wallpaperSource === 'preset-aurora'
          ? ASSETS.wallpaperAurora
          : theme.wallpaperSource === 'custom'
            ? customWallpaperUrl
            : null
      : null;

  if (!ready) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#050507] text-white gap-4">
        <img
          src={ASSETS.appIcon}
          alt="AURA MUSIC"
          className="w-16 h-16 rounded-2xl object-cover shadow-xl"
        />
        <p className="font-display text-lg font-semibold tracking-wide">{APP_NAME}</p>
      </div>
    );
  }

  return (
    <div className="relative h-screen w-full flex flex-col overflow-hidden bg-[var(--aura-bg)] text-[var(--aura-text)]">
      {/* Hidden File & Folder Pickers */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ACCEPTED_AUDIO_MIME}
        onChange={(e) => {
          void ingestFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        onChange={(e) => {
          void ingestFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Custom Gallery Wallpaper Backdrop */}
      {activeWallpaperSrc && (
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
          <img
            src={activeWallpaperSrc}
            alt=""
            aria-hidden="true"
            className="w-full h-full object-cover scale-110"
            style={{filter: `blur(${theme.wallpaperBlur}px)`}}
          />
          <div
            className="absolute inset-0"
            style={{backgroundColor: `rgba(5, 5, 7, ${theme.wallpaperOverlay})`}}
          />
        </div>
      )}

      <div className="relative z-10 flex-1 min-h-0 flex flex-col">
        <OfflineIndicator />

        {/* Mobile Compact Top App Bar */}
        <header className="flex md:hidden items-center justify-between gap-4 px-4 h-14 pt-safe shrink-0 bg-[var(--aura-surface)]/90 backdrop-blur-md border-b border-[var(--aura-border)]">
          <button
            type="button"
            onClick={() => openLibrarySection('songs')}
            className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
          >
            {APP_NAME}
          </button>
          <div className="flex items-center gap-1.5">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Add audio files"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <Upload className="w-4.5 h-4.5" />
            </button>
          </div>
        </header>

        {/* Main Desktop Split: Minimal Sidebar + Music Content */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Desktop Sidebar */}
          <aside className="hidden md:flex flex-col w-60 lg:w-64 shrink-0 border-r border-[var(--aura-border)] bg-[var(--aura-surface)]/90 backdrop-blur-xl px-4 py-6 gap-6">
            <button
              type="button"
              onClick={() => openLibrarySection('songs')}
              className="flex items-center gap-3 px-2 text-left cursor-pointer"
            >
              <img src={ASSETS.appIcon} alt="AURA MUSIC" className="w-9 h-9 rounded-xl object-cover shrink-0" />
              <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
                {APP_NAME}
              </span>
            </button>

            <nav aria-label="Primary navigation" className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      if (item.id === 'music') {
                        setLibrarySection('songs');
                        setLibraryDetailKey(undefined);
                      }
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--aura-accent-soft)] text-[var(--aura-accent)]'
                        : 'text-[var(--aura-text-secondary)] hover:bg-black/5 dark:hover:bg-white/6 hover:text-[var(--aura-text)]'
                    }`}
                  >
                    <Icon className="w-4.5 h-4.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="space-y-1 pt-4 border-t border-[var(--aura-border)]">
              <button
                type="button"
                onClick={() => openLibrarySection('equalizer')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  activeTab === 'music' && librarySection === 'equalizer'
                    ? 'bg-[var(--aura-accent-soft)] text-[var(--aura-accent)]'
                    : 'text-[var(--aura-text-secondary)] hover:bg-black/5 dark:hover:bg-white/6 hover:text-[var(--aura-text)]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span>Equalizer</span>
              </button>
              <button
                type="button"
                onClick={() => openLibrarySection('playlists')}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-[var(--aura-text-secondary)] hover:bg-black/5 dark:hover:bg-white/6 hover:text-[var(--aura-text)] cursor-pointer"
              >
                <ListMusic className="w-4 h-4 shrink-0" />
                <span>Playlists ({playlists.length})</span>
              </button>
            </div>

            <div className="mt-auto space-y-2.5">
              <button
                type="button"
                onClick={() => void handleScanStorage()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--aura-accent)] text-[var(--aura-accent-contrast)] text-sm font-semibold hover:opacity-90 cursor-pointer min-h-[42px]"
              >
                <Music2 className="w-4 h-4" />
                <span>Scan Storage</span>
              </button>
              <div className="flex justify-center">
                <PWAInstallButton compact />
              </div>
            </div>
          </aside>

          {/* Scrollable Main View */}
          <main className="flex-1 min-w-0 overflow-y-auto aura-scroll">
            <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 pb-10">
              {activeTab === 'music' && (
                <LibraryView
                  section={librarySection}
                  detailKey={libraryDetailKey}
                  tracks={tracks}
                  playlists={playlists}
                  sortBy={prefs.defaultSort}
                  eqSettings={eqSettings}
                  audioEngineReady={audio.audioEngineReady}
                  currentTrackId={audio.currentTrackId}
                  isPlaying={audio.isPlaying}
                  isScanning={isScanning}
                  scanFoundCount={scanFoundCount}
                  linkedFolderName={linkedFolderHandle?.name || null}
                  needsFolderPermission={needsFolderPermission}
                  isGeneratingSamples={isGeneratingSamples}
                  onChangeSection={(sec, key) => {
                    setLibrarySection(sec);
                    setLibraryDetailKey(key);
                  }}
                  onChangeSort={(defaultSort) => handleUpdatePrefs({defaultSort})}
                  onChangeEq={handleUpdateEq}
                  onPlayTrack={(id, q) => audio.playTrack(id, q)}
                  onShuffleList={handleShuffleList}
                  onToggleFavourite={handleToggleFavourite}
                  onPlayNext={(id) => {
                    audio.playNextInQueue(id);
                    notify('Queued to play next.', 'info');
                  }}
                  onAddToQueue={(id) => {
                    audio.addToQueue(id);
                    notify('Added to queue.', 'info');
                  }}
                  onDeleteTrack={(id) => void handleDeleteTrack(id)}
                  onOpenPlaylistPicker={(track) => {
                    setPlaylistModalTrack(track || null);
                    setPlaylistModalOpen(true);
                  }}
                  onRenamePlaylist={handleRenamePlaylist}
                  onDeletePlaylist={handleDeletePlaylist}
                  onRemoveTrackFromPlaylist={handleToggleTrackInPlaylist}
                  onMoveTrackInPlaylist={handleMoveTrackInPlaylist}
                  onScanStorage={() => void handleScanStorage()}
                  onResumeFolderScan={() => void handleResumeFolderScan()}
                  onImportFiles={() => fileInputRef.current?.click()}
                  onLoadReferenceTracks={() => void handleLoadReferenceTracks()}
                />
              )}

              {activeTab === 'search' && (
                <SearchView
                  tracks={tracks}
                  playlists={playlists}
                  searchHistory={searchHistory}
                  currentTrackId={audio.currentTrackId}
                  isPlaying={audio.isPlaying}
                  onAddSearchHistory={handleAddSearchHistory}
                  onClearSearchHistory={handleClearSearchHistory}
                  onPlayTrack={(id, q) => audio.playTrack(id, q)}
                  onToggleFavourite={handleToggleFavourite}
                  onPlayNext={audio.playNextInQueue}
                  onAddToQueue={(id) => {
                    audio.addToQueue(id);
                    notify('Added to queue.', 'info');
                  }}
                  onOpenPlaylistPicker={(track) => {
                    setPlaylistModalTrack(track);
                    setPlaylistModalOpen(true);
                  }}
                  onOpenLibrarySection={openLibrarySection}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsView
                  theme={theme}
                  prefs={prefs}
                  customWallpaperUrl={customWallpaperUrl}
                  trackCount={tracks.length}
                  linkedFolderName={linkedFolderHandle?.name || null}
                  onUpdateTheme={handleUpdateTheme}
                  onPickCustomWallpaper={(f) => void handlePickCustomWallpaper(f)}
                  onRemoveCustomWallpaper={() => void handleRemoveCustomWallpaper()}
                  onUpdatePrefs={handleUpdatePrefs}
                  onOpenEqualizer={() => openLibrarySection('equalizer')}
                  onRescanLibrary={() => void handleRescanLibrary()}
                  onChangeStorageFolder={() => void handleScanStorage()}
                  onUnlinkStorageFolder={() => void handleUnlinkStorageFolder()}
                  onClearSearchCache={handleClearSearchHistory}
                  onResetAllPreferences={() => void handleResetAllPreferences()}
                  onNotify={notify}
                />
              )}
            </div>
          </main>
        </div>

        {/* Persistent Mini Player */}
        <MiniPlayer
          track={audio.currentTrack}
          isPlaying={audio.isPlaying}
          currentTime={audio.currentTime}
          duration={audio.duration}
          prefs={prefs}
          onTogglePlay={() => void audio.togglePlayPause()}
          onNext={() => audio.playNext(false)}
          onPrev={audio.playPrevious}
          onSeek={audio.seekTo}
          onToggleShuffle={audio.toggleShuffle}
          onCycleRepeat={audio.cycleRepeat}
          onToggleFavourite={() =>
            audio.currentTrack && handleToggleFavourite(audio.currentTrack.id)
          }
          onVolumeChange={(volume) => handleUpdatePrefs({volume, muted: volume === 0})}
          onToggleMute={() => handleUpdatePrefs({muted: !prefs.muted})}
          onExpand={() => setPlayerOpen(true)}
        />

        {/* Mobile 3-Tab Bottom Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="grid md:hidden grid-cols-3 items-center h-16 pb-safe shrink-0 bg-[var(--aura-surface)]/95 backdrop-blur-xl border-t border-[var(--aura-border)]"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id === 'music') {
                    setLibrarySection('songs');
                    setLibraryDetailKey(undefined);
                  }
                }}
                className={`flex flex-col items-center justify-center min-h-[44px] gap-1 transition-colors cursor-pointer ${
                  active ? 'text-[var(--aura-accent)]' : 'text-[var(--aura-text-muted)]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.7} />
                <span className="text-[10px] font-medium tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Full-Screen Now Playing Interface */}
      {playerOpen && audio.currentTrack && (
        <FullPlayerModal
          track={audio.currentTrack}
          queueTracks={queueTracks}
          isPlaying={audio.isPlaying}
          currentTime={audio.currentTime}
          duration={audio.duration}
          prefs={prefs}
          accentColor={activeAccent}
          analyser={audio.analyser}
          onClose={() => setPlayerOpen(false)}
          onTogglePlay={() => void audio.togglePlayPause()}
          onNext={() => audio.playNext(false)}
          onPrev={audio.playPrevious}
          onSeek={audio.seekTo}
          onSeekBy={audio.seekBy}
          onToggleShuffle={audio.toggleShuffle}
          onCycleRepeat={audio.cycleRepeat}
          onToggleFavourite={handleToggleFavourite}
          onUpdatePrefs={handleUpdatePrefs}
          onPlayTrack={(id) => audio.playTrack(id)}
          onRemoveFromQueue={audio.removeFromQueue}
          onMoveQueueItem={audio.moveQueueItem}
          onClearQueue={audio.clearQueueKeepCurrent}
          onImportLyrics={handleImportLyrics}
          onOpenEqualizer={() => openLibrarySection('equalizer')}
        />
      )}

      {/* Playlist Picker / Create Modal */}
      {playlistModalOpen && (
        <PlaylistModal
          track={playlistModalTrack}
          playlists={playlists}
          onClose={() => setPlaylistModalOpen(false)}
          onCreatePlaylist={handleCreatePlaylist}
          onToggleTrackInPlaylist={handleToggleTrackInPlaylist}
        />
      )}

      {/* Toast Feedback Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-24 right-4 z-[60] flex flex-col gap-2 max-w-sm pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-2xl text-xs font-medium animate-aura-slide-up"
            >
              {toast.tone === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
