import type { CustomDateRange, PlayEvent } from '../types';
import {
  dateKeyToDayNumber,
  formatReadableDate,
  getLocalDateParts,
  normalizeKey,
} from './normalize';

export interface HeatmapDay {
  dateKey: string; // YYYY-MM-DD
  formattedDate: string;
  totalMinutes: number;
  hours: number;
  playCount: number;
  topArtist: string;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ExplorerScopeOptions {
  year: number | 'all';
  dateRange?: CustomDateRange;
  timeZone?: string;
}

export function filterEventsByScope(
  events: PlayEvent[],
  options: ExplorerScopeOptions
): { ev: PlayEvent; dateKey: string; year: number }[] {
  const out: { ev: PlayEvent; dateKey: string; year: number }[] = [];
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const parts = getLocalDateParts(ev.ts, options.timeZone);
    const match = options.dateRange
      ? parts.dateKey >= options.dateRange.start && parts.dateKey <= options.dateRange.end
      : options.year === 'all' || parts.year === options.year;
    if (match) {
      out.push({ ev, dateKey: parts.dateKey, year: parts.year });
    }
  }
  return out;
}

export function buildDailyHeatmap(
  events: PlayEvent[],
  options: ExplorerScopeOptions
): { days: Map<string, HeatmapDay>; maxMinutes: number; targetYear: number } {
  const scoped = filterEventsByScope(events, options);
  const rawMap = new Map<
    string,
    { ms: number; plays: number; artistMs: Map<string, { name: string; ms: number }> }
  >();

  let latestYear = new Date().getFullYear();

  for (let i = 0; i < scoped.length; i++) {
    const { ev, dateKey, year } = scoped[i];
    if (year > latestYear || i === 0) latestYear = year;

    let entry = rawMap.get(dateKey);
    if (!entry) {
      entry = { ms: 0, plays: 0, artistMs: new Map() };
      rawMap.set(dateKey, entry);
    }
    entry.ms += ev.msPlayed;
    entry.plays += 1;

    const aKey = normalizeKey(ev.artist);
    const prev = entry.artistMs.get(aKey);
    if (prev) prev.ms += ev.msPlayed;
    else entry.artistMs.set(aKey, { name: ev.artist, ms: ev.msPlayed });
  }

  let maxMinutes = 0;
  const days = new Map<string, HeatmapDay>();

  for (const [dateKey, info] of rawMap.entries()) {
    const totalMinutes = Math.round(info.ms / 60_000);
    if (totalMinutes > maxMinutes) maxMinutes = totalMinutes;

    let topArtist = '—';
    let topMs = -1;
    for (const a of info.artistMs.values()) {
      if (a.ms > topMs) {
        topMs = a.ms;
        topArtist = a.name;
      }
    }

    days.set(dateKey, {
      dateKey,
      formattedDate: formatReadableDate(dateKey),
      totalMinutes,
      hours: Number((info.ms / 3_600_000).toFixed(1)),
      playCount: info.plays,
      topArtist,
      level: 0,
    });
  }

  const safeMax = Math.max(maxMinutes, 1);
  for (const day of days.values()) {
    const ratio = day.totalMinutes / safeMax;
    if (day.totalMinutes <= 0) day.level = 0;
    else if (ratio < 0.22) day.level = 1;
    else if (ratio < 0.48) day.level = 2;
    else if (ratio < 0.76) day.level = 3;
    else day.level = 4;
  }

  const targetYear =
    options.dateRange
      ? Number(options.dateRange.end.slice(0, 4))
      : options.year !== 'all'
      ? options.year
      : latestYear;

  return { days, maxMinutes, targetYear };
}

export interface ArtistDeepDiveData {
  artist: string;
  totalMinutes: number;
  totalHours: number;
  playCount: number;
  sharePercent: number;
  firstHeardDate: string;
  firstTrack: string;
  longestStreakDays: number;
  monthlyMinutes: { month: string; minutes: number }[];
  topTracks: { track: string; plays: number; minutes: number; album?: string }[];
}

export function buildArtistDeepDive(
  allEvents: PlayEvent[],
  artistName: string,
  options: ExplorerScopeOptions
): ArtistDeepDiveData {
  const targetKey = normalizeKey(artistName);
  const scoped = filterEventsByScope(allEvents, options);

  let scopeTotalMs = 0;
  let artistMs = 0;
  let playCount = 0;
  let canonicalName = artistName;
  let firstTs = Number.POSITIVE_INFINITY;
  let firstDateKey = '';
  let firstTrack = '—';

  const daySet = new Set<string>();
  const monthlyMap = new Map<string, number>();
  const trackMap = new Map<string, { track: string; plays: number; ms: number; album?: string }>();

  // Scan ALL events for true lifetime "First Heard" date & track
  for (let i = 0; i < allEvents.length; i++) {
    const ev = allEvents[i];
    if (normalizeKey(ev.artist) !== targetKey) continue;
    if (ev.msPlayed < 30_000) continue;
    if (ev.ts < firstTs) {
      firstTs = ev.ts;
      firstDateKey = getLocalDateParts(ev.ts, options.timeZone).dateKey;
      firstTrack = ev.track;
      canonicalName = ev.artist;
    }
  }

  for (let i = 0; i < scoped.length; i++) {
    const { ev, dateKey } = scoped[i];
    scopeTotalMs += ev.msPlayed;
    if (normalizeKey(ev.artist) !== targetKey) continue;

    canonicalName = ev.artist;
    artistMs += ev.msPlayed;
    playCount += 1;
    daySet.add(dateKey);

    const monthKey = dateKey.slice(0, 7); // YYYY-MM
    monthlyMap.set(monthKey, (monthlyMap.get(monthKey) ?? 0) + ev.msPlayed);

    const tKey = normalizeKey(ev.track);
    const prevT = trackMap.get(tKey);
    if (prevT) {
      prevT.plays += 1;
      prevT.ms += ev.msPlayed;
    } else {
      trackMap.set(tKey, { track: ev.track, plays: 1, ms: ev.msPlayed, album: ev.album });
    }
  }

  // Consecutive-day streak for this artist
  const sortedDays = Array.from(daySet).sort();
  let longestStreak = sortedDays.length > 0 ? 1 : 0;
  let run = 1;
  for (let i = 1; i < sortedDays.length; i++) {
    if (dateKeyToDayNumber(sortedDays[i]) === dateKeyToDayNumber(sortedDays[i - 1]) + 1) {
      run += 1;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 1;
    }
  }

  const monthlyMinutes = Array.from(monthlyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-12)
    .map(([month, ms]) => ({ month, minutes: Math.round(ms / 60_000) }));

  const topTracks = Array.from(trackMap.values())
    .sort((a, b) => b.plays - a.plays || b.ms - a.ms)
    .slice(0, 10)
    .map((t) => ({
      track: t.track,
      plays: t.plays,
      minutes: Math.round(t.ms / 60_000),
      album: t.album,
    }));

  return {
    artist: canonicalName,
    totalMinutes: Math.round(artistMs / 60_000),
    totalHours: Number((artistMs / 3_600_000).toFixed(1)),
    playCount,
    sharePercent: scopeTotalMs > 0 ? Number(((artistMs / scopeTotalMs) * 100).toFixed(1)) : 0,
    firstHeardDate: firstDateKey ? formatReadableDate(firstDateKey) : '—',
    firstTrack,
    longestStreakDays: longestStreak,
    monthlyMinutes,
    topTracks,
  };
}

export interface DiscoveryTimelineItem {
  artist: string;
  firstDateKey: string;
  formattedDate: string;
  firstTrack: string;
  totalHours: number;
  playCount: number;
}

export function buildFirstDiscoveriesTimeline(
  allEvents: PlayEvent[],
  timeZone?: string
): DiscoveryTimelineItem[] {
  const map = new Map<
    string,
    {
      artist: string;
      firstTs: number;
      firstDateKey: string;
      firstTrack: string;
      totalMs: number;
      plays: number;
    }
  >();

  for (let i = 0; i < allEvents.length; i++) {
    const ev = allEvents[i];
    if (ev.msPlayed < 30_000) continue;
    const aKey = normalizeKey(ev.artist);
    const prev = map.get(aKey);
    if (!prev) {
      map.set(aKey, {
        artist: ev.artist,
        firstTs: ev.ts,
        firstDateKey: getLocalDateParts(ev.ts, timeZone).dateKey,
        firstTrack: ev.track,
        totalMs: ev.msPlayed,
        plays: 1,
      });
    } else {
      prev.totalMs += ev.msPlayed;
      prev.plays += 1;
      if (ev.ts < prev.firstTs) {
        prev.firstTs = ev.ts;
        prev.firstDateKey = getLocalDateParts(ev.ts, timeZone).dateKey;
        prev.firstTrack = ev.track;
      }
    }
  }

  // Take top 24 most-listened artists, then sort them chronologically by discovery date!
  return Array.from(map.values())
    .sort((a, b) => b.totalMs - a.totalMs)
    .slice(0, 24)
    .sort((a, b) => a.firstTs - b.firstTs)
    .map((item) => ({
      artist: item.artist,
      firstDateKey: item.firstDateKey,
      formattedDate: formatReadableDate(item.firstDateKey),
      firstTrack: item.firstTrack,
      totalHours: Number((item.totalMs / 3_600_000).toFixed(1)),
      playCount: item.plays,
    }));
}
