import type { PlayEvent } from '../types';
import { normalizeKey } from './normalize';
import { computeRecapStats } from './stats';

export interface EraSnapshot {
  year: number;
  totalHours: number;
  uniqueArtists: number;
  topArtists: { artist: string; hours: number }[];
  archetype: string;
  peakHour: number;
}

export interface EraComparisonData {
  eraA: EraSnapshot;
  eraB: EraSnapshot;
  turnoverPercent: number; // % of Era B's artists that were NOT in Era A
  hoursDeltaPercent: number;
  survivors: string[];     // Top artists present in BOTH eras
  verdictTitle: string;
  verdictSubtitle: string;
}

export function computeEraComparison(
  allEvents: PlayEvent[],
  yearA: number,
  yearB: number,
  timeZone?: string
): EraComparisonData {
  const statsA = computeRecapStats(allEvents, { year: yearA, timeZone });
  const statsB = computeRecapStats(allEvents, { year: yearB, timeZone });

  const setA = new Set<string>();
  const setB = new Set<string>();
  const nameByKey = new Map<string, string>();
  const msB = new Map<string, number>();

  for (let i = 0; i < allEvents.length; i++) {
    const ev = allEvents[i];
    if (ev.msPlayed < 30_000) continue;
    const yr = new Date(ev.ts).getFullYear();
    const k = normalizeKey(ev.artist);
    if (!nameByKey.has(k)) nameByKey.set(k, ev.artist);
    if (yr === yearA) setA.add(k);
    if (yr === yearB) {
      setB.add(k);
      msB.set(k, (msB.get(k) ?? 0) + ev.msPlayed);
    }
  }

  let newInB = 0;
  const survivorKeys: string[] = [];
  for (const k of setB) {
    if (setA.has(k)) survivorKeys.push(k);
    else newInB++;
  }

  const turnoverPercent = setB.size > 0 ? Math.round((newInB / setB.size) * 100) : 0;
  const hoursDeltaPercent =
    statsA.totalHours > 0
      ? Math.round(((statsB.totalHours - statsA.totalHours) / statsA.totalHours) * 100)
      : 0;

  const survivors = survivorKeys
    .sort((a, b) => (msB.get(b) ?? 0) - (msB.get(a) ?? 0))
    .slice(0, 4)
    .map((k) => nameByKey.get(k) ?? k);

  let verdictTitle = 'Taste Evolution';
  let verdictSubtitle = `Your sound shifted ${turnoverPercent}% between ${yearA} and ${yearB}.`;
  if (turnoverPercent >= 65) {
    verdictTitle = 'Total Reinvention';
    verdictSubtitle = `${turnoverPercent}% of your ${yearB} artists weren't even on your radar in ${yearA}.`;
  } else if (turnoverPercent <= 28) {
    verdictTitle = 'Unshakable Core';
    verdictSubtitle = `Same soul, deeper roots—only ${turnoverPercent}% artist turnover since ${yearA}.`;
  }

  return {
    eraA: {
      year: yearA,
      totalHours: statsA.totalHours,
      uniqueArtists: statsA.uniqueArtists,
      topArtists: statsA.topArtists.slice(0, 3).map((a) => ({ artist: a.artist, hours: a.hours })),
      archetype: statsA.chronotype.archetype,
      peakHour: statsA.chronotype.peakHour,
    },
    eraB: {
      year: yearB,
      totalHours: statsB.totalHours,
      uniqueArtists: statsB.uniqueArtists,
      topArtists: statsB.topArtists.slice(0, 3).map((a) => ({ artist: a.artist, hours: a.hours })),
      archetype: statsB.chronotype.archetype,
      peakHour: statsB.chronotype.peakHour,
    },
    turnoverPercent,
    hoursDeltaPercent,
    survivors,
    verdictTitle,
    verdictSubtitle,
  };
}
