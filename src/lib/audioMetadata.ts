import type {Track} from '../types';
import {generateId} from './format';

interface ParsedTags {
  title?: string;
  artist?: string;
  album?: string;
  artworkDataUrl?: string;
  embeddedLyrics?: string;
}

function readSynchsafeInt(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function decodeText(bytes: Uint8Array, encoding: number): string {
  try {
    if (encoding === 0) return new TextDecoder('iso-8859-1').decode(bytes).replace(/\0+$/, '').trim();
    if (encoding === 1) return new TextDecoder('utf-16').decode(bytes).replace(/\0+$/, '').trim();
    if (encoding === 2) return new TextDecoder('utf-16be').decode(bytes).replace(/\0+$/, '').trim();
    return new TextDecoder('utf-8').decode(bytes).replace(/\0+$/, '').trim();
  } catch {
    return '';
  }
}

function findTerminator(bytes: Uint8Array, start: number, encoding: number): number {
  if (encoding === 1 || encoding === 2) {
    for (let i = start; i + 1 < bytes.length; i += 2) {
      if (bytes[i] === 0 && bytes[i + 1] === 0) return i;
    }
    return bytes.length;
  }
  for (let i = start; i < bytes.length; i++) {
    if (bytes[i] === 0) return i;
  }
  return bytes.length;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function parseId3v2Tags(blob: Blob): Promise<ParsedTags> {
  const result: ParsedTags = {};
  try {
    // Read first 2MB max for header + cover art
    const slice = blob.slice(0, Math.min(blob.size, 2 * 1024 * 1024));
    const buffer = await slice.arrayBuffer();
    if (buffer.byteLength < 10) return result;
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);

    // Check 'ID3' header
    if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
      return result;
    }

    const majorVersion = bytes[3];
    if (majorVersion !== 3 && majorVersion !== 4) return result;

    const tagSize = readSynchsafeInt(view, 6);
    const limit = Math.min(10 + tagSize, buffer.byteLength);
    let offset = 10;

    // Skip extended header if present
    const flags = bytes[5];
    if ((flags & 0x40) !== 0 && offset + 4 <= limit) {
      const extSize = majorVersion === 4 ? readSynchsafeInt(view, offset) : view.getUint32(offset);
      offset += majorVersion === 4 ? extSize : extSize + 4;
    }

    while (offset + 10 <= limit) {
      const frameId = String.fromCharCode(
        bytes[offset],
        bytes[offset + 1],
        bytes[offset + 2],
        bytes[offset + 3],
      );
      if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

      const frameSize =
        majorVersion === 4 ? readSynchsafeInt(view, offset + 4) : view.getUint32(offset + 4);
      if (frameSize <= 0 || offset + 10 + frameSize > buffer.byteLength) break;

      const payload = bytes.subarray(offset + 10, offset + 10 + frameSize);
      const encoding = payload[0];

      if (frameId === 'TIT2') {
        result.title = decodeText(payload.subarray(1), encoding) || result.title;
      } else if (frameId === 'TPE1') {
        result.artist = decodeText(payload.subarray(1), encoding) || result.artist;
      } else if (frameId === 'TALB') {
        result.album = decodeText(payload.subarray(1), encoding) || result.album;
      } else if (frameId === 'USLT' && payload.length > 5) {
        const descStart = 4; // encoding (1) + language (3)
        const term = findTerminator(payload, descStart, encoding);
        const step = encoding === 1 || encoding === 2 ? 2 : 1;
        const lyricsBytes = payload.subarray(Math.min(term + step, payload.length));
        const lyrics = decodeText(lyricsBytes, encoding);
        if (lyrics) result.embeddedLyrics = lyrics;
      } else if (frameId === 'APIC' && !result.artworkDataUrl && payload.length > 16) {
        const mimeEnd = findTerminator(payload, 1, 0);
        const mime = decodeText(payload.subarray(1, mimeEnd), 0) || 'image/jpeg';
        const descStart = mimeEnd + 2; // null + picture type
        if (descStart < payload.length) {
          const descEnd = findTerminator(payload, descStart, encoding);
          const step = encoding === 1 || encoding === 2 ? 2 : 1;
          const imgStart = descEnd + step;
          if (imgStart < payload.length && payload.length - imgStart < 1.8 * 1024 * 1024) {
            const imgBytes = payload.subarray(imgStart);
            const safeMime = mime.startsWith('image/') ? mime : 'image/jpeg';
            result.artworkDataUrl = `data:${safeMime};base64,${bytesToBase64(imgBytes)}`;
          }
        }
      }

      offset += 10 + frameSize;
    }
  } catch {
    // Graceful fallback to filename metadata
  }
  return result;
}

export function inferFromFileName(fileName: string): {title: string; artist: string} {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '').replace(/_/g, ' ').trim();
  const dashSplit = withoutExt.split(/\s+[-–—]\s+/);
  if (dashSplit.length >= 2) {
    return {
      artist: dashSplit[0].trim() || 'Unknown Artist',
      title: dashSplit.slice(1).join(' - ').trim() || withoutExt,
    };
  }
  return {
    title: withoutExt || 'Untitled Track',
    artist: 'Unknown Artist',
  };
}

export function probeAudioDuration(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    audio.preload = 'metadata';
    const cleanup = () => {
      audio.src = '';
      URL.revokeObjectURL(url);
    };
    const timer = window.setTimeout(() => {
      cleanup();
      resolve(0);
    }, 5000);
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      cleanup();
      resolve(dur);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      resolve(0);
    };
    audio.src = url;
  });
}

export async function buildTrackFromFile(
  file: File | Blob,
  options: {
    fileName: string;
    folder?: string;
    source: Track['source'];
    sourceUrl?: string;
    overrideTitle?: string;
    overrideArtist?: string;
    overrideAlbum?: string;
  },
): Promise<Track> {
  const [tags, duration] = await Promise.all([parseId3v2Tags(file), probeAudioDuration(file)]);
  const inferred = inferFromFileName(options.fileName);

  return {
    id: generateId('trk'),
    title: options.overrideTitle || tags.title || inferred.title,
    artist: options.overrideArtist || tags.artist || inferred.artist,
    album: options.overrideAlbum || tags.album || (options.source === 'download' ? 'Downloads' : 'Local Library'),
    duration,
    fileName: options.fileName,
    fileSize: file.size,
    mimeType: file.type || 'audio/mpeg',
    folder: options.folder || (options.source === 'download' ? 'Downloads' : 'Device Storage'),
    source: options.source,
    sourceUrl: options.sourceUrl,
    artworkDataUrl: tags.artworkDataUrl,
    embeddedLyrics: tags.embeddedLyrics,
    dateAdded: Date.now(),
    playCount: 0,
    isFavourite: false,
  };
}
