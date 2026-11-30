import type { PlayEvent } from '../types';

const DEFAULT_DURATION_MS = 210_000;

/**
 * Lightweight RFC-4180 CSV parser that handles quoted commas and escaped quotes.
 */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((c) => c.trim().length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      if (row.some((c) => c.trim().length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim().length > 0)) rows.push(row);
  }
  return rows;
}

export function isLastFmCsv(rows: string[][]): boolean {
  if (rows.length === 0) return false;
  const first = rows[0].map((c) => c.trim().toLowerCase());
  // Headered format: artist, album, track, date / uts
  if (
    first.includes('artist') &&
    (first.includes('track') || first.includes('song')) &&
    (first.includes('date') || first.includes('uts') || first.includes('utc_time'))
  ) {
    return true;
  }
  // Headerless standard 4-column benjaminbenben Last.fm export: Artist, Album, Track, "14 May 2024 19:22"
  if (first.length === 4 && Number.isFinite(Date.parse(rows[0][3]))) {
    return true;
  }
  return false;
}

export function parseLastFmCsv(rows: string[][]): PlayEvent[] {
  if (rows.length === 0) return [];
  const header = rows[0].map((c) => c.trim().toLowerCase());
  const hasHeader =
    header.includes('artist') && (header.includes('track') || header.includes('song'));

  let artistIdx = 0;
  let albumIdx = 1;
  let trackIdx = 2;
  let dateIdx = 3;
  let utsIdx = -1;

  if (hasHeader) {
    artistIdx = header.findIndex((h) => h === 'artist' || h === 'artist_name');
    albumIdx = header.findIndex((h) => h === 'album' || h === 'album_name');
    trackIdx = header.findIndex((h) => h === 'track' || h === 'song' || h === 'track_name');
    utsIdx = header.findIndex((h) => h === 'uts' || h === 'timestamp');
    dateIdx = header.findIndex((h) => h === 'date' || h === 'utc_time' || h === 'datetime');
  }

  const events: PlayEvent[] = [];
  const startRow = hasHeader ? 1 : 0;

  for (let i = startRow; i < rows.length; i++) {
    const r = rows[i];
    const artist = (r[artistIdx] ?? '').trim();
    const track = (r[trackIdx] ?? '').trim();
    if (!artist || !track) continue;

    let ts = NaN;
    if (utsIdx >= 0 && r[utsIdx]) {
      const n = Number(r[utsIdx].trim());
      if (Number.isFinite(n) && n > 0) ts = n > 1e12 ? n : n * 1000;
    }
    if (!Number.isFinite(ts) && dateIdx >= 0 && r[dateIdx]) {
      ts = Date.parse(r[dateIdx].trim());
    }
    if (!Number.isFinite(ts)) continue;

    const album = albumIdx >= 0 ? (r[albumIdx] ?? '').trim() : '';
    events.push({
      ts,
      msPlayed: DEFAULT_DURATION_MS,
      track,
      artist,
      album: album || undefined,
      source: 'lastfm-csv',
    });
  }

  return events;
}
