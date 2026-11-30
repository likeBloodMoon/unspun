import type { PlayEvent } from '../types';

const DEFAULT_DURATION_MS = 210_000;

interface RawListenBrainzRecord {
  listened_at?: number;
  track_metadata?: {
    track_name?: string;
    artist_name?: string;
    release_name?: string;
    additional_info?: {
      duration_ms?: number;
      duration?: number;
      spotify_id?: string;
    };
  };
}

export function isListenBrainzPayload(data: unknown): boolean {
  if (!Array.isArray(data) || data.length === 0) return false;
  return data.slice(0, 15).some(
    (item) =>
      item &&
      typeof item === 'object' &&
      'listened_at' in item &&
      'track_metadata' in item
  );
}

export function parseListenBrainzRecords(records: unknown[]): PlayEvent[] {
  const events: PlayEvent[] = [];
  for (let i = 0; i < records.length; i++) {
    const row = records[i] as RawListenBrainzRecord | null;
    if (!row || typeof row !== 'object') continue;
    if (typeof row.listened_at !== 'number' || !Number.isFinite(row.listened_at)) continue;

    const meta = row.track_metadata;
    const track = meta?.track_name?.trim();
    const artist = meta?.artist_name?.trim();
    if (!track || !artist) continue;

    const info = meta?.additional_info;
    const msPlayed =
      typeof info?.duration_ms === 'number' && info.duration_ms > 0
        ? info.duration_ms
        : typeof info?.duration === 'number' && info.duration > 0
        ? info.duration * 1000
        : DEFAULT_DURATION_MS;

    events.push({
      ts: row.listened_at > 1e12 ? row.listened_at : row.listened_at * 1000,
      msPlayed,
      track,
      artist,
      album: meta?.release_name?.trim() || undefined,
      source: 'listenbrainz',
      uri: info?.spotify_id,
    });
  }
  return events;
}

/**
 * Parses ListenBrainz NDJSON / JSONL dump files (one JSON object per line).
 */
export function parseListenBrainzJsonl(text: string): PlayEvent[] {
  const lines = text.split(/\r?\n/);
  const parsed: unknown[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || !line.startsWith('{')) continue;
    try {
      parsed.push(JSON.parse(line));
    } catch {
      // Skip malformed line
    }
  }
  if (!isListenBrainzPayload(parsed)) return [];
  return parseListenBrainzRecords(parsed);
}
