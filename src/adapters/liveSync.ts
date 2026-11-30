import { getAvailableYears } from '../engine/stats';
import type { IngestSummary, PlayEvent } from '../types';

const LS_LASTFM_KEY = 'unspun_lastfm_api_key';
const DEFAULT_DURATION_MS = 210_000; // 3m30s fallback when scrobbler omits track length

export function getSavedLastFmApiKey(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(LS_LASTFM_KEY) ?? '';
}

export function saveLastFmApiKey(key: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = key.trim();
  if (trimmed) localStorage.setItem(LS_LASTFM_KEY, trimmed);
  else localStorage.removeItem(LS_LASTFM_KEY);
}

interface ListenBrainzItem {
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

interface ListenBrainzResponse {
  payload?: {
    count?: number;
    listens?: ListenBrainzItem[];
  };
}

export interface LiveSyncOptions {
  maxListens?: number;
  signal?: AbortSignal;
  onProgress?: (stage: string, percent: number, fetchedCount: number) => void;
}

/**
 * Fetches real timestamped listening history directly from ListenBrainz's public CORS API.
 * Requires ZERO API keys and ZERO OAuth setup!
 */
export async function fetchListenBrainzHistory(
  rawUsername: string,
  options: LiveSyncOptions = {}
): Promise<IngestSummary> {
  const username = rawUsername.trim();
  if (!username) {
    throw new Error('Enter a ListenBrainz username to sync.');
  }

  const maxListens = options.maxListens ?? 2500;
  const pageSize = 100;
  const maxPages = Math.ceil(maxListens / pageSize);

  const events: PlayEvent[] = [];
  let maxTs: number | undefined;

  for (let page = 0; page < maxPages; page++) {
    if (options.signal?.aborted) break;

    const url = new URL(
      `https://api.listenbrainz.org/1/user/${encodeURIComponent(username)}/listens`
    );
    url.searchParams.set('count', String(pageSize));
    if (maxTs !== undefined) {
      url.searchParams.set('max_ts', String(maxTs));
    }

    const pct = Math.min(92, Math.round(((page + 0.5) / maxPages) * 90) + 5);
    options.onProgress?.(
      `Syncing ListenBrainz (@${username}) · ${events.length.toLocaleString('en-US')} plays…`,
      pct,
      events.length
    );

    const res = await fetch(url.toString(), { signal: options.signal });
    if (res.status === 404) {
      throw new Error(`ListenBrainz user "${username}" was not found. Double-check the spelling.`);
    }
    if (!res.ok) {
      if (events.length > 0) break;
      throw new Error(`ListenBrainz API error (${res.status}). Please try again in a moment.`);
    }

    const data = (await res.json()) as ListenBrainzResponse;
    const listens = data.payload?.listens ?? [];
    if (listens.length === 0) break;

    let oldestInPage = Number.POSITIVE_INFINITY;
    for (const item of listens) {
      if (typeof item.listened_at !== 'number') continue;
      if (item.listened_at < oldestInPage) oldestInPage = item.listened_at;

      const meta = item.track_metadata;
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
        ts: item.listened_at * 1000,
        msPlayed,
        track,
        artist,
        album: meta?.release_name?.trim() || undefined,
        source: 'listenbrainz',
        uri: info?.spotify_id,
      });
    }

    if (listens.length < pageSize || !Number.isFinite(oldestInPage)) {
      break;
    }
    maxTs = oldestInPage;
  }

  if (events.length === 0) {
    throw new Error(`No listens found on ListenBrainz for "${username}".`);
  }

  events.sort((a, b) => a.ts - b.ts);
  options.onProgress?.('Crunching your ListenBrainz recap…', 98, events.length);

  return {
    events,
    podcastCount: 0,
    shortPlayCount: 0,
    ignoredFiles: [],
    detectedSources: ['listenbrainz'],
    hasSkipTelemetry: false,
    yearsAvailable: getAvailableYears(events),
    isDemo: false,
    liveSourceLabel: `ListenBrainz (@${username})`,
  };
}

interface LastFmTrack {
  name?: string;
  artist?: { '#text'?: string };
  album?: { '#text'?: string };
  date?: { uts?: string };
  '@attr'?: { nowplaying?: string };
}

interface LastFmResponse {
  error?: number;
  message?: string;
  recenttracks?: {
    track?: LastFmTrack[];
    '@attr'?: { totalPages?: string; page?: string };
  };
}

/**
 * Fetches real timestamped scrobbles from Last.fm public API using the user's username & free API key.
 */
export async function fetchLastFmHistory(
  rawUsername: string,
  rawApiKey: string,
  options: LiveSyncOptions = {}
): Promise<IngestSummary> {
  const username = rawUsername.trim();
  const apiKey = rawApiKey.trim();
  if (!username) throw new Error('Enter a Last.fm username.');
  if (!apiKey) throw new Error('Enter a free Last.fm API key (instant at last.fm/api/account/create).');

  saveLastFmApiKey(apiKey);

  const maxListens = options.maxListens ?? 2400;
  const limit = 200;
  const maxPages = Math.ceil(maxListens / limit);

  const events: PlayEvent[] = [];
  let totalPages = maxPages;

  for (let page = 1; page <= Math.min(maxPages, totalPages); page++) {
    if (options.signal?.aborted) break;

    const url = new URL('https://ws.audioscrobbler.com/2.0/');
    url.searchParams.set('method', 'user.getrecenttracks');
    url.searchParams.set('user', username);
    url.searchParams.set('api_key', apiKey);
    url.searchParams.set('format', 'json');
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('page', String(page));

    const pct = Math.min(92, Math.round((page / Math.min(maxPages, totalPages)) * 88) + 6);
    options.onProgress?.(
      `Syncing Last.fm (@${username}) · ${events.length.toLocaleString('en-US')} scrobbles…`,
      pct,
      events.length
    );

    const res = await fetch(url.toString(), { signal: options.signal });
    const data = (await res.json()) as LastFmResponse;

    if (data.error) {
      if (events.length > 0) break;
      throw new Error(`Last.fm error: ${data.message ?? `code ${data.error}`}`);
    }

    const attrTotal = Number(data.recenttracks?.['@attr']?.totalPages ?? '1');
    if (Number.isFinite(attrTotal) && attrTotal > 0) {
      totalPages = attrTotal;
    }

    const tracks = data.recenttracks?.track ?? [];
    if (tracks.length === 0) break;

    for (const t of tracks) {
      if (t['@attr']?.nowplaying === 'true') continue;
      const uts = Number(t.date?.uts ?? '');
      const track = t.name?.trim();
      const artist = t.artist?.['#text']?.trim();
      if (!Number.isFinite(uts) || uts <= 0 || !track || !artist) continue;

      events.push({
        ts: uts * 1000,
        msPlayed: DEFAULT_DURATION_MS,
        track,
        artist,
        album: t.album?.['#text']?.trim() || undefined,
        source: 'lastfm-csv',
      });
    }
  }

  if (events.length === 0) {
    throw new Error(`No scrobbles found on Last.fm for "${username}".`);
  }

  events.sort((a, b) => a.ts - b.ts);
  options.onProgress?.('Crunching your Last.fm recap…', 98, events.length);

  return {
    events,
    podcastCount: 0,
    shortPlayCount: 0,
    ignoredFiles: [],
    detectedSources: ['lastfm-csv'],
    hasSkipTelemetry: false,
    yearsAvailable: getAvailableYears(events),
    isDemo: false,
    liveSourceLabel: `Last.fm (@${username})`,
  };
}
