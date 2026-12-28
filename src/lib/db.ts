import type {
  DownloadItem,
  EqualizerSettings,
  LastPlaybackState,
  PlaybackPreferences,
  Playlist,
  ThemeSettings,
  Track,
} from '../types';

const DB_NAME = 'aura_music_db';
const DB_VERSION = 1;

const STORE_TRACKS = 'tracks';
const STORE_AUDIO_BLOBS = 'audio_blobs';
const STORE_PLAYLISTS = 'playlists';
const STORE_DOWNLOADS = 'downloads';
const STORE_KV = 'kv_store';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        db.createObjectStore(STORE_TRACKS, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(STORE_AUDIO_BLOBS)) {
        db.createObjectStore(STORE_AUDIO_BLOBS);
      }
      if (!db.objectStoreNames.contains(STORE_PLAYLISTS)) {
        db.createObjectStore(STORE_PLAYLISTS, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(STORE_DOWNLOADS)) {
        db.createObjectStore(STORE_DOWNLOADS, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Tracks
export async function getAllTracks(): Promise<Track[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_TRACKS, 'readonly');
  const rows = await requestToPromise<Track[]>(tx.objectStore(STORE_TRACKS).getAll());
  return rows.sort((a, b) => b.dateAdded - a.dateAdded);
}

export async function saveTrack(track: Track, audioBlob?: Blob): Promise<void> {
  const db = await openDb();
  const stores = audioBlob ? [STORE_TRACKS, STORE_AUDIO_BLOBS] : [STORE_TRACKS];
  const tx = db.transaction(stores, 'readwrite');
  tx.objectStore(STORE_TRACKS).put(track);
  if (audioBlob) {
    tx.objectStore(STORE_AUDIO_BLOBS).put(audioBlob, track.id);
  }
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function updateTrackMeta(track: Track): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_TRACKS, 'readwrite');
  tx.objectStore(STORE_TRACKS).put(track);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAudioBlob(trackId: string): Promise<Blob | undefined> {
  const db = await openDb();
  const tx = db.transaction(STORE_AUDIO_BLOBS, 'readonly');
  return requestToPromise<Blob | undefined>(tx.objectStore(STORE_AUDIO_BLOBS).get(trackId));
}

export async function deleteTrackFromDb(trackId: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([STORE_TRACKS, STORE_AUDIO_BLOBS], 'readwrite');
  tx.objectStore(STORE_TRACKS).delete(trackId);
  tx.objectStore(STORE_AUDIO_BLOBS).delete(trackId);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Playlists
export async function getAllPlaylists(): Promise<Playlist[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_PLAYLISTS, 'readonly');
  const rows = await requestToPromise<Playlist[]>(tx.objectStore(STORE_PLAYLISTS).getAll());
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function savePlaylist(playlist: Playlist): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_PLAYLISTS, 'readwrite');
  tx.objectStore(STORE_PLAYLISTS).put(playlist);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deletePlaylistFromDb(playlistId: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_PLAYLISTS, 'readwrite');
  tx.objectStore(STORE_PLAYLISTS).delete(playlistId);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Downloads
export async function getAllDownloads(): Promise<DownloadItem[]> {
  const db = await openDb();
  const tx = db.transaction(STORE_DOWNLOADS, 'readonly');
  const rows = await requestToPromise<DownloadItem[]>(tx.objectStore(STORE_DOWNLOADS).getAll());
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveDownload(item: DownloadItem): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_DOWNLOADS, 'readwrite');
  tx.objectStore(STORE_DOWNLOADS).put(item);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteDownloadFromDb(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_DOWNLOADS, 'readwrite');
  tx.objectStore(STORE_DOWNLOADS).delete(id);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Key-value preferences & wallpaper blob
export async function getKv<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  const tx = db.transaction(STORE_KV, 'readonly');
  return requestToPromise<T | undefined>(tx.objectStore(STORE_KV).get(key));
}

export async function setKv<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_KV, 'readwrite');
  tx.objectStore(STORE_KV).put(value, key);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteKv(key: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_KV, 'readwrite');
  tx.objectStore(STORE_KV).delete(key);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const KV_KEYS = {
  theme: 'theme_settings',
  eq: 'eq_settings',
  playback: 'playback_prefs',
  searchHistory: 'search_history',
  lastPlayback: 'last_playback',
  customWallpaper: 'custom_wallpaper_blob',
  storageDirHandle: 'storage_dir_handle',
} as const;

export async function loadInitialPreferences(): Promise<{
  theme?: ThemeSettings;
  eq?: EqualizerSettings;
  playback?: PlaybackPreferences;
  searchHistory?: string[];
  lastPlayback?: LastPlaybackState;
  customWallpaperBlob?: Blob;
}> {
  const [theme, eq, playback, searchHistory, lastPlayback, customWallpaperBlob] =
    await Promise.all([
      getKv<ThemeSettings>(KV_KEYS.theme),
      getKv<EqualizerSettings>(KV_KEYS.eq),
      getKv<PlaybackPreferences>(KV_KEYS.playback),
      getKv<string[]>(KV_KEYS.searchHistory),
      getKv<LastPlaybackState>(KV_KEYS.lastPlayback),
      getKv<Blob>(KV_KEYS.customWallpaper),
    ]);
  return {theme, eq, playback, searchHistory, lastPlayback, customWallpaperBlob};
}

export async function clearAllPreferences(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_KV, 'readwrite');
  tx.objectStore(STORE_KV).clear();
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function estimateStorageUsage(): Promise<{usage: number; quota: number} | null> {
  if (navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {usage: est.usage || 0, quota: est.quota || 0};
    } catch {
      return null;
    }
  }
  return null;
}
