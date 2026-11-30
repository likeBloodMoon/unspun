import type { PlayEvent } from '../types';

interface RawSpotifyExtendedEntry {
  ts?: string;
  ms_played?: number;
  master_metadata_track_name?: string | null;
  master_metadata_album_artist_name?: string | null;
  master_metadata_album_album_name?: string | null;
  spotify_track_uri?: string | null;
  episode_name?: string | null;
  episode_show_name?: string | null;
  audiobook_title?: string | null;
  skipped?: boolean | null;
  reason_end?: string | null;
  platform?: string | null;
}

export interface AdapterParseResult {
  events: PlayEvent[];
  podcastCount: number;
}

export function isSpotifyExtendedPayload(data: unknown): data is RawSpotifyExtendedEntry[] {
  if (!Array.isArray(data) || data.length === 0) return false;
  const sample = data.slice(0, 20);
  return sample.some(
    (item) =>
      item &&
      typeof item === 'object' &&
      ('master_metadata_track_name' in item ||
        'spotify_track_uri' in item ||
        ('ts' in item && 'ms_played' in item))
  );
}

export function parseSpotifyExtended(data: unknown): AdapterParseResult {
  if (!Array.isArray(data)) {
    return { events: [], podcastCount: 0 };
  }

  const events: PlayEvent[] = [];
  let podcastCount = 0;

  for (let i = 0; i < data.length; i++) {
    const row = data[i] as RawSpotifyExtendedEntry | null;
    if (!row || typeof row !== 'object') continue;

    // Partition podcasts and audiobooks out of music stats
    if (row.episode_name || row.episode_show_name || row.audiobook_title) {
      podcastCount++;
      continue;
    }

    const track = typeof row.master_metadata_track_name === 'string' ? row.master_metadata_track_name.trim() : '';
    const artist = typeof row.master_metadata_album_artist_name === 'string' ? row.master_metadata_album_artist_name.trim() : '';
    if (!track || !artist) continue;

    if (typeof row.ts !== 'string') continue;
    const ts = Date.parse(row.ts);
    if (!Number.isFinite(ts)) continue;

    const msPlayed = typeof row.ms_played === 'number' && Number.isFinite(row.ms_played) && row.ms_played >= 0
      ? row.ms_played
      : 0;

    // Infer skipped if explicit boolean or reason_end === 'fwdbtn' / 'backbtn'
    let skipped: boolean | undefined;
    if (typeof row.skipped === 'boolean') {
      skipped = row.skipped;
    } else if (typeof row.reason_end === 'string') {
      skipped = row.reason_end === 'fwdbtn' || row.reason_end === 'backbtn';
    }

    events.push({
      ts,
      msPlayed,
      track,
      artist,
      album: typeof row.master_metadata_album_album_name === 'string' && row.master_metadata_album_album_name.trim()
        ? row.master_metadata_album_album_name.trim()
        : undefined,
      skipped,
      platform: typeof row.platform === 'string' ? normalizePlatform(row.platform) : undefined,
      source: 'spotify-extended',
      uri: typeof row.spotify_track_uri === 'string' && row.spotify_track_uri ? row.spotify_track_uri : undefined,
    });
  }

  return { events, podcastCount };
}

function normalizePlatform(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('ios') || lower.includes('iphone') || lower.includes('ipad')) return 'ios';
  if (lower.includes('android')) return 'android';
  if (lower.includes('windows')) return 'windows';
  if (lower.includes('os x') || lower.includes('macos') || lower.includes('mac')) return 'macos';
  if (lower.includes('linux')) return 'linux';
  if (lower.includes('web')) return 'web';
  return 'other';
}
