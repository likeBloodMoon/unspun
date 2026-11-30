import { unzipSync, strFromU8 } from 'fflate';
import { isSpotifyExtendedPayload, parseSpotifyExtended } from '../adapters/spotifyExtended';
import { isSpotifyAccountPayload, parseSpotifyAccount } from '../adapters/spotifyAccount';
import { isLastFmCsv, parseCsvRows, parseLastFmCsv } from '../adapters/lastfmCsv';
import { isAppleMusicCsv, parseAppleMusicCsv } from '../adapters/appleMusicCsv';
import {
  isListenBrainzPayload,
  parseListenBrainzJsonl,
  parseListenBrainzRecords,
} from '../adapters/listenbrainzFile';
import { isYouTubeMusicTakeout, parseYouTubeMusicTakeout } from '../adapters/youtubeMusicJson';
import { dedupePlayEvents } from '../engine/dedupe';
import { getAvailableYears } from '../engine/stats';
import type { DataSource, IngestSummary, IngestWorkerMessage, PlayEvent } from '../types';

export interface IngestRawFile {
  name: string;
  buffer: ArrayBuffer;
}

const SUPPORTED_EXT = /\.(json|jsonl|ndjson|csv)$/i;

export function ingestBuffers(
  files: IngestRawFile[],
  onProgress?: (stage: string, percent: number, filesProcessed: number, totalFiles: number) => void
): IngestSummary {
  const allEvents: PlayEvent[] = [];
  let podcastCount = 0;
  const ignoredFiles: string[] = [];
  const detectedSources = new Set<DataSource>();

  const payloads: { name: string; bytes: Uint8Array }[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const lower = file.name.toLowerCase();
    const u8 = new Uint8Array(file.buffer);

    if (lower.endsWith('.zip')) {
      onProgress?.(`Unpacking ${file.name}…`, 15, i, files.length);
      let unzipped: Record<string, Uint8Array>;
      try {
        unzipped = unzipSync(u8, {
          filter: (entry) =>
            !entry.name.startsWith('__MACOSX/') && SUPPORTED_EXT.test(entry.name),
        });
      } catch {
        throw new Error(
          `Could not decompress "${file.name}". The ZIP archive appears corrupted or unsupported.`
        );
      }

      const entries = Object.entries(unzipped);
      if (entries.length === 0) {
        ignoredFiles.push(file.name);
      }
      for (const [entryName, entryBytes] of entries) {
        payloads.push({ name: entryName, bytes: entryBytes });
      }
    } else if (SUPPORTED_EXT.test(lower)) {
      payloads.push({ name: file.name, bytes: u8 });
    } else {
      ignoredFiles.push(file.name);
    }
  }

  if (payloads.length === 0) {
    throw new Error(
      'No supported history files found. Drop a Spotify ZIP/JSON, Apple Music CSV, Last.fm CSV, ListenBrainz JSON/JSONL, or YouTube Music Takeout JSON.'
    );
  }

  for (let i = 0; i < payloads.length; i++) {
    const item = payloads[i];
    const lower = item.name.toLowerCase();
    const pct = 25 + Math.round(((i + 1) / payloads.length) * 62);
    onProgress?.(
      `Parsing ${item.name.split('/').pop() ?? item.name}…`,
      pct,
      i + 1,
      payloads.length
    );

    const text = strFromU8(item.bytes);

    if (lower.endsWith('.csv')) {
      const rows = parseCsvRows(text);
      if (isAppleMusicCsv(rows)) {
        const evs = parseAppleMusicCsv(rows);
        if (evs.length > 0) {
          allEvents.push(...evs);
          detectedSources.add('apple-music');
        } else {
          ignoredFiles.push(item.name);
        }
      } else if (isLastFmCsv(rows)) {
        const evs = parseLastFmCsv(rows);
        if (evs.length > 0) {
          allEvents.push(...evs);
          detectedSources.add('lastfm-csv');
        } else {
          ignoredFiles.push(item.name);
        }
      } else {
        ignoredFiles.push(item.name);
      }
      continue;
    }

    if (lower.endsWith('.jsonl') || lower.endsWith('.ndjson')) {
      const evs = parseListenBrainzJsonl(text);
      if (evs.length > 0) {
        allEvents.push(...evs);
        detectedSources.add('listenbrainz');
      } else {
        ignoredFiles.push(item.name);
      }
      continue;
    }

    // Standard JSON (Spotify Extended, Spotify Account, ListenBrainz JSON, YouTube Music Takeout)
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      // Fallback: some ListenBrainz dumps use .json extension for JSONL
      const jsonlEvs = parseListenBrainzJsonl(text);
      if (jsonlEvs.length > 0) {
        allEvents.push(...jsonlEvs);
        detectedSources.add('listenbrainz');
      } else {
        ignoredFiles.push(item.name);
      }
      continue;
    }

    if (isSpotifyExtendedPayload(parsed)) {
      const res = parseSpotifyExtended(parsed);
      if (res.events.length > 0 || res.podcastCount > 0) {
        allEvents.push(...res.events);
        podcastCount += res.podcastCount;
        detectedSources.add('spotify-extended');
      } else {
        ignoredFiles.push(item.name);
      }
    } else if (isSpotifyAccountPayload(parsed)) {
      const res = parseSpotifyAccount(parsed);
      if (res.events.length > 0) {
        allEvents.push(...res.events);
        detectedSources.add('spotify-account');
      } else {
        ignoredFiles.push(item.name);
      }
    } else if (isListenBrainzPayload(parsed)) {
      const evs = parseListenBrainzRecords(parsed as unknown[]);
      if (evs.length > 0) {
        allEvents.push(...evs);
        detectedSources.add('listenbrainz');
      } else {
        ignoredFiles.push(item.name);
      }
    } else if (isYouTubeMusicTakeout(parsed)) {
      const evs = parseYouTubeMusicTakeout(parsed);
      if (evs.length > 0) {
        allEvents.push(...evs);
        detectedSources.add('youtube-music');
      } else {
        ignoredFiles.push(item.name);
      }
    } else {
      ignoredFiles.push(item.name);
    }
  }

  if (allEvents.length === 0) {
    throw new Error(
      'Found files, but none contained playable music history. Supported: Spotify ZIP/JSON, Apple Music CSV, Last.fm CSV, ListenBrainz JSON/JSONL, and YouTube Music Takeout JSON.'
    );
  }

  onProgress?.('Deduplicating & stitching timeline…', 94, payloads.length, payloads.length);
  const { events: deduped } =
    detectedSources.size > 1 || files.length > 1
      ? dedupePlayEvents(allEvents)
      : { events: allEvents.sort((a, b) => a.ts - b.ts) };

  const shortPlayCount = deduped.filter((e) => e.msPlayed < 30_000).length;
  const hasSkipTelemetry =
    detectedSources.has('spotify-extended') || detectedSources.has('apple-music');

  const sourcesArr = Array.from(detectedSources);
  const liveSourceLabel =
    sourcesArr.length > 1
      ? `Stitched Library (${sourcesArr.length} sources)`
      : sourcesArr[0] === 'apple-music'
      ? 'Apple Music Archive'
      : sourcesArr[0] === 'youtube-music'
      ? 'YouTube Music Takeout'
      : sourcesArr[0] === 'lastfm-csv'
      ? 'Last.fm CSV Export'
      : sourcesArr[0] === 'listenbrainz'
      ? 'ListenBrainz Dump'
      : undefined;

  return {
    events: deduped,
    podcastCount,
    shortPlayCount,
    ignoredFiles,
    detectedSources: sourcesArr,
    hasSkipTelemetry,
    yearsAvailable: getAvailableYears(deduped),
    isDemo: false,
    liveSourceLabel,
  };
}

// Web Worker message handler (guarded so `ingestBuffers` can also be imported in Vitest)
const isWorkerContext =
  typeof self !== 'undefined' &&
  typeof (self as unknown as DedicatedWorkerGlobalScope).postMessage === 'function' &&
  typeof window === 'undefined';

if (isWorkerContext) {
  const ctx = self as unknown as DedicatedWorkerGlobalScope;
  ctx.onmessage = (event: MessageEvent<{ files: IngestRawFile[] }>) => {
    try {
      const summary = ingestBuffers(event.data.files, (stage, percent, filesProcessed, totalFiles) => {
        const msg: IngestWorkerMessage = {
          type: 'progress',
          stage,
          percent,
          filesProcessed,
          totalFiles,
        };
        ctx.postMessage(msg);
      });
      const resultMsg: IngestWorkerMessage = { type: 'result', summary };
      ctx.postMessage(resultMsg);
    } catch (err) {
      const errMsg: IngestWorkerMessage = {
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to process archive.',
      };
      ctx.postMessage(errMsg);
    }
  };
}
