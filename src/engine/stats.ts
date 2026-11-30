import type {
  ArtistStat,
  BiggestDayStat,
  ChronotypeStat,
  DiscoveryStat,
  PlayEvent,
  RecapStats,
  SkipLoyaltyStat,
  StreakStat,
  TrackStat,
} from '../types';
import {
  artistHue,
  dateKeyToDayNumber,
  deriveSeedPalette,
  formatReadableDate,
  formatShortDate,
  getLocalDateParts,
  normalizeKey,
} from './normalize';

export interface StatsOptions {
  year: number | 'all';
  dateRange?: { start: string; end: string; label?: string };
  minPlayMs?: number; // Default 30_000 ms for rankings
  timeZone?: string;  // Optional IANA timezone override
}

const DEFAULT_MIN_PLAY_MS = 30_000;

export function getAvailableYears(events: PlayEvent[], timeZone?: string): number[] {
  const years = new Set<number>();
  for (let i = 0; i < events.length; i++) {
    years.add(getLocalDateParts(events[i].ts, timeZone).year);
  }
  return Array.from(years).sort((a, b) => b - a);
}

export function computeRecapStats(
  allEvents: PlayEvent[],
  options: StatsOptions
): RecapStats {
  const minPlayMs = options.minPlayMs ?? DEFAULT_MIN_PLAY_MS;
  const { year, dateRange, timeZone } = options;

  // Annotate events with local date parts once
  const scopedAll: { ev: PlayEvent; dateKey: string; hour: number; evYear: number }[] = [];
  const priorArtists = new Set<string>();
  const artistYears = new Map<string, Set<number>>();
  const artistFirstDate = new Map<string, string>();

  for (let i = 0; i < allEvents.length; i++) {
    const ev = allEvents[i];
    const parts = getLocalDateParts(ev.ts, timeZone);
    const aKey = normalizeKey(ev.artist);

    if (ev.msPlayed >= minPlayMs) {
      let yrs = artistYears.get(aKey);
      if (!yrs) {
        yrs = new Set<number>();
        artistYears.set(aKey, yrs);
      }
      yrs.add(parts.year);

      const prevFirst = artistFirstDate.get(aKey);
      if (!prevFirst || parts.dateKey < prevFirst) {
        artistFirstDate.set(aKey, parts.dateKey);
      }

      if (dateRange) {
        if (parts.dateKey < dateRange.start) priorArtists.add(aKey);
      } else if (year !== 'all' && parts.year < year) {
        priorArtists.add(aKey);
      }
    }

    const inScope = dateRange
      ? parts.dateKey >= dateRange.start && parts.dateKey <= dateRange.end
      : year === 'all' || parts.year === year;

    if (inScope) {
      scopedAll.push({
        ev,
        dateKey: parts.dateKey,
        hour: parts.hour,
        evYear: parts.year,
      });
    }
  }

  // Filter qualified plays (>= minPlayMs) for primary stats; keep all scoped events for skip analysis
  const qualified = scopedAll.filter((x) => x.ev.msPlayed >= minPlayMs);
  const working = qualified.length > 0 ? qualified : scopedAll;

  let totalMs = 0;
  const uniqueArtistNames = new Map<string, string>();
  const uniqueTrackKeys = new Set<string>();

  // Daily aggregates
  const dailyMap = new Map<
    string,
    { ms: number; plays: number; artistMs: Map<string, { name: string; ms: number }> }
  >();

  // Artist aggregates
  const artistMap = new Map<
    string,
    {
      name: string;
      ms: number;
      plays: number;
      tracks: Map<string, { name: string; plays: number; ms: number }>;
      dayCounts: Map<string, { plays: number; ms: number }>;
    }
  >();

  // Track aggregates
  const trackMap = new Map<
    string,
    {
      track: string;
      artist: string;
      album?: string;
      ms: number;
      plays: number;
      dayPlays: Map<string, number>;
    }
  >();

  // Hourly aggregates
  const hourlyPlays = new Array<number>(24).fill(0);
  const hourlyMs = new Array<number>(24).fill(0);

  for (let i = 0; i < working.length; i++) {
    const { ev, dateKey, hour } = working[i];
    const aKey = normalizeKey(ev.artist);
    const tKey = `${aKey}::${normalizeKey(ev.track)}`;

    totalMs += ev.msPlayed;
    if (!uniqueArtistNames.has(aKey)) uniqueArtistNames.set(aKey, ev.artist);
    uniqueTrackKeys.add(tKey);

    hourlyPlays[hour] += 1;
    hourlyMs[hour] += ev.msPlayed;

    // Daily stats
    let dayEntry = dailyMap.get(dateKey);
    if (!dayEntry) {
      dayEntry = { ms: 0, plays: 0, artistMs: new Map() };
      dailyMap.set(dateKey, dayEntry);
    }
    dayEntry.ms += ev.msPlayed;
    dayEntry.plays += 1;
    const prevDayArtist = dayEntry.artistMs.get(aKey);
    if (prevDayArtist) {
      prevDayArtist.ms += ev.msPlayed;
    } else {
      dayEntry.artistMs.set(aKey, { name: ev.artist, ms: ev.msPlayed });
    }

    // Artist stats
    let aEntry = artistMap.get(aKey);
    if (!aEntry) {
      aEntry = {
        name: ev.artist,
        ms: 0,
        plays: 0,
        tracks: new Map(),
        dayCounts: new Map(),
      };
      artistMap.set(aKey, aEntry);
    }
    aEntry.ms += ev.msPlayed;
    aEntry.plays += 1;

    const aTrack = aEntry.tracks.get(tKey);
    if (aTrack) {
      aTrack.plays += 1;
      aTrack.ms += ev.msPlayed;
    } else {
      aEntry.tracks.set(tKey, { name: ev.track, plays: 1, ms: ev.msPlayed });
    }

    const aDay = aEntry.dayCounts.get(dateKey);
    if (aDay) {
      aDay.plays += 1;
      aDay.ms += ev.msPlayed;
    } else {
      aEntry.dayCounts.set(dateKey, { plays: 1, ms: ev.msPlayed });
    }

    // Track stats
    let tEntry = trackMap.get(tKey);
    if (!tEntry) {
      tEntry = {
        track: ev.track,
        artist: ev.artist,
        album: ev.album,
        ms: 0,
        plays: 0,
        dayPlays: new Map(),
      };
      trackMap.set(tKey, tEntry);
    }
    tEntry.ms += ev.msPlayed;
    tEntry.plays += 1;
    if (!tEntry.album && ev.album) tEntry.album = ev.album;
    tEntry.dayPlays.set(dateKey, (tEntry.dayPlays.get(dateKey) ?? 0) + 1);
  }

  // Biggest single listening day + longest overall active listening streak
  const sortedDates = Array.from(dailyMap.keys()).sort();
  let biggestDayKey = sortedDates[0] ?? '2026-01-01';
  let biggestDayMs = -1;
  let longestOverallStreak = 0;
  let currentStreak = 0;
  let prevDayNum = -999999;

  for (const dk of sortedDates) {
    const info = dailyMap.get(dk)!;
    if (info.ms > biggestDayMs) {
      biggestDayMs = info.ms;
      biggestDayKey = dk;
    }
    const dNum = dateKeyToDayNumber(dk);
    if (dNum === prevDayNum + 1) {
      currentStreak += 1;
    } else {
      currentStreak = 1;
    }
    if (currentStreak > longestOverallStreak) longestOverallStreak = currentStreak;
    prevDayNum = dNum;
  }

  const bigDayInfo = dailyMap.get(biggestDayKey);
  let bigDayTopArtist = '—';
  if (bigDayInfo) {
    let maxArtistMs = -1;
    for (const val of bigDayInfo.artistMs.values()) {
      if (val.ms > maxArtistMs) {
        maxArtistMs = val.ms;
        bigDayTopArtist = val.name;
      }
    }
  }

  const biggestDay: BiggestDayStat = {
    date: biggestDayKey,
    formattedDate: formatReadableDate(biggestDayKey),
    totalMinutes: Math.round((bigDayInfo?.ms ?? 0) / 60_000),
    hours: Number(((bigDayInfo?.ms ?? 0) / 3_600_000).toFixed(1)),
    playCount: bigDayInfo?.plays ?? 0,
    topArtist: bigDayTopArtist,
  };

  // Top 5 Artists
  const sortedArtists = Array.from(artistMap.entries()).sort((a, b) => b[1].ms - a[1].ms);
  const topArtists: ArtistStat[] = sortedArtists.slice(0, 5).map(([, a]) => {
    let topTrack = '—';
    let topTrackMs = -1;
    for (const tr of a.tracks.values()) {
      if (tr.ms > topTrackMs) {
        topTrackMs = tr.ms;
        topTrack = tr.name;
      }
    }
    return {
      artist: a.name,
      totalMs: a.ms,
      hours: Number((a.ms / 3_600_000).toFixed(1)),
      minutes: Math.round(a.ms / 60_000),
      playCount: a.plays,
      sharePercent: totalMs > 0 ? Number(((a.ms / totalMs) * 100).toFixed(1)) : 0,
      topTrack,
      accentHue: artistHue(a.name),
    };
  });

  // Top 5 Tracks + Biggest Single-Day Binge
  const sortedTracks = Array.from(trackMap.values()).sort(
    (a, b) => b.plays - a.plays || b.ms - a.ms
  );

  let biggestBinge: RecapStats['biggestSingleDayBinge'] = null;
  for (const t of trackMap.values()) {
    for (const [dk, count] of t.dayPlays.entries()) {
      if (!biggestBinge || count > biggestBinge.plays) {
        biggestBinge = {
          track: t.track,
          artist: t.artist,
          plays: count,
          date: dk,
          formattedDate: formatShortDate(dk),
        };
      }
    }
  }

  const topTracks: TrackStat[] = sortedTracks.slice(0, 5).map((t) => {
    let maxDayPlays = 0;
    let maxDayDate = '';
    for (const [dk, count] of t.dayPlays.entries()) {
      if (count > maxDayPlays) {
        maxDayPlays = count;
        maxDayDate = dk;
      }
    }
    return {
      track: t.track,
      artist: t.artist,
      album: t.album,
      totalMs: t.ms,
      minutes: Math.round(t.ms / 60_000),
      playCount: t.plays,
      maxSingleDayPlays: maxDayPlays,
      maxSingleDayDate: maxDayDate ? formatShortDate(maxDayDate) : '',
    };
  });

  // Obsession Streak: longest consecutive-day streak for a single artist
  let obsessionStreak: StreakStat | null = null;
  for (const [, a] of artistMap.entries()) {
    const aDates = Array.from(a.dayCounts.keys()).sort();
    if (aDates.length === 0) continue;

    let runStart = 0;
    let bestStart = 0;
    let bestLen = 1;

    for (let i = 1; i < aDates.length; i++) {
      const prevN = dateKeyToDayNumber(aDates[i - 1]);
      const currN = dateKeyToDayNumber(aDates[i]);
      if (currN === prevN + 1) {
        const len = i - runStart + 1;
        if (len > bestLen) {
          bestLen = len;
          bestStart = runStart;
        }
      } else {
        runStart = i;
      }
    }

    const slice = aDates.slice(bestStart, bestStart + bestLen);
    let streakPlays = 0;
    let streakMs = 0;
    const dailyCounts: { date: string; plays: number }[] = [];
    for (const dk of slice) {
      const c = a.dayCounts.get(dk)!;
      streakPlays += c.plays;
      streakMs += c.ms;
      dailyCounts.push({ date: dk, plays: c.plays });
    }

    if (
      !obsessionStreak ||
      bestLen > obsessionStreak.days ||
      (bestLen === obsessionStreak.days && streakPlays > obsessionStreak.totalPlays)
    ) {
      obsessionStreak = {
        artist: a.name,
        days: bestLen,
        startDate: slice[0],
        endDate: slice[slice.length - 1],
        totalPlays: streakPlays,
        totalMinutes: Math.round(streakMs / 60_000),
        dailyCounts,
      };
    }
  }

  // Chronotype (24-hour radial clock)
  const chronotype = computeChronotype(hourlyPlays, hourlyMs);

  // Skip Rate vs Loyalty (Extended History exclusive when skip telemetry or short plays exist)
  const skipLoyalty = computeSkipLoyalty(scopedAll, minPlayMs);

  // Discovery vs Comfort
  const discovery = computeDiscovery(
    artistMap,
    priorArtists,
    artistYears,
    artistFirstDate,
    year,
    totalMs
  );

  const topArtistName = topArtists[0]?.artist ?? 'Unspun';
  const seedPalette = deriveSeedPalette(topArtistName, chronotype.archetype);
  const vibeTag = deriveVibeTag(chronotype.archetype, discovery.personaLabel, skipLoyalty.overallSkipRate);

  // Build an 8+ song artist-diversified soundtrack pool from the user's top tracks
  // (avoiding back-to-back tracks by the same artist or synthetic catalog placeholders)
  const soundtrackPool: { track: string; artist: string }[] = [];
  const usedTrackKeys = new Set<string>();
  const artistCountsInPool = new Map<string, number>();

  for (const t of sortedTracks) {
    if (soundtrackPool.length >= 12) break;
    if (t.track.includes('(Catalog #')) continue;
    const tKey = `${normalizeKey(t.artist)}::${normalizeKey(t.track)}`;
    if (usedTrackKeys.has(tKey)) continue;
    const aKey = normalizeKey(t.artist);
    const aCount = artistCountsInPool.get(aKey) ?? 0;
    // Prefer max 1 track per artist first for maximum musical variety across slides
    if (aCount >= 1 && sortedTracks.length > 10) continue;
    usedTrackKeys.add(tKey);
    artistCountsInPool.set(aKey, aCount + 1);
    soundtrackPool.push({ track: t.track, artist: t.artist });
  }
  // Fill any remaining slots up to 8 if the user listens to fewer than 8 artists
  if (soundtrackPool.length < 8) {
    for (const t of sortedTracks) {
      if (soundtrackPool.length >= 8) break;
      if (t.track.includes('(Catalog #')) continue;
      const tKey = `${normalizeKey(t.artist)}::${normalizeKey(t.track)}`;
      if (usedTrackKeys.has(tKey)) continue;
      usedTrackKeys.add(tKey);
      soundtrackPool.push({ track: t.track, artist: t.artist });
    }
  }

  const scopeLabel = dateRange
    ? dateRange.label || `${formatShortDate(dateRange.start)} – ${formatShortDate(dateRange.end)}`
    : year === 'all'
    ? 'All-Time'
    : String(year);

  return {
    scopeLabel,
    year: dateRange ? 'all' : year,
    totalMs,
    totalMinutes: Math.round(totalMs / 60_000),
    totalHours: Number((totalMs / 3_600_000).toFixed(1)),
    totalDaysEquivalent: Number((totalMs / 86_400_000).toFixed(1)),
    totalPlays: working.length,
    uniqueArtists: uniqueArtistNames.size,
    uniqueTracks: uniqueTrackKeys.size,
    activeDays: dailyMap.size,
    longestListeningStreakDays: longestOverallStreak,
    biggestDay,
    topArtists,
    topTracks,
    soundtrackPool,
    biggestSingleDayBinge: biggestBinge,
    obsessionStreak,
    chronotype,
    skipLoyalty,
    discovery,
    seedPalette,
    vibeTag,
  };
}

function computeChronotype(hourlyPlays: number[], hourlyMs: number[]): ChronotypeStat {
  const totalPlays = hourlyPlays.reduce((acc, v) => acc + v, 0) || 1;
  const hourlyMinutes = hourlyMs.map((ms) => Math.round(ms / 60_000));

  let peakHour = 0;
  let peakVal = -1;
  for (let h = 0; h < 24; h++) {
    if (hourlyPlays[h] > peakVal) {
      peakVal = hourlyPlays[h];
      peakHour = h;
    }
  }

  // Evaluate 4-hour circadian windows
  const windows = [
    {
      name: 'Night Owl',
      subtitle: 'Your speakers come alive after midnight.',
      hours: [23, 0, 1, 2, 3],
      label: '11 PM – 3 AM',
    },
    {
      name: 'Dawn Chaser',
      subtitle: 'First coffee, first track, zero hesitation.',
      hours: [5, 6, 7, 8, 9],
      label: '5 AM – 9 AM',
    },
    {
      name: 'Solar Drifter',
      subtitle: 'Peak focus fueled by midday soundtracks.',
      hours: [11, 12, 13, 14, 15],
      label: '11 AM – 3 PM',
    },
    {
      name: 'Twilight Cruiser',
      subtitle: 'Golden hour commutes and evening unwinds.',
      hours: [17, 18, 19, 20, 21],
      label: '5 PM – 9 PM',
    },
  ];

  let bestWindow = windows[0];
  let bestShare = -1;

  for (const w of windows) {
    const sum = w.hours.reduce((acc, h) => acc + hourlyPlays[h], 0);
    const share = (sum / totalPlays) * 100;
    if (share > bestShare) {
      bestShare = share;
      bestWindow = w;
    }
  }

  return {
    hourlyPlays,
    hourlyMinutes,
    peakHour,
    archetype: bestWindow.name,
    subtitle: bestWindow.subtitle,
    windowLabel: bestWindow.label,
    windowSharePercent: Math.round(bestShare),
  };
}

function computeSkipLoyalty(
  scopedAll: { ev: PlayEvent }[],
  minPlayMs: number
): SkipLoyaltyStat {
  const hasExplicitSkip = scopedAll.some(
    (x) => x.ev.source === 'spotify-extended' || typeof x.ev.skipped === 'boolean'
  );

  if (!hasExplicitSkip) {
    return {
      hasTelemetry: false,
      overallSkipRate: 0,
      mostSkippedTrack: null,
      mostLoyalArtist: null,
    };
  }

  let totalAttempts = 0;
  let totalSkipped = 0;

  const trackSkips = new Map<
    string,
    { track: string; artist: string; skips: number; total: number }
  >();
  const artistLoyalty = new Map<
    string,
    { artist: string; completed: number; total: number; totalMs: number }
  >();

  for (let i = 0; i < scopedAll.length; i++) {
    const ev = scopedAll[i].ev;
    const isSkip = ev.skipped === true || ev.msPlayed < minPlayMs;
    totalAttempts += 1;
    if (isSkip) totalSkipped += 1;

    const aKey = normalizeKey(ev.artist);
    const tKey = `${aKey}::${normalizeKey(ev.track)}`;

    let ts = trackSkips.get(tKey);
    if (!ts) {
      ts = { track: ev.track, artist: ev.artist, skips: 0, total: 0 };
      trackSkips.set(tKey, ts);
    }
    ts.total += 1;
    if (isSkip) ts.skips += 1;

    let al = artistLoyalty.get(aKey);
    if (!al) {
      al = { artist: ev.artist, completed: 0, total: 0, totalMs: 0 };
      artistLoyalty.set(aKey, al);
    }
    al.total += 1;
    if (!isSkip) al.completed += 1;
    al.totalMs += ev.msPlayed;
  }

  // Pick most-skipped track (prefer tracks with at least 4 skips & high skip ratio)
  let mostSkipped: SkipLoyaltyStat['mostSkippedTrack'] = null;
  for (const t of trackSkips.values()) {
    if (t.skips < 3) continue;
    const rate = (t.skips / t.total) * 100;
    if (
      !mostSkipped ||
      t.skips > mostSkipped.skipCount ||
      (t.skips === mostSkipped.skipCount && rate > mostSkipped.skipRate)
    ) {
      mostSkipped = {
        track: t.track,
        artist: t.artist,
        skipCount: t.skips,
        totalAttempts: t.total,
        skipRate: Math.round(rate),
      };
    }
  }

  // Pick highest-completion artist (minimum threshold based on library size)
  const minArtistAttempts = Math.max(8, Math.min(25, Math.floor(scopedAll.length * 0.01)));
  let mostLoyal: SkipLoyaltyStat['mostLoyalArtist'] = null;
  for (const a of artistLoyalty.values()) {
    if (a.total < minArtistAttempts) continue;
    const completionRate = (a.completed / a.total) * 100;
    if (
      !mostLoyal ||
      completionRate > mostLoyal.completionRate ||
      (Math.abs(completionRate - mostLoyal.completionRate) < 0.2 && a.total > mostLoyal.playCount)
    ) {
      mostLoyal = {
        artist: a.artist,
        completionRate: Number(completionRate.toFixed(1)),
        playCount: a.completed,
        avgMinutesPerPlay: Number((a.totalMs / Math.max(1, a.total) / 60_000).toFixed(1)),
      };
    }
  }

  return {
    hasTelemetry: true,
    overallSkipRate: totalAttempts > 0 ? Math.round((totalSkipped / totalAttempts) * 100) : 0,
    mostSkippedTrack: mostSkipped,
    mostLoyalArtist: mostLoyal,
  };
}

function computeDiscovery(
  artistMap: Map<string, { name: string; ms: number; plays: number }>,
  priorArtists: Set<string>,
  artistYears: Map<string, Set<number>>,
  artistFirstDate: Map<string, string>,
  year: number | 'all',
  totalMs: number
): DiscoveryStat {
  const hasPriorHistory = year !== 'all' && priorArtists.size > 0;

  let newMs = 0;
  let returningMs = 0;
  let newCount = 0;
  let returningCount = 0;

  const discoveries: { artist: string; hours: number; firstHeardDate: string; ms: number }[] = [];
  const comfort: { artist: string; hours: number; yearsActive: number; ms: number }[] = [];

  for (const [aKey, a] of artistMap.entries()) {
    const yrs = artistYears.get(aKey)?.size ?? 1;
    const firstDate = artistFirstDate.get(aKey) ?? '';

    const isReturning = hasPriorHistory ? priorArtists.has(aKey) : yrs >= 2 || a.plays >= 18;

    if (isReturning) {
      returningMs += a.ms;
      returningCount += 1;
      comfort.push({
        artist: a.name,
        hours: Number((a.ms / 3_600_000).toFixed(1)),
        yearsActive: yrs,
        ms: a.ms,
      });
    } else {
      newMs += a.ms;
      newCount += 1;
      discoveries.push({
        artist: a.name,
        hours: Number((a.ms / 3_600_000).toFixed(1)),
        firstHeardDate: firstDate ? formatShortDate(firstDate) : '',
        ms: a.ms,
      });
    }
  }

  discoveries.sort((a, b) => b.ms - a.ms);
  comfort.sort((a, b) => b.ms - a.ms);

  const safeTotal = totalMs > 0 ? totalMs : 1;
  const newPercent = Math.round((newMs / safeTotal) * 100);
  const returningPercent = Math.max(0, 100 - newPercent);

  let personaLabel = 'Balanced Curator';
  let personaCaption = 'Equal parts fresh rabbit holes and ride-or-die classics.';
  if (newPercent >= 56) {
    personaLabel = 'Sonic Explorer';
    personaCaption = 'Always chasing the next obsession before everyone else catches on.';
  } else if (returningPercent >= 68) {
    personaLabel = 'Devoted Loyalist';
    personaCaption = 'When an artist earns your headphones, they stay in rotation for good.';
  }

  return {
    hasPriorHistory,
    newArtistPercent: newPercent,
    returningArtistPercent: returningPercent,
    newArtistCount: newCount,
    returningArtistCount: returningCount,
    topDiscoveries: discoveries.slice(0, 4).map(({ artist, hours, firstHeardDate }) => ({
      artist,
      hours,
      firstHeardDate,
    })),
    topComfort: comfort.slice(0, 4).map(({ artist, hours, yearsActive }) => ({
      artist,
      hours,
      yearsActive,
    })),
    personaLabel,
    personaCaption,
  };
}

function deriveVibeTag(chronotype: string, discoveryPersona: string, skipRate: number): string {
  if (chronotype === 'Night Owl' && discoveryPersona === 'Sonic Explorer') {
    return 'MIDNIGHT CRATE DIGGER';
  }
  if (chronotype === 'Night Owl') {
    return 'AFTER-HOURS DEVOTEE';
  }
  if (chronotype === 'Dawn Chaser') {
    return 'FIRST-LIGHT SELECTOR';
  }
  if (skipRate <= 14) {
    return 'FULL-ALBUM PURIST';
  }
  if (discoveryPersona === 'Sonic Explorer') {
    return 'FRONTIER LISTENER';
  }
  return 'ANALOG ARCHITECT';
}
