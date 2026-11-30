import type { PlayEvent } from '../types';
import { getLocalDateParts, normalizeKey } from './normalize';

export type SeasonId = 'winter' | 'spring' | 'summer' | 'fall';

export interface SeasonRecap {
  id: SeasonId;
  label: string;
  monthsLabel: string;
  hours: number;
  playCount: number;
  topArtist: string;
  topTrack: string;
  topTrackArtist: string;
  gradient: string;
  accent: string;
}

const SEASON_META: Record<
  SeasonId,
  { label: string; monthsLabel: string; gradient: string; accent: string }
> = {
  winter: {
    label: 'Winter',
    monthsLabel: 'DEC – FEB',
    gradient: 'linear-gradient(145deg, #1E3A8A 0%, #0F172A 100%)',
    accent: '#7DD3FC',
  },
  spring: {
    label: 'Spring',
    monthsLabel: 'MAR – MAY',
    gradient: 'linear-gradient(145deg, #BE185D 0%, #3B0764 100%)',
    accent: '#F9A8D4',
  },
  summer: {
    label: 'Summer',
    monthsLabel: 'JUN – AUG',
    gradient: 'linear-gradient(145deg, #EA580C 0%, #7C2D12 100%)',
    accent: '#FDE047',
  },
  fall: {
    label: 'Fall',
    monthsLabel: 'SEP – NOV',
    gradient: 'linear-gradient(145deg, #065F46 0%, #064E3B 55%, #0B1914 100%)',
    accent: '#6EE7B7',
  },
};

function monthToSeason(month: number): SeasonId {
  if (month === 12 || month === 1 || month === 2) return 'winter';
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  return 'fall';
}

export function computeFourSeasons(
  allEvents: PlayEvent[],
  year: number | 'all',
  timeZone?: string
): SeasonRecap[] {
  const buckets: Record<
    SeasonId,
    {
      ms: number;
      plays: number;
      artists: Map<string, { name: string; ms: number }>;
      tracks: Map<string, { track: string; artist: string; plays: number; ms: number }>;
    }
  > = {
    winter: { ms: 0, plays: 0, artists: new Map(), tracks: new Map() },
    spring: { ms: 0, plays: 0, artists: new Map(), tracks: new Map() },
    summer: { ms: 0, plays: 0, artists: new Map(), tracks: new Map() },
    fall: { ms: 0, plays: 0, artists: new Map(), tracks: new Map() },
  };

  for (let i = 0; i < allEvents.length; i++) {
    const ev = allEvents[i];
    if (ev.msPlayed < 30_000) continue;
    const parts = getLocalDateParts(ev.ts, timeZone);
    if (year !== 'all' && parts.year !== year) continue;

    const s = monthToSeason(parts.month);
    const b = buckets[s];
    b.ms += ev.msPlayed;
    b.plays += 1;

    const aKey = normalizeKey(ev.artist);
    const prevA = b.artists.get(aKey);
    if (prevA) prevA.ms += ev.msPlayed;
    else b.artists.set(aKey, { name: ev.artist, ms: ev.msPlayed });

    const tKey = `${aKey}::${normalizeKey(ev.track)}`;
    const prevT = b.tracks.get(tKey);
    if (prevT) {
      prevT.plays += 1;
      prevT.ms += ev.msPlayed;
    } else {
      b.tracks.set(tKey, { track: ev.track, artist: ev.artist, plays: 1, ms: ev.msPlayed });
    }
  }

  const order: SeasonId[] = ['winter', 'spring', 'summer', 'fall'];
  return order.map((id) => {
    const b = buckets[id];
    const meta = SEASON_META[id];

    let topArtist = '—';
    let maxAMs = -1;
    for (const a of b.artists.values()) {
      if (a.ms > maxAMs) {
        maxAMs = a.ms;
        topArtist = a.name;
      }
    }

    let topTrack = '—';
    let topTrackArtist = '';
    let maxTPlays = -1;
    let maxTMs = -1;
    for (const t of b.tracks.values()) {
      if (t.plays > maxTPlays || (t.plays === maxTPlays && t.ms > maxTMs)) {
        maxTPlays = t.plays;
        maxTMs = t.ms;
        topTrack = t.track;
        topTrackArtist = t.artist;
      }
    }

    return {
      id,
      label: meta.label,
      monthsLabel: meta.monthsLabel,
      hours: Number((b.ms / 3_600_000).toFixed(1)),
      playCount: b.plays,
      topArtist,
      topTrack,
      topTrackArtist,
      gradient: meta.gradient,
      accent: meta.accent,
    };
  });
}
