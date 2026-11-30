import type { CustomDateRange, PlayEvent } from '../types';
import { getLocalDateParts, normalizeKey } from './normalize';

export interface SprintFrame {
  monthKey: string;   // YYYY-MM
  label: string;      // e.g. "Jan", "Feb"
  rankings: {
    artist: string;
    hours: number;
    monthHours: number;
  }[];
  leader: string;
}

export interface ArtistSprintData {
  frames: SprintFrame[];
  maxHours: number;
  leadChanges: number;
  contenders: string[];
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function computeArtistSprint(
  allEvents: PlayEvent[],
  options: { year: number | 'all'; dateRange?: CustomDateRange; timeZone?: string }
): ArtistSprintData {
  const monthlyArtistMs = new Map<string, Map<string, number>>();
  const totalArtistMs = new Map<string, number>();
  const displayNames = new Map<string, string>();

  for (let i = 0; i < allEvents.length; i++) {
    const ev = allEvents[i];
    if (ev.msPlayed < 30_000) continue;
    const parts = getLocalDateParts(ev.ts, options.timeZone);
    const inScope = options.dateRange
      ? parts.dateKey >= options.dateRange.start && parts.dateKey <= options.dateRange.end
      : options.year === 'all' || parts.year === options.year;
    if (!inScope) continue;

    const aKey = normalizeKey(ev.artist);
    if (!displayNames.has(aKey)) displayNames.set(aKey, ev.artist);
    totalArtistMs.set(aKey, (totalArtistMs.get(aKey) ?? 0) + ev.msPlayed);

    const mKey = `${parts.year}-${String(parts.month).padStart(2, '0')}`;
    let mMap = monthlyArtistMs.get(mKey);
    if (!mMap) {
      mMap = new Map();
      monthlyArtistMs.set(mKey, mMap);
    }
    mMap.set(aKey, (mMap.get(aKey) ?? 0) + ev.msPlayed);
  }

  const topKeys = Array.from(totalArtistMs.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([k]) => k);

  const sortedMonths = Array.from(monthlyArtistMs.keys()).sort().slice(-12);

  const cumulative = new Map<string, number>();
  for (const k of topKeys) cumulative.set(k, 0);

  const frames: SprintFrame[] = [];
  let maxHours = 1;
  let prevLeader = '';
  let leadChanges = 0;

  for (const mKey of sortedMonths) {
    const mMap = monthlyArtistMs.get(mKey)!;
    const monthNum = Number(mKey.slice(5, 7));
    const label = `${MONTH_NAMES[(monthNum - 1) % 12] ?? mKey}`;

    const rankings = topKeys
      .map((k) => {
        const added = mMap.get(k) ?? 0;
        const nextTotal = (cumulative.get(k) ?? 0) + added;
        cumulative.set(k, nextTotal);
        const hours = Number((nextTotal / 3_600_000).toFixed(1));
        if (hours > maxHours) maxHours = hours;
        return {
          artist: displayNames.get(k) ?? k,
          hours,
          monthHours: Number((added / 3_600_000).toFixed(1)),
        };
      })
      .sort((a, b) => b.hours - a.hours);

    const leader = rankings[0]?.artist ?? '—';
    if (prevLeader && leader !== prevLeader) leadChanges++;
    prevLeader = leader;

    frames.push({ monthKey: mKey, label, rankings, leader });
  }

  return {
    frames,
    maxHours,
    leadChanges,
    contenders: topKeys.map((k) => displayNames.get(k) ?? k),
  };
}
