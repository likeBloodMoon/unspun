import type { DataSource, IngestSummary, PlayEvent } from '../types';
import { normalizeKey } from './normalize';
import { getAvailableYears } from './stats';

const SOURCE_PRIORITY: Record<DataSource, number> = {
  'spotify-extended': 10,
  'apple-music': 8,
  'spotify-account': 7,
  navidrome: 6,
  jellyfin: 6,
  listenbrainz: 5,
  'lastfm-csv': 4,
  'youtube-music': 3,
};

export interface DedupeResult {
  events: PlayEvent[];
  duplicatesRemoved: number;
}

/**
 * Deduplicates cross-source listening events via normalized `(track, artist, minute_bucket)` keys.
 * When two sources record the same play within the same minute, keeps the higher-fidelity record
 * (e.g., Spotify Extended with exact msPlayed & skip flag over Last.fm or YouTube Music).
 */
export function dedupePlayEvents(events: PlayEvent[]): DedupeResult {
  const map = new Map<string, PlayEvent>();
  let duplicatesRemoved = 0;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const minuteBucket = Math.floor(ev.ts / 60_000);
    const key = `${normalizeKey(ev.artist)}::${normalizeKey(ev.track)}::${minuteBucket}`;

    const existing = map.get(key);
    if (!existing) {
      map.set(key, ev);
    } else {
      duplicatesRemoved++;
      const existingPrio = SOURCE_PRIORITY[existing.source] ?? 1;
      const nextPrio = SOURCE_PRIORITY[ev.source] ?? 1;
      if (
        nextPrio > existingPrio ||
        (nextPrio === existingPrio && ev.msPlayed > existing.msPlayed)
      ) {
        map.set(key, ev);
      }
    }
  }

  const deduped = Array.from(map.values()).sort((a, b) => a.ts - b.ts);
  return { events: deduped, duplicatesRemoved };
}

/**
 * Stitches two IngestSummaries into one continuous deduplicated lifetime timeline.
 */
export function mergeIngestSummaries(
  base: IngestSummary,
  incoming: IngestSummary
): { summary: IngestSummary; duplicatesRemoved: number; addedCount: number } {
  const { events, duplicatesRemoved } = dedupePlayEvents([
    ...base.events,
    ...incoming.events,
  ]);

  const sources = Array.from(
    new Set<DataSource>([...base.detectedSources, ...incoming.detectedSources])
  );

  const summary: IngestSummary = {
    events,
    podcastCount: base.podcastCount + incoming.podcastCount,
    shortPlayCount: events.filter((e) => e.msPlayed < 30_000).length,
    ignoredFiles: [...base.ignoredFiles, ...incoming.ignoredFiles],
    detectedSources: sources,
    hasSkipTelemetry: base.hasSkipTelemetry || incoming.hasSkipTelemetry,
    yearsAvailable: getAvailableYears(events),
    isDemo: false,
    liveSourceLabel: `Stitched Library (${sources.length} sources)`,
    coverArtByKey: {
      ...(base.coverArtByKey ?? {}),
      ...(incoming.coverArtByKey ?? {}),
    },
    previewUrlByKey: {
      ...(base.previewUrlByKey ?? {}),
      ...(incoming.previewUrlByKey ?? {}),
    },
  };

  return {
    summary,
    duplicatesRemoved,
    addedCount: Math.max(0, events.length - base.events.length),
  };
}
