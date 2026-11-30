import { describe, expect, it, vi } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { parseSpotifyExtended } from '../src/adapters/spotifyExtended';
import { parseSpotifyAccount } from '../src/adapters/spotifyAccount';
import { fetchListenBrainzHistory } from '../src/adapters/liveSync';
import { ingestBuffers } from '../src/workers/ingest.worker';
import { computeRecapStats } from '../src/engine/stats';
import {
  buildArtistDeepDive,
  buildDailyHeatmap,
  buildFirstDiscoveriesTimeline,
} from '../src/engine/explorer';
import { dedupePlayEvents } from '../src/engine/dedupe';
import { computeEraComparison } from '../src/engine/eraCompare';
import { computeArtistSprint } from '../src/engine/sprint';
import { computeFourSeasons } from '../src/engine/seasons';
import {
  buildBlendProfile,
  computeTasteBlend,
  decodeBlendProfile,
  encodeBlendProfile,
} from '../src/engine/blend';
import { generateRandomDemoDataset } from '../src/engine/sampleData';

describe('Spotify adapters & negative cases', () => {
  it('filters podcasts, audiobooks, and null track metadata from Extended History', () => {
    const raw = [
      {
        ts: '2026-05-10T22:15:00Z',
        ms_played: 210000,
        master_metadata_track_name: 'Let It Happen',
        master_metadata_album_artist_name: 'Tame Impala',
        master_metadata_album_album_name: 'Currents',
        skipped: false,
        platform: 'iOS 18',
      },
      {
        ts: '2026-05-10T22:20:00Z',
        ms_played: 1800000,
        master_metadata_track_name: null,
        master_metadata_album_artist_name: null,
        episode_name: 'Tech Podcast Ep 1',
      },
      {
        ts: '2026-05-10T22:50:00Z',
        ms_played: 5000,
        master_metadata_track_name: null,
        master_metadata_album_artist_name: null,
      },
    ];

    const res = parseSpotifyExtended(raw);
    expect(res.events).toHaveLength(1);
    expect(res.podcastCount).toBe(1);
    expect(res.events[0].artist).toBe('Tame Impala');
    expect(res.events[0].platform).toBe('ios');
  });

  it('parses 1-Year Account Data UTC timestamps cleanly', () => {
    const raw = [
      {
        endTime: '2026-03-14 08:30',
        artistName: 'Nujabes',
        trackName: 'Feather',
        msPlayed: 175000,
      },
    ];

    const res = parseSpotifyAccount(raw);
    expect(res.events).toHaveLength(1);
    expect(res.events[0].ts).toBe(Date.UTC(2026, 2, 14, 8, 30, 0));
    expect(res.events[0].source).toBe('spotify-account');
  });

  it('rejects corrupted ZIP archives with a clean error', () => {
    const badZip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0xff, 0x00, 0x99]);
    expect(() =>
      ingestBuffers([{ name: 'corrupt.zip', buffer: badZip.buffer }])
    ).toThrow(/corrupted|decompress/i);
  });

  it('handles ZIP containing malformed JSON alongside valid Extended History JSON', () => {
    const validJson = JSON.stringify([
      {
        ts: '2026-07-04T19:00:00Z',
        ms_played: 195000,
        master_metadata_track_name: 'Nights',
        master_metadata_album_artist_name: 'Frank Ocean',
        skipped: false,
      },
    ]);

    const zipped = zipSync({
      'Spotify Extended Streaming History/Streaming_History_Audio_0.json': strToU8(validJson),
      'Spotify Extended Streaming History/broken.json': strToU8('{not valid json'),
      'ReadMeFirst.pdf': strToU8('ignored'),
    });

    const summary = ingestBuffers([{ name: 'my_spotify_data.zip', buffer: zipped.buffer as ArrayBuffer }]);
    expect(summary.events).toHaveLength(1);
    expect(summary.detectedSources).toEqual(['spotify-extended']);
    expect(summary.ignoredFiles).toContain('Spotify Extended Streaming History/broken.json');
  });

  it('throws cleanly on empty ZIP with no history files', () => {
    const emptyZip = zipSync({ 'notes.txt': strToU8('hello') });
    expect(() =>
      ingestBuffers([{ name: 'empty.zip', buffer: emptyZip.buffer as ArrayBuffer }])
    ).toThrow(/No supported history files/i);
  });
});

describe('Timezone rollovers, streaks, and randomized demo engine', () => {
  it('places UTC New Year Eve plays into the correct local calendar year', () => {
    // 2025-12-31T23:30:00Z is already 2026-01-01 00:30 in Europe/Berlin (+01:00),
    // and still 2025-12-31 18:30 in America/New_York (-05:00)
    const evs = parseSpotifyExtended([
      {
        ts: '2025-12-31T23:30:00Z',
        ms_played: 240000,
        master_metadata_track_name: 'Digital Love',
        master_metadata_album_artist_name: 'Daft Punk',
      },
    ]).events;

    const berlin2026 = computeRecapStats(evs, { year: 2026, timeZone: 'Europe/Berlin' });
    const ny2026 = computeRecapStats(evs, { year: 2026, timeZone: 'America/New_York' });

    expect(berlin2026.totalPlays).toBe(1);
    expect(ny2026.totalPlays).toBe(0);
  });

  it('excludes short (<30s) plays from Top Tracks while scoring them in Skip Rate', () => {
    const evs = parseSpotifyExtended([
      ...Array.from({ length: 5 }, (_, i) => ({
        ts: `2026-06-0${i + 1}T12:00:00Z`,
        ms_played: 7000,
        master_metadata_track_name: 'Skipped Song',
        master_metadata_album_artist_name: 'Skip Artist',
        skipped: true,
      })),
      ...Array.from({ length: 10 }, (_, i) => ({
        ts: `2026-06-${String(i + 10).padStart(2, '0')}T14:00:00Z`,
        ms_played: 210000,
        master_metadata_track_name: 'Loved Song',
        master_metadata_album_artist_name: 'Loyal Artist',
        skipped: false,
      })),
    ]).events;

    const stats = computeRecapStats(evs, { year: 2026 });
    expect(stats.topTracks[0].track).toBe('Loved Song');
    expect(stats.topTracks.some((t) => t.track === 'Skipped Song')).toBe(false);
    expect(stats.skipLoyalty.mostSkippedTrack?.track).toBe('Skipped Song');
    expect(stats.skipLoyalty.mostLoyalArtist?.artist).toBe('Loyal Artist');
    expect(stats.skipLoyalty.mostLoyalArtist?.completionRate).toBe(100);
  });

  it('generates distinct randomized demo datasets with complete stats', () => {
    const d1 = generateRandomDemoDataset(101);
    const d2 = generateRandomDemoDataset(9999);
    const s1 = computeRecapStats(d1.events, { year: 2026 });
    const s2 = computeRecapStats(d2.events, { year: 2026 });

    expect(s1.totalMinutes).toBeGreaterThan(5000);
    expect(s1.topArtists).toHaveLength(5);
    expect(s1.topTracks).toHaveLength(5);
    expect(s1.obsessionStreak?.days).toBeGreaterThanOrEqual(16);
    expect(s1.topArtists[0].artist !== s2.topArtists[0].artist || s1.totalMinutes !== s2.totalMinutes).toBe(true);
  });

  it('normalizes ListenBrainz API responses into PlayEvent timeline', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        payload: {
          count: 2,
          listens: [
            {
              listened_at: 1770000000,
              track_metadata: {
                track_name: 'Weird Fishes / Arpeggi',
                artist_name: 'Radiohead',
                release_name: 'In Rainbows',
                additional_info: { duration_ms: 318000 },
              },
            },
            {
              listened_at: 1770000400,
              track_metadata: {
                track_name: 'Nude',
                artist_name: 'Radiohead',
              },
            },
          ],
        },
      }),
    });
    vi.stubGlobal('fetch', mockFetch);
    try {
      const summary = await fetchListenBrainzHistory('tester', { maxListens: 100 });
      expect(summary.events).toHaveLength(2);
      expect(summary.detectedSources).toEqual(['listenbrainz']);
      expect(summary.events[0].msPlayed).toBe(318000);
      expect(summary.events[1].msPlayed).toBe(210000); // fallback duration
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('supports custom date ranges, daily heatmap, artist deep-dive, and discovery timeline', () => {
    const demo = generateRandomDemoDataset(4242);

    // Custom seasonal range: Summer 2026
    const summer = computeRecapStats(demo.events, {
      year: 'all',
      dateRange: { start: '2026-06-01', end: '2026-08-31', label: 'Summer 2026' },
    });
    expect(summer.scopeLabel).toBe('Summer 2026');
    expect(summer.totalPlays).toBeGreaterThan(0);

    // Daily heatmap
    const heatmap = buildDailyHeatmap(demo.events, { year: 2026 });
    expect(heatmap.targetYear).toBe(2026);
    expect(heatmap.days.size).toBeGreaterThan(100);

    // Artist deep-dive
    const topArtist = summer.topArtists[0].artist;
    const dive = buildArtistDeepDive(demo.events, topArtist, { year: 2026 });
    expect(dive.artist).toBe(topArtist);
    expect(dive.playCount).toBeGreaterThan(0);
    expect(dive.topTracks.length).toBeGreaterThan(0);

    // First discoveries timeline ordered chronologically
    const timeline = buildFirstDiscoveriesTimeline(demo.events);
    expect(timeline.length).toBeGreaterThan(5);
    expect(timeline[0].firstDateKey <= timeline[timeline.length - 1].firstDateKey).toBe(true);
  });

  it('parses Apple Music CSV, Last.fm CSV, ListenBrainz JSONL, and YouTube Music Takeout + deduplicates across sources', () => {
    const appleCsv = [
      'Song Name,Artist Name,Container Name,Play Duration Milliseconds,Event End Timestamp,End Reason Type',
      'Let It Happen,Tame Impala,Currents,240000,2026-05-01T20:15:10Z,NATURAL_END_OF_TRACK',
    ].join('\n');

    const lastFmCsv = [
      'artist,album,track,date',
      'Tame Impala,Currents,Let It Happen,2026-05-01T20:15:40Z',
      'Radiohead,In Rainbows,Reckoner,2026-05-02T21:00:00Z',
    ].join('\n');

    const lbJsonl = JSON.stringify({
      listened_at: Math.floor(Date.parse('2026-05-03T18:30:00Z') / 1000),
      track_metadata: {
        track_name: 'Nights',
        artist_name: 'Frank Ocean',
        release_name: 'Blonde',
      },
    });

    const ytJson = JSON.stringify([
      {
        header: 'YouTube Music',
        title: 'Watched Digital Love',
        titleUrl: 'https://music.youtube.com/watch?v=abc',
        subtitles: [{ name: 'Daft Punk - Topic' }],
        time: '2026-05-04T14:00:00Z',
      },
      {
        header: 'YouTube',
        title: 'Watched Some Random Vlog',
        titleUrl: 'https://www.youtube.com/watch?v=xyz',
        subtitles: [{ name: 'Random Channel' }],
        time: '2026-05-04T14:10:00Z',
      },
    ]);

    const summary = ingestBuffers([
      { name: 'Apple Music Play Activity.csv', buffer: strToU8(appleCsv).buffer as ArrayBuffer },
      { name: 'lastfm_scrobbles.csv', buffer: strToU8(lastFmCsv).buffer as ArrayBuffer },
      { name: 'listens.jsonl', buffer: strToU8(lbJsonl).buffer as ArrayBuffer },
      { name: 'watch-history.json', buffer: strToU8(ytJson).buffer as ArrayBuffer },
    ]);

    // 5 total plays across 4 files, minus 1 duplicate (Let It Happen in same minute) = 4 unique plays!
    expect(summary.events).toHaveLength(4);
    expect(summary.detectedSources).toEqual(
      expect.arrayContaining(['apple-music', 'lastfm-csv', 'listenbrainz', 'youtube-music'])
    );
    // Higher-fidelity Apple Music record (240000ms) won over Last.fm (210000ms)
    const tamePlay = summary.events.find((e) => e.artist === 'Tame Impala');
    expect(tamePlay?.source).toBe('apple-music');
    expect(tamePlay?.msPlayed).toBe(240000);
    // YouTube Music cleaned "Watched " and " - Topic", and excluded regular YouTube vlog
    const daftPlay = summary.events.find((e) => e.artist === 'Daft Punk');
    expect(daftPlay?.track).toBe('Digital Love');

    // Direct dedupe check
    const { duplicatesRemoved } = dedupePlayEvents([...summary.events, summary.events[0]]);
    expect(duplicatesRemoved).toBe(1);
  });

  it('computes Era Comparison between two years cleanly', () => {
    const demo = generateRandomDemoDataset(777);
    const era = computeEraComparison(demo.events, 2023, 2026);
    expect(era.eraA.year).toBe(2023);
    expect(era.eraB.year).toBe(2026);
    expect(era.turnoverPercent).toBeGreaterThanOrEqual(0);
    expect(era.turnoverPercent).toBeLessThanOrEqual(100);
    expect(era.eraB.topArtists.length).toBeGreaterThan(0);
  });

  it('computes Top Artist Sprint frames and zero-server Unspun Blend codes', () => {
    const d1 = generateRandomDemoDataset(111);
    const d2 = generateRandomDemoDataset(222);

    const sprint = computeArtistSprint(d1.events, { year: 2026 });
    expect(sprint.frames.length).toBeGreaterThanOrEqual(6);
    expect(sprint.frames[0].rankings.length).toBeGreaterThan(0);

    const s1 = computeRecapStats(d1.events, { year: 2026 });
    const s2 = computeRecapStats(d2.events, { year: 2026 });
    const p1 = buildBlendProfile(s1, d1.events, 'Kristóf');
    const p2 = buildBlendProfile(s2, d2.events, 'Alex');

    const code = encodeBlendProfile(p1);
    expect(code.startsWith('UNSPUN1:')).toBe(true);
    const decoded = decodeBlendProfile(`https://unspun-ecru.vercel.app/#blend=${encodeURIComponent(code)}`);
    expect(decoded.name).toBe('Kristóf');
    expect(decoded.artists.length).toBeGreaterThan(0);

    const blend = computeTasteBlend(decoded, p2);
    expect(blend.compatibilityPercent).toBeGreaterThanOrEqual(12);
    expect(blend.compatibilityPercent).toBeLessThanOrEqual(99);

    const seasons = computeFourSeasons(d1.events, 2026);
    expect(seasons).toHaveLength(4);
    expect(seasons.some((s) => s.hours > 0)).toBe(true);
  });
});
