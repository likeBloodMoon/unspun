import { unzipSync, strFromU8 } from 'fflate';
import { isSpotifyExtendedPayload, parseSpotifyExtended } from '../adapters/spotifyExtended';
import { isSpotifyAccountPayload, parseSpotifyAccount } from '../adapters/spotifyAccount';
import { getAvailableYears } from '../engine/stats';
import type { DataSource, IngestSummary, IngestWorkerMessage, PlayEvent } from '../types';

export interface IngestRawFile {
  name: string;
  buffer: ArrayBuffer;
}

export function ingestBuffers(
  files: IngestRawFile[],
  onProgress?: (stage: string, percent: number, filesProcessed: number, totalFiles: number) => void
): IngestSummary {
  const allEvents: PlayEvent[] = [];
  let podcastCount = 0;
  const ignoredFiles: string[] = [];
  const detectedSources = new Set<DataSource>();

  const jsonPayloads: { name: string; bytes: Uint8Array }[] = [];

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
            !entry.name.startsWith('__MACOSX/') &&
            entry.name.toLowerCase().endsWith('.json'),
        });
      } catch {
        throw new Error(`Could not decompress "${file.name}". The ZIP archive appears corrupted or unsupported.`);
      }

      const entries = Object.entries(unzipped);
      if (entries.length === 0) {
        ignoredFiles.push(file.name);
      }
      for (const [entryName, entryBytes] of entries) {
        jsonPayloads.push({ name: entryName, bytes: entryBytes });
      }
    } else if (lower.endsWith('.json')) {
      jsonPayloads.push({ name: file.name, bytes: u8 });
    } else {
      ignoredFiles.push(file.name);
    }
  }

  if (jsonPayloads.length === 0) {
    throw new Error(
      'No Spotify JSON history files found. Upload your Spotify Extended Streaming History ZIP, 1-Year Account Data ZIP, or Streaming_History_Audio_*.json files.'
    );
  }

  for (let i = 0; i < jsonPayloads.length; i++) {
    const item = jsonPayloads[i];
    const pct = 25 + Math.round(((i + 1) / jsonPayloads.length) * 65);
    onProgress?.(`Parsing ${item.name.split('/').pop() ?? item.name}…`, pct, i + 1, jsonPayloads.length);

    let parsed: unknown;
    try {
      const text = strFromU8(item.bytes);
      parsed = JSON.parse(text);
    } catch {
      ignoredFiles.push(item.name);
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
    } else {
      ignoredFiles.push(item.name);
    }
  }

  if (allEvents.length === 0) {
    throw new Error(
      'Found JSON files, but none contained playable Spotify music streams. Make sure you uploaded Streaming_History_Audio_*.json or StreamingHistory_music_*.json.'
    );
  }

  onProgress?.('Crunching listening timeline…', 95, jsonPayloads.length, jsonPayloads.length);
  allEvents.sort((a, b) => a.ts - b.ts);

  const shortPlayCount = allEvents.filter((e) => e.msPlayed < 30_000).length;
  const hasSkipTelemetry = detectedSources.has('spotify-extended');

  return {
    events: allEvents,
    podcastCount,
    shortPlayCount,
    ignoredFiles,
    detectedSources: Array.from(detectedSources),
    hasSkipTelemetry,
    yearsAvailable: getAvailableYears(allEvents),
    isDemo: false,
  };
}

// Web Worker message handler (guarded so `ingestBuffers` can also be imported in Vitest!)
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
