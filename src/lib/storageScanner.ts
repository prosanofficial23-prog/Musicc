import {SUPPORTED_AUDIO_EXTENSIONS} from '../constants';
import type {Track} from '../types';
import {buildTrackFromFile} from './audioMetadata';
import {saveTrack} from './db';

export interface DirectoryHandleLike {
  name: string;
  kind: 'directory';
  entries(): AsyncIterable<[string, DirectoryHandleLike | FileHandleLike]>;
  queryPermission?: (opts: {mode: 'read'}) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (opts: {mode: 'read'}) => Promise<'granted' | 'denied' | 'prompt'>;
}

interface FileHandleLike {
  name: string;
  kind: 'file';
  getFile(): Promise<File>;
}

export function supportsDirectoryPicker(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as {showDirectoryPicker?: unknown}).showDirectoryPicker === 'function'
  );
}

export async function pickStorageDirectory(): Promise<DirectoryHandleLike | null> {
  if (!supportsDirectoryPicker()) return null;
  try {
    const picker = (window as unknown as {
      showDirectoryPicker: (opts?: {mode?: 'read'}) => Promise<DirectoryHandleLike>;
    }).showDirectoryPicker;
    return await picker({mode: 'read'});
  } catch {
    return null;
  }
}

export async function checkDirectoryPermission(
  handle: DirectoryHandleLike,
  requestIfNeeded: boolean,
): Promise<boolean> {
  if (!handle.queryPermission) return true;
  const current = await handle.queryPermission({mode: 'read'});
  if (current === 'granted') return true;
  if (requestIfNeeded && handle.requestPermission) {
    const next = await handle.requestPermission({mode: 'read'});
    return next === 'granted';
  }
  return false;
}

function isAudioFile(name: string, mime?: string): boolean {
  const lower = name.toLowerCase();
  return Boolean(
    (mime && mime.startsWith('audio/')) ||
      SUPPORTED_AUDIO_EXTENSIONS.some((ext) => lower.endsWith(ext)),
  );
}

export async function scanDirectoryHandle(
  rootHandle: DirectoryHandleLike,
  existingTracks: Track[],
  options?: {onProgress?: (count: number) => void; maxDepth?: number},
): Promise<Track[]> {
  const maxDepth = options?.maxDepth ?? 6;
  const existingKeys = new Set(
    existingTracks.map((t) => `${t.folder}::${t.fileName}::${t.fileSize}`),
  );
  const discovered: Track[] = [];

  const walk = async (dir: DirectoryHandleLike, pathLabel: string, depth: number) => {
    if (depth > maxDepth) return;
    for await (const [entryName, entry] of dir.entries()) {
      if (entryName.startsWith('.')) continue;
      if (entry.kind === 'directory') {
        await walk(entry, `${pathLabel}/${entryName}`, depth + 1);
      } else if (entry.kind === 'file' && isAudioFile(entryName)) {
        try {
          const file = await entry.getFile();
          const key = `${pathLabel}::${file.name}::${file.size}`;
          if (existingKeys.has(key)) continue;
          const track = await buildTrackFromFile(file, {
            fileName: file.name,
            folder: pathLabel,
            source: 'local',
          });
          await saveTrack(track, file);
          existingKeys.add(key);
          discovered.push(track);
          options?.onProgress?.(discovered.length);
        } catch {
          // Skip unreadable or corrupted files safely
        }
      }
    }
  };

  await walk(rootHandle, rootHandle.name || 'Device Storage', 0);
  return discovered;
}
