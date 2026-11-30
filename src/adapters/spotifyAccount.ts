import type { PlayEvent } from '../types';
import type { AdapterParseResult } from './spotifyExtended';

interface RawSpotifyAccountEntry {
  endTime?: string;
  artistName?: string;
  trackName?: string;
  msPlayed?: number;
}

export function isSpotifyAccountPayload(data: unknown): data is RawSpotifyAccountEntry[] {
  if (!Array.isArray(data) || data.length === 0) return false;
  const sample = data.slice(0, 20);
  return sample.some(
    (item) =>
      item &&
      typeof item === 'object' &&
      'endTime' in item &&
      'artistName' in item &&
      'trackName' in item
  );
}

/**
 * Spotify 1-Year Account Data logs `endTime` in UTC as `"YYYY-MM-DD HH:MM"`.
 */
export function parseAccountEndTimeUtc(endTime: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(endTime.trim());
  if (!match) {
    return Date.parse(endTime);
  }
  const [, y, mo, d, h, mi, s] = match;
  return Date.UTC(
    Number(y),
    Number(mo) - 1,
    Number(d),
    Number(h),
    Number(mi),
    s ? Number(s) : 0
  );
}

export function parseSpotifyAccount(data: unknown): AdapterParseResult {
  if (!Array.isArray(data)) {
    return { events: [], podcastCount: 0 };
  }

  const events: PlayEvent[] = [];

  for (let i = 0; i < data.length; i++) {
    const row = data[i] as RawSpotifyAccountEntry | null;
    if (!row || typeof row !== 'object') continue;

    const track = typeof row.trackName === 'string' ? row.trackName.trim() : '';
    const artist = typeof row.artistName === 'string' ? row.artistName.trim() : '';
    if (!track || !artist) continue;

    if (typeof row.endTime !== 'string') continue;
    const ts = parseAccountEndTimeUtc(row.endTime);
    if (!Number.isFinite(ts)) continue;

    const msPlayed = typeof row.msPlayed === 'number' && Number.isFinite(row.msPlayed) && row.msPlayed >= 0
      ? row.msPlayed
      : 0;

    events.push({
      ts,
      msPlayed,
      track,
      artist,
      source: 'spotify-account',
    });
  }

  return { events, podcastCount: 0 };
}
