import { VideoItem } from '../types/youtube';

const SHORT_HASHTAG_RE = /(?:^|\s)#(?:shorts?|youtubeshorts?|ytshorts?|verticalvideo)(?:\b|$)/i;

/**
 * Parses an ISO 8601 duration string (e.g. PT1H12M34S, PT45S, P1DT2H) into seconds.
 */
export function parseIsoDuration(iso?: string): number {
  if (!iso) return 0;
  const match = iso.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!match) return 0;
  const days = Number(match[1] || 0);
  const hours = Number(match[2] || 0);
  const minutes = Number(match[3] || 0);
  const seconds = Number(match[4] || 0);
  return days * 86400 + hours * 3600 + minutes * 60 + seconds;
}

export function formatDuration(totalSeconds: number, liveBroadcastContent?: string): string {
  if (liveBroadcastContent === 'live') return 'LIVE';
  if (liveBroadcastContent === 'upcoming') return 'UPCOMING';
  if (!totalSeconds || totalSeconds <= 0) return '—';

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatCompactNumber(value?: number): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '0';
  if (value < 1000) return String(value);
  if (value < 1_000_000) {
    const k = value / 1000;
    return `${k >= 100 ? Math.round(k) : Number(k.toFixed(1))}K`;
  }
  if (value < 1_000_000_000) {
    const m = value / 1_000_000;
    return `${m >= 100 ? Math.round(m) : Number(m.toFixed(1))}M`;
  }
  const b = value / 1_000_000_000;
  return `${Number(b.toFixed(1))}B`;
}

export function formatRelativeDate(isoDate?: string): string {
  if (!isoDate) return '';
  const time = new Date(isoDate).getTime();
  if (Number.isNaN(time)) return '';

  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSec < 60) return 'Just now';

  const minutes = Math.floor(diffSec / 60);
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'min' : 'mins'} ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ${days === 1 ? 'day' : 'days'} ago`;

  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months} ${months === 1 ? 'month' : 'months'} ago`;

  const years = Math.floor(days / 365);
  return `${years} ${years === 1 ? 'year' : 'years'} ago`;
}

export function formatFullDate(isoDate?: string): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function isShortVideo(
  video: Pick<VideoItem, 'durationSeconds' | 'title' | 'description' | 'liveBroadcastContent'>,
  cutoffSeconds: number,
  filterHashtags: boolean
): boolean {
  // Never falsely label live streams or upcoming premieres as Shorts
  if (video.liveBroadcastContent === 'live' || video.liveBroadcastContent === 'upcoming') {
    return false;
  }

  // Primary check: exact duration below or equal to cutoff
  if (video.durationSeconds > 0 && video.durationSeconds <= cutoffSeconds) {
    return true;
  }

  // Secondary check: explicit Shorts hashtags on short-ish videos (<= 190s)
  if (filterHashtags && (video.durationSeconds === 0 || video.durationSeconds <= 190)) {
    const combined = `${video.title} ${video.description.slice(0, 260)}`;
    if (SHORT_HASHTAG_RE.test(combined)) {
      return true;
    }
  }

  return false;
}

export function formatCutoffLabel(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.round(seconds / 60);
  return `${mins} min`;
}

export function parseTimestampToSeconds(stamp: string): number {
  const parts = stamp.split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const words = trimmed.split(/\s+/);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}
