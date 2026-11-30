export interface LocalDateParts {
  year: number;
  month: number; // 1..12
  day: number;   // 1..31
  hour: number;  // 0..23
  dateKey: string; // YYYY-MM-DD
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getDatePartsFormatter(timeZone?: string): Intl.DateTimeFormat | null {
  if (!timeZone) return null;
  let fmt = formatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    });
    formatterCache.set(timeZone, fmt);
  }
  return fmt;
}

/**
 * Convert UTC epoch ms into local calendar date & hour (honoring optional IANA timezone override).
 */
export function getLocalDateParts(ts: number, timeZone?: string): LocalDateParts {
  const d = new Date(ts);
  if (!timeZone) {
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const hour = d.getHours();
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { year, month, day, hour, dateKey };
  }

  const fmt = getDatePartsFormatter(timeZone)!;
  const parts = fmt.formatToParts(d);
  let year = 0;
  let month = 1;
  let day = 1;
  let hour = 0;
  for (const p of parts) {
    if (p.type === 'year') year = Number(p.value);
    else if (p.type === 'month') month = Number(p.value);
    else if (p.type === 'day') day = Number(p.value);
    else if (p.type === 'hour') hour = Number(p.value) % 24;
  }
  const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, hour, dateKey };
}

/**
 * Computes day index from YYYY-MM-DD in UTC days for exact consecutive-day streak arithmetic.
 */
export function dateKeyToDayNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function formatReadableDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function normalizeKey(str: string): string {
  return str.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const CURATED_PALETTES: [string, string, string, string][] = [
  ['#090910', '#d8ff3e', '#7b2cff', '#ff3d8b'], // Electric Acid & Ultraviolet
  ['#070b18', '#00f0ff', '#ff2e93', '#5236ff'], // Cyber Neon & Cobalt
  ['#0c070a', '#ff5a36', '#ffb800', '#9d174d'], // Solar Flare & Crimson
  ['#050d0c', '#22ff99', '#00b4d8', '#7c3aed'], // Emerald Aurora
  ['#0e0814', '#ff4ecd', '#ff8c42', '#3a0ca3'], // Synthwave Dusk
  ['#080c12', '#c8ff00', '#00d9ff', '#ff2a5f'], // Acid Prism
  ['#100907', '#ff6b4a', '#ffd166', '#5e2bff'], // Velvet Tangerine
];

export function deriveSeedPalette(topArtist: string, chronotype: string): [string, string, string, string] {
  const idx = hashString(`${topArtist.toLowerCase()}::${chronotype.toLowerCase()}`) % CURATED_PALETTES.length;
  return CURATED_PALETTES[idx];
}

export function artistHue(artist: string): number {
  return hashString(artist.toLowerCase()) % 360;
}
