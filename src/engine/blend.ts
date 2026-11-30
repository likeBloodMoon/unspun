import type { PlayEvent, RecapStats } from '../types';
import { normalizeKey } from './normalize';

export interface BlendProfile {
  v: 1;
  name: string;
  scope: string;
  chronotype: string;
  peakHour: number;
  vibeTag: string;
  /** Top artists with relative weight (1..100) */
  artists: [string, number][];
}

export interface BlendComparison {
  compatibilityPercent: number;
  verdictTitle: string;
  verdictCaption: string;
  sharedArtists: { artist: string; myWeight: number; theirWeight: number }[];
  onlyMine: string[];
  onlyTheirs: string[];
  chronotypeSync: string;
  mine: BlendProfile;
  theirs: BlendProfile;
}

const PREFIX = 'UNSPUN1:';

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/**
 * Builds a compact, privacy-safe Blend profile (Top 20 artists + weights, zero raw history).
 */
export function buildBlendProfile(
  stats: RecapStats,
  allEvents: PlayEvent[],
  displayName = 'You'
): BlendProfile {
  const msMap = new Map<string, { name: string; ms: number }>();
  for (let i = 0; i < allEvents.length; i++) {
    const ev = allEvents[i];
    if (ev.msPlayed < 30_000) continue;
    const k = normalizeKey(ev.artist);
    const prev = msMap.get(k);
    if (prev) prev.ms += ev.msPlayed;
    else msMap.set(k, { name: ev.artist, ms: ev.msPlayed });
  }

  const sorted = Array.from(msMap.values())
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 20);
  const topMs = sorted[0]?.ms || 1;

  const artists: [string, number][] =
    sorted.length > 0
      ? sorted.map((a) => [a.name, Math.max(5, Math.round((a.ms / topMs) * 100))])
      : stats.topArtists.map((a, idx) => [a.artist, Math.max(15, 100 - idx * 16)]);

  return {
    v: 1,
    name: displayName.trim().slice(0, 28) || 'Listener',
    scope: stats.scopeLabel,
    chronotype: stats.chronotype.archetype,
    peakHour: stats.chronotype.peakHour,
    vibeTag: stats.vibeTag,
    artists,
  };
}

export function encodeBlendProfile(profile: BlendProfile): string {
  return `${PREFIX}${utf8ToBase64Url(JSON.stringify(profile))}`;
}

export function decodeBlendProfile(input: string): BlendProfile {
  let clean = input.trim();
  // Support pasting a full share URL containing `#blend=UNSPUN1:...`
  const hashMatch = /blend=([^&\s]+)/i.exec(clean);
  if (hashMatch) {
    clean = decodeURIComponent(hashMatch[1]);
  }
  if (!clean.startsWith(PREFIX)) {
    throw new Error('Invalid Unspun Blend code. Paste a code starting with "UNSPUN1:" or a Blend link.');
  }
  const raw = base64UrlToUtf8(clean.slice(PREFIX.length));
  const parsed = JSON.parse(raw) as BlendProfile;
  if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.artists) || parsed.artists.length === 0) {
    throw new Error('Could not read this Unspun Blend code.');
  }
  return parsed;
}

export function computeTasteBlend(mine: BlendProfile, theirs: BlendProfile): BlendComparison {
  const myMap = new Map<string, { name: string; w: number }>();
  const theirMap = new Map<string, { name: string; w: number }>();

  for (const [name, w] of mine.artists) myMap.set(normalizeKey(name), { name, w });
  for (const [name, w] of theirs.artists) theirMap.set(normalizeKey(name), { name, w });

  const sharedArtists: BlendComparison['sharedArtists'] = [];
  const onlyMine: string[] = [];
  const onlyTheirs: string[] = [];

  // Weighted cosine similarity + chronotype bonus
  let dot = 0;
  let magA = 0;
  let magB = 0;

  for (const [k, a] of myMap.entries()) {
    magA += a.w * a.w;
    const b = theirMap.get(k);
    if (b) {
      dot += a.w * b.w;
      sharedArtists.push({ artist: a.name, myWeight: a.w, theirWeight: b.w });
    } else {
      onlyMine.push(a.name);
    }
  }
  for (const [k, b] of theirMap.entries()) {
    magB += b.w * b.w;
    if (!myMap.has(k)) onlyTheirs.push(b.name);
  }

  sharedArtists.sort((a, b) => b.myWeight + b.theirWeight - (a.myWeight + a.theirWeight));

  const cosine = magA > 0 && magB > 0 ? dot / (Math.sqrt(magA) * Math.sqrt(magB)) : 0;
  const hourDiff = Math.min(
    Math.abs(mine.peakHour - theirs.peakHour),
    24 - Math.abs(mine.peakHour - theirs.peakHour)
  );
  const chronoBonus = hourDiff <= 2 ? 12 : hourDiff <= 4 ? 6 : 0;

  // Map cosine similarity + chronotype sync to an expressive 12..99% score
  const rawScore = Math.round(cosine * 88 + chronoBonus);
  const compatibilityPercent = Math.max(12, Math.min(99, rawScore));

  let verdictTitle = 'Shared Wavelength';
  let verdictCaption = 'Enough overlap to pass the aux cord without a fight.';
  if (compatibilityPercent >= 78) {
    verdictTitle = 'Sonic Soulmates';
    verdictCaption = 'Basically sharing the same headphones across parallel universes.';
  } else if (compatibilityPercent <= 36) {
    verdictTitle = 'Opposites Attract';
    verdictCaption = 'Two totally different record crates—huge discovery potential.';
  }

  const chronotypeSync =
    mine.chronotype === theirs.chronotype
      ? `${mine.chronotype} Twins`
      : `${mine.chronotype} × ${theirs.chronotype}`;

  return {
    compatibilityPercent,
    verdictTitle,
    verdictCaption,
    sharedArtists: sharedArtists.slice(0, 6),
    onlyMine: onlyMine.slice(0, 4),
    onlyTheirs: onlyTheirs.slice(0, 4),
    chronotypeSync,
    mine,
    theirs,
  };
}
