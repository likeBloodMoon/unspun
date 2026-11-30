import type { PlayEvent } from '../types';

export function isAppleMusicCsv(rows: string[][]): boolean {
  if (rows.length < 2) return false;
  const header = rows[0].map((c) => c.trim().toLowerCase());
  return (
    (header.includes('song name') || header.includes('content name')) &&
    (header.includes('play duration milliseconds') || header.includes('event end timestamp'))
  );
}

export function parseAppleMusicCsv(rows: string[][]): PlayEvent[] {
  if (rows.length < 2) return [];
  const header = rows[0].map((c) => c.trim().toLowerCase());

  const songIdx = header.findIndex((h) => h === 'song name' || h === 'content name');
  const artistIdx = header.findIndex((h) => h === 'artist name');
  const albumIdx = header.findIndex((h) => h === 'container name' || h === 'album name');
  const msIdx = header.findIndex((h) => h === 'play duration milliseconds');
  const endTsIdx = header.findIndex((h) => h === 'event end timestamp');
  const startTsIdx = header.findIndex((h) => h === 'event start timestamp');
  const endReasonIdx = header.findIndex((h) => h === 'end reason type');

  if (songIdx < 0) return [];

  const events: PlayEvent[] = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const track = (r[songIdx] ?? '').trim();
    const artist = artistIdx >= 0 ? (r[artistIdx] ?? '').trim() : '';
    if (!track || !artist) continue;

    const tsRaw =
      (endTsIdx >= 0 ? r[endTsIdx] : '')?.trim() ||
      (startTsIdx >= 0 ? r[startTsIdx] : '')?.trim();
    if (!tsRaw) continue;
    const ts = Date.parse(tsRaw);
    if (!Number.isFinite(ts)) continue;

    const msPlayed = msIdx >= 0 ? Number((r[msIdx] ?? '').trim()) : 210_000;
    if (!Number.isFinite(msPlayed) || msPlayed < 0) continue;

    const reason = endReasonIdx >= 0 ? (r[endReasonIdx] ?? '').trim().toUpperCase() : '';
    const skipped =
      reason === 'MANUALLY_SELECTED_PLAYBACK_OF_A_DIFF_ITEM' ||
      reason === 'TRACK_SKIPPED_FORWARDS' ||
      reason === 'TRACK_SKIPPED_BACKWARDS'
        ? true
        : reason === 'NATURAL_END_OF_TRACK'
        ? false
        : undefined;

    events.push({
      ts,
      msPlayed,
      track,
      artist,
      album: albumIdx >= 0 ? (r[albumIdx] ?? '').trim() || undefined : undefined,
      skipped,
      source: 'apple-music',
    });
  }

  return events;
}
