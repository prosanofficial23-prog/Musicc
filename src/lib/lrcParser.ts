import type {LrcLine} from '../types';

const TIME_TAG_REGEX = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

export function parseLyrics(raw: string): {synced: boolean; lines: LrcLine[]} {
  const normalized = raw.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return {synced: false, lines: []};
  }

  const syncedLines: LrcLine[] = [];
  const rawLines = normalized.split('\n');

  for (const row of rawLines) {
    const matches = Array.from(row.matchAll(TIME_TAG_REGEX));
    if (matches.length === 0) continue;
    const text = row.replace(TIME_TAG_REGEX, '').trim();
    for (const match of matches) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      const fractionRaw = match[3] || '0';
      const fraction =
        fractionRaw.length === 1
          ? parseInt(fractionRaw, 10) / 10
          : fractionRaw.length === 2
            ? parseInt(fractionRaw, 10) / 100
            : parseInt(fractionRaw, 10) / 1000;
      const time = minutes * 60 + seconds + fraction;
      syncedLines.push({time, text: text || '···'});
    }
  }

  if (syncedLines.length >= 2) {
    syncedLines.sort((a, b) => a.time - b.time);
    return {synced: true, lines: syncedLines};
  }

  return {
    synced: false,
    lines: rawLines.map((text, idx) => ({time: idx, text: text.trim()})).filter((l) => l.text.length > 0),
  };
}

export function findActiveLyricIndex(lines: LrcLine[], currentTime: number): number {
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= currentTime + 0.15) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}
