import type { PlayEvent } from '../types';

const DEFAULT_DURATION_MS = 210_000;

interface RawYouTubeTakeoutItem {
  header?: string;
  title?: string;
  titleUrl?: string;
  subtitles?: { name?: string; url?: string }[];
  time?: string;
}

export function isYouTubeMusicTakeout(data: unknown): data is RawYouTubeTakeoutItem[] {
  if (!Array.isArray(data) || data.length === 0) return false;
  return data.slice(0, 40).some(
    (item) =>
      item &&
      typeof item === 'object' &&
      'title' in item &&
      'time' in item &&
      ((item as RawYouTubeTakeoutItem).header === 'YouTube Music' ||
        ((item as RawYouTubeTakeoutItem).titleUrl ?? '').includes('music.youtube.com'))
  );
}

export function parseYouTubeMusicTakeout(data: unknown): PlayEvent[] {
  if (!Array.isArray(data)) return [];
  const events: PlayEvent[] = [];

  for (let i = 0; i < data.length; i++) {
    const row = data[i] as RawYouTubeTakeoutItem | null;
    if (!row || typeof row !== 'object') continue;

    const isMusic =
      row.header === 'YouTube Music' || (row.titleUrl ?? '').includes('music.youtube.com');
    if (!isMusic) continue;

    if (typeof row.time !== 'string' || typeof row.title !== 'string') continue;
    const ts = Date.parse(row.time);
    if (!Number.isFinite(ts)) continue;

    // Strip Google Takeout's leading "Watched " prefix
    const rawTrack = row.title.replace(/^Watched\s+/i, '').trim();
    if (!rawTrack || rawTrack.startsWith('http')) continue;

    const rawArtist = row.subtitles?.[0]?.name ?? '';
    // Strip YouTube auto-generated " - Topic" channel suffix
    const artist = rawArtist.replace(/\s*-\s*Topic$/i, '').trim();
    if (!artist) continue;

    events.push({
      ts,
      msPlayed: DEFAULT_DURATION_MS,
      track: rawTrack,
      artist,
      source: 'youtube-music',
      uri: row.titleUrl,
    });
  }

  return events;
}
