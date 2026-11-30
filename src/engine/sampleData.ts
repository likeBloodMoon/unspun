import type { IngestSummary, PlayEvent } from '../types';
import { getAvailableYears } from './stats';

interface CatalogArtist {
  artist: string;
  cluster: 'electronic' | 'indie' | 'hiphop' | 'alt' | 'soul';
  album: string;
  tracks: string[];
}

const ARTIST_CATALOG: CatalogArtist[] = [
  // Electronic / Club / Synth
  { artist: 'Fred again..', cluster: 'electronic', album: 'Actual Life 3', tracks: ['Delilah (pull me out of this)', 'Danielle (smile on my face)', 'Bleu (better with time)', 'Clara (the night is dark)', 'Marea (we’ve lost dancing)'] },
  { artist: 'Daft Punk', cluster: 'electronic', album: 'Discovery', tracks: ['Digital Love', 'Voyager', 'Something About Us', 'Veridis Quo', 'Instant Crush'] },
  { artist: 'Four Tet', cluster: 'electronic', album: 'Three', tracks: ['Loved', 'Three Drums', 'Baby', 'Lush', 'Two Thousand and Seventeen'] },
  { artist: 'Jamie xx', cluster: 'electronic', album: 'In Waves', tracks: ['Baddy On The Floor', 'Treat Each Other Right', 'Loud Places', 'Gosh', 'All You Children'] },
  { artist: 'Kaytranada', cluster: 'electronic', album: 'TIMELESS', tracks: ['10%', 'Witchy', 'LITE SPOTS', 'Vex Oh', 'Snap My Finger'] },
  { artist: 'Bicep', cluster: 'electronic', album: 'Isles', tracks: ['Glue', 'Apricots', 'Atlas', 'Water', 'X'] },
  { artist: 'Floating Points', cluster: 'electronic', album: 'Cascade', tracks: ['Birth4000', 'Key103', 'LesAlpx', 'Fast Forward', 'Vocoder'] },
  { artist: 'Caribou', cluster: 'electronic', album: 'Honey', tracks: ['Odessa', 'Can’t Do Without You', 'Broke My Heart', 'Sun', 'Never Come Back'] },

  // Indie / Dream Pop / Psych
  { artist: 'Tame Impala', cluster: 'indie', album: 'Currents', tracks: ['Let It Happen', 'The Less I Know The Better', 'Borderline', 'Breathe Deeper', 'New Person, Same Old Mistakes'] },
  { artist: 'Beach House', cluster: 'indie', album: 'Bloom', tracks: ['Space Song', 'Myth', 'Silver Soul', 'Lazuli', 'PPP'] },
  { artist: 'Men I Trust', cluster: 'indie', album: 'Untourable Album', tracks: ['Show Me How', 'Numb', 'Lauren', 'Tree Among Shrubs', 'Sugar'] },
  { artist: 'Khruangbin', cluster: 'indie', album: 'A LA SALA', tracks: ['Time (You and I)', 'People Everywhere (Still Alive)', 'White Gloves', 'May Ninth', 'August 10'] },
  { artist: 'Parcels', cluster: 'indie', album: 'Day/Night', tracks: ['Tieduprightnow', 'Lightenup', 'Overnight', 'Somethinggreater', 'Gamesofluck'] },
  { artist: 'Alvvays', cluster: 'indie', album: 'Blue Rev', tracks: ['Archie, Marry Me', 'Pharmacist', 'Belinda Says', 'After The Earthquake', 'Dreams Tonite'] },
  { artist: 'Phoebe Bridgers', cluster: 'indie', album: 'Punisher', tracks: ['Kyoto', 'Motion Sickness', 'I Know The End', 'Garden Song', 'Scott Street'] },
  { artist: 'Magdalena Bay', cluster: 'indie', album: 'Imaginal Disk', tracks: ['Image', 'Death & Romance', 'Killshot', 'Secrets (Your Fire)', 'Tunnel Vision'] },

  // Hip-Hop / R&B / Neo-Soul
  { artist: 'Frank Ocean', cluster: 'hiphop', album: 'Blonde', tracks: ['Nights', 'Pink + White', 'Self Control', 'Pyramids', 'Chanel'] },
  { artist: 'Kendrick Lamar', cluster: 'hiphop', album: 'GNX', tracks: ['luther', 'Money Trees', 'Count Me Out', 'Alright', 'N95'] },
  { artist: 'Tyler, The Creator', cluster: 'hiphop', album: 'CHROMAKOPIA', tracks: ['EARFQUAKE', 'SEE YOU AGAIN', 'GONE, GONE / THANK YOU', 'St. Chroma', 'WUSYANAME'] },
  { artist: 'SZA', cluster: 'hiphop', album: 'SOS', tracks: ['Kill Bill', 'Snooze', 'Good Days', 'Drew Barrymore', 'Saturn'] },
  { artist: 'MF DOOM', cluster: 'hiphop', album: 'Madvillainy', tracks: ['Accordion', 'All Caps', 'Rapp Snitch Knishes', 'Doomsday', 'Figaro'] },
  { artist: 'Little Simz', cluster: 'hiphop', album: 'NO THANK YOU', tracks: ['Introvert', 'Point and Kill', 'Venom', 'Gorilla', 'Silhouette'] },
  { artist: 'Anderson .Paak', cluster: 'hiphop', album: 'Malibu', tracks: ['Come Down', 'Am I Wrong', 'The Bird', 'Heart Don’t Stand a Chance', 'Tints'] },

  // Alt-Rock / Shoegaze / Post-Punk
  { artist: 'Radiohead', cluster: 'alt', album: 'In Rainbows', tracks: ['Weird Fishes / Arpeggi', 'Jigsaw Falling Into Place', 'Reckoner', 'Nude', 'All I Need'] },
  { artist: 'Fontaines D.C.', cluster: 'alt', album: 'Romance', tracks: ['Starburster', 'Favourite', 'Jackie Down The Line', 'Boys In The Better Land', 'In The Modern World'] },
  { artist: 'Arctic Monkeys', cluster: 'alt', album: 'AM', tracks: ['505', 'R U Mine?', 'Do I Wanna Know?', 'Body Paint', 'Crying Lightning'] },
  { artist: 'The Strokes', cluster: 'alt', album: 'The New Abnormal', tracks: ['The Adults Are Talking', 'Ode To The Mets', 'Reptilia', 'Someday', 'Hard To Explain'] },
  { artist: 'Deftones', cluster: 'alt', album: 'White Pony', tracks: ['Be Quiet and Drive (Far Away)', 'Change (In the House of Flies)', 'Sextape', 'Cherry Waves', 'Digital Bath'] },
  { artist: 'Turnstile', cluster: 'alt', album: 'GLOW ON', tracks: ['MYSTERY', 'HOLIDAY', 'BLACKOUT', 'UNDERWATER BOI', 'T.L.C.'] },

  // Soul / Jazz / Downtempo
  { artist: 'Nujabes', cluster: 'soul', album: 'Modal Soul', tracks: ['Feather', 'Luv(sic.) pt3', 'Aruarian Dance', 'Reflection Eternal', 'Counting Stars'] },
  { artist: 'BadBadNotGood', cluster: 'soul', album: 'Talk Memory', tracks: ['Time Moves Slow', 'Lavender', 'Beside April', 'In Your Eyes', 'Confessions'] },
  { artist: 'Cleo Sol', cluster: 'soul', album: 'Mother', tracks: ['When I’m in Your Arms', 'Sunshine', 'Promises', 'Why Don’t You', 'Know That You Are Loved'] },
  { artist: 'Thundercat', cluster: 'soul', album: 'Drunk', tracks: ['Them Changes', 'Funny Thing', 'Dragonball Durag', 'Show You The Way', 'Friend Zone'] },
  { artist: 'Sampha', cluster: 'soul', album: 'Lahai', tracks: ['Spirit 2.0', 'Blood On Me', '(No One Knows Me) Like The Piano', 'Suspended', 'Plastic 100°C'] },
  { artist: 'Blood Orange', cluster: 'soul', album: 'Negro Swan', tracks: ['Charcoal Baby', 'Champagne Coast', 'Jewelry', 'Best to You', 'Saint'] },
  { artist: 'Sade', cluster: 'soul', album: 'Love Deluxe', tracks: ['No Ordinary Love', 'Kiss of Life', 'Smooth Operator', 'Cherish the Day', 'Like a Tattoo'] },
];

const PERSONA_PROFILES = [
  { name: 'After-Hours Crate Digger', clusters: ['electronic', 'hiphop', 'soul'] as const, peakHours: [22, 23, 0, 1, 2] },
  { name: 'Golden-Hour Indie Cruiser', clusters: ['indie', 'alt', 'soul'] as const, peakHours: [17, 18, 19, 20, 21] },
  { name: 'Sunrise Focus Architect', clusters: ['soul', 'indie', 'electronic'] as const, peakHours: [6, 7, 8, 9, 10] },
  { name: 'Midday Riff Chaser', clusters: ['alt', 'indie', 'hiphop'] as const, peakHours: [11, 12, 13, 14, 15] },
  { name: 'Neon Club Nocturne', clusters: ['electronic', 'alt', 'hiphop'] as const, peakHours: [23, 0, 1, 2, 3] },
];

const PLATFORMS = ['ios', 'macos', 'windows', 'android', 'web'];

function createRng(seed: number) {
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates a realistic, randomized 4-year synthetic Spotify Extended History dataset (2023–2026)
 * so every demo launch feels alive, authentic, and uniquely tailored.
 */
export function generateRandomDemoDataset(explicitSeed?: number): IngestSummary {
  const seed =
    explicitSeed ??
    ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
  const rand = createRng(seed);

  const profile = PERSONA_PROFILES[Math.floor(rand() * PERSONA_PROFILES.length)];

  // Split artists into preferred clusters vs eclectic background
  const preferred = shuffle(
    ARTIST_CATALOG.filter((a) => (profile.clusters as readonly string[]).includes(a.cluster)),
    rand
  );
  const others = shuffle(
    ARTIST_CATALOG.filter((a) => !(profile.clusters as readonly string[]).includes(a.cluster)),
    rand
  );

  // Pick 16–22 active artists for this synthetic listener
  const pool = [...preferred.slice(0, 13), ...others.slice(0, 7)];

  // Split into returning comfort favorites (heard 2023–2026) and 2026 fresh discoveries!
  const discoveryRatio = 0.28 + rand() * 0.34; // 28%..62% fresh artists in 2026
  const numDiscoveries = Math.max(4, Math.round(pool.length * discoveryRatio));
  const shuffledPool = shuffle(pool, rand);
  const discoverySet = new Set(shuffledPool.slice(0, numDiscoveries).map((a) => a.artist));

  // Assign Zipf-like popularity weights for 2026
  const ranked2026 = shuffle(pool, rand);
  const weights2026 = ranked2026.map((_, idx) => 1 / Math.pow(idx + 1.25, 1.08));
  const weightSum2026 = weights2026.reduce((a, b) => a + b, 0);

  // Choose special signature moments for 2026:
  const obsessionArtist = ranked2026[Math.floor(rand() * 3)]; // One of top 3
  const obsessionStreakDays = 16 + Math.floor(rand() * 21); // 16..36 consecutive days
  const obsessionStartMonth = 2 + Math.floor(rand() * 7); // Mar..Sep
  const obsessionStartDay = 1 + Math.floor(rand() * 14);

  const loyalArtist = ranked2026[1 + Math.floor(rand() * 4)]; // Top 2..5 artist with ~97% completion
  const skipVillainArtist = ranked2026[5 + Math.floor(rand() * 8)];
  const skipVillainTrack = skipVillainArtist.tracks[Math.floor(rand() * skipVillainArtist.tracks.length)];

  const bingeArtist = ranked2026[Math.floor(rand() * 4)];
  const bingeTrack = bingeArtist.tracks[0];
  const bingePlaysCount = 14 + Math.floor(rand() * 19); // 14..32 plays in one day

  // Build hourly probability distribution anchored around the persona's chronotype
  const hourWeights = new Array<number>(24).fill(0.4);
  for (let h = 0; h < 24; h++) {
    if (profile.peakHours.includes(h)) {
      hourWeights[h] = 4.2 + rand() * 1.8;
    } else if (
      profile.peakHours.some((ph) => Math.min(Math.abs(ph - h), 24 - Math.abs(ph - h)) <= 2)
    ) {
      hourWeights[h] = 1.9 + rand() * 0.9;
    } else if (h >= 3 && h <= 5 && !profile.peakHours.includes(h)) {
      hourWeights[h] = 0.08;
    } else {
      hourWeights[h] = 0.7 + rand() * 0.5;
    }
  }
  const hourWeightSum = hourWeights.reduce((a, b) => a + b, 0);

  const pickHour = (): number => {
    let r = rand() * hourWeightSum;
    for (let h = 0; h < 24; h++) {
      r -= hourWeights[h];
      if (r <= 0) return h;
    }
    return profile.peakHours[0];
  };

  const pickArtist2026 = (): CatalogArtist => {
    let r = rand() * weightSum2026;
    for (let i = 0; i < ranked2026.length; i++) {
      r -= weights2026[i];
      if (r <= 0) return ranked2026[i];
    }
    return ranked2026[0];
  };

  const pickTrack = (a: CatalogArtist): string => {
    // Heavily favor first two tracks for realistic top-track separation
    const r = rand();
    if (r < 0.36) return a.tracks[0];
    if (r < 0.62) return a.tracks[1];
    return a.tracks[2 + Math.floor(rand() * (a.tracks.length - 2))];
  };

  const events: PlayEvent[] = [];
  const primaryPlatform = PLATFORMS[Math.floor(rand() * 3)];

  // 1. Generate prior years (2023–2025) exclusively using returning comfort artists
  const comfortArtists = pool.filter((a) => !discoverySet.has(a.artist));
  const priorYears = [2023, 2024, 2025];
  for (const yr of priorYears) {
    const count = 1400 + Math.floor(rand() * 900);
    for (let i = 0; i < count; i++) {
      const a = comfortArtists[Math.floor(Math.pow(rand(), 1.45) * comfortArtists.length)];
      const track = pickTrack(a);
      const dayOfYear = Math.floor(rand() * 365);
      const hour = pickHour();
      const minute = Math.floor(rand() * 60);
      const ts = new Date(yr, 0, 1 + dayOfYear, hour, minute, Math.floor(rand() * 60)).getTime();
      const isSkip = rand() < 0.16;
      const msPlayed = isSkip
        ? 4_000 + Math.floor(rand() * 21_000)
        : 155_000 + Math.floor(rand() * 145_000);

      events.push({
        ts,
        msPlayed,
        track,
        artist: a.artist,
        album: a.album,
        skipped: isSkip,
        platform: rand() < 0.72 ? primaryPlatform : PLATFORMS[Math.floor(rand() * PLATFORMS.length)],
        source: 'spotify-extended',
      });
    }
  }

  // 2. Generate rich 2026 year (Jan 1 – Nov 29, 2026) ~6,200–9,400 plays (~22k–38k minutes)
  const plays2026 = 6200 + Math.floor(rand() * 3200);
  const maxDay2026 = 332; // up to Nov 28, 2026

  for (let i = 0; i < plays2026; i++) {
    const a = pickArtist2026();
    const track = pickTrack(a);
    const dayOfYear = Math.floor(rand() * maxDay2026);
    const hour = pickHour();
    const minute = Math.floor(rand() * 60);
    const ts = new Date(2026, 0, 1 + dayOfYear, hour, minute, Math.floor(rand() * 60)).getTime();

    const skipProb = a.artist === loyalArtist.artist ? 0.025 : 0.17;
    const isSkip = rand() < skipProb;
    const msPlayed = isSkip
      ? 3_500 + Math.floor(rand() * 22_000)
      : 165_000 + Math.floor(rand() * 140_000);

    events.push({
      ts,
      msPlayed,
      track,
      artist: a.artist,
      album: a.album,
      skipped: isSkip,
      platform: rand() < 0.75 ? primaryPlatform : PLATFORMS[Math.floor(rand() * PLATFORMS.length)],
      source: 'spotify-extended',
    });
  }

  // 3. Inject authentic Obsession Streak for obsessionArtist in 2026
  const streakBase = new Date(2026, obsessionStartMonth, obsessionStartDay, 12, 0, 0).getTime();
  for (let d = 0; d < obsessionStreakDays; d++) {
    const playsToday = 3 + Math.floor(rand() * 7);
    for (let p = 0; p < playsToday; p++) {
      const hour = pickHour();
      const dt = new Date(streakBase + d * 86_400_000);
      dt.setHours(hour, Math.floor(rand() * 60), Math.floor(rand() * 60));
      events.push({
        ts: dt.getTime(),
        msPlayed: 185_000 + Math.floor(rand() * 95_000),
        track: pickTrack(obsessionArtist),
        artist: obsessionArtist.artist,
        album: obsessionArtist.album,
        skipped: false,
        platform: primaryPlatform,
        source: 'spotify-extended',
      });
    }
  }

  // 4. Inject a memorable Biggest Listening Day & Single-Day Track Binge in 2026
  const bingeMonth = 4 + Math.floor(rand() * 6);
  const bingeDay = 5 + Math.floor(rand() * 20);
  for (let p = 0; p < bingePlaysCount; p++) {
    const dt = new Date(2026, bingeMonth, bingeDay, 10 + Math.floor((p / bingePlaysCount) * 12), Math.floor(rand() * 55));
    events.push({
      ts: dt.getTime(),
      msPlayed: 205_000 + Math.floor(rand() * 65_000),
      track: bingeTrack,
      artist: bingeArtist.artist,
      album: bingeArtist.album,
      skipped: false,
      platform: primaryPlatform,
      source: 'spotify-extended',
    });
  }
  // Extra marathon tracks on that same loudest day
  for (let p = 0; p < 58; p++) {
    const a = ranked2026[Math.floor(rand() * 5)];
    const dt = new Date(2026, bingeMonth, bingeDay, 8 + Math.floor(rand() * 15), Math.floor(rand() * 59));
    events.push({
      ts: dt.getTime(),
      msPlayed: 195_000 + Math.floor(rand() * 85_000),
      track: pickTrack(a),
      artist: a.artist,
      album: a.album,
      skipped: false,
      platform: primaryPlatform,
      source: 'spotify-extended',
    });
  }

  // 5. Inject Skip Villain signature track (lots of quick skips!)
  const villainSkips = 28 + Math.floor(rand() * 28);
  for (let s = 0; s < villainSkips; s++) {
    const dayOfYear = Math.floor(rand() * maxDay2026);
    const dt = new Date(2026, 0, 1 + dayOfYear, pickHour(), Math.floor(rand() * 59));
    events.push({
      ts: dt.getTime(),
      msPlayed: 3_000 + Math.floor(rand() * 14_000),
      track: skipVillainTrack,
      artist: skipVillainArtist.artist,
      album: skipVillainArtist.album,
      skipped: true,
      platform: primaryPlatform,
      source: 'spotify-extended',
    });
  }

  events.sort((a, b) => a.ts - b.ts);
  const shortPlayCount = events.filter((e) => e.msPlayed < 30_000).length;

  return {
    events,
    podcastCount: 18 + Math.floor(rand() * 42),
    shortPlayCount,
    ignoredFiles: [],
    detectedSources: ['spotify-extended'],
    hasSkipTelemetry: true,
    yearsAvailable: getAvailableYears(events),
    isDemo: true,
    demoSeed: seed,
    demoPersonaName: profile.name,
  };
}
