export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 100 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return 'Late night listening';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 21) return 'Good evening';
  return 'Good night';
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(16, 185, 129, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getReadableContrast(hex: string): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return '#04130d';
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? '#07090c' : '#f8fafc';
}

export function validateDownloadUrl(raw: string): {ok: true; url: URL} | {ok: false; error: string} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {ok: false, error: 'Enter a direct HTTPS audio URL.'};
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {ok: false, error: 'That URL format is invalid.'};
  }
  if (parsed.protocol !== 'https:') {
    return {ok: false, error: 'Only secure HTTPS URLs are permitted for authorized downloads.'};
  }
  const host = parsed.hostname.toLowerCase();
  if (host.includes('spotify.com') || host.includes('spotify.link') || host.includes('open.spotify')) {
    return {
      ok: false,
      error: 'AURA MUSIC does not support streaming platform links. Use an authorized direct audio URL.',
    };
  }
  return {ok: true, url: parsed};
}

export function inferFileNameFromUrl(url: URL): string {
  const last = decodeURIComponent(url.pathname.split('/').filter(Boolean).pop() || 'audio-track.mp3');
  const sanitized = last.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_').trim();
  if (/\.(mp3|wav|flac|aac|m4a|ogg|opus|weba|webm)$/i.test(sanitized)) {
    return sanitized;
  }
  return `${sanitized || 'audio-track'}.mp3`;
}

export function formatRelativeDate(timestamp?: number): string {
  if (!timestamp) return 'Never';
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
}
