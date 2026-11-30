export type DataSource =
  | 'spotify-extended'
  | 'spotify-account'
  | 'lastfm-csv'
  | 'listenbrainz'
  | 'apple-music'
  | 'youtube-music'
  | 'navidrome'
  | 'jellyfin';

export interface PlayEvent {
  ts: number;          // Unix timestamp (ms, UTC)
  msPlayed: number;    // Listening duration in milliseconds
  track: string;
  artist: string;
  album?: string;
  skipped?: boolean;   // Available in Spotify Extended History
  platform?: string;   // e.g., "windows", "android", "ios"
  source: DataSource;
  uri?: string;        // Canonical track identifier when available
}

export interface CustomDateRange {
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD
  label?: string;
}

export type TimeScope =
  | { kind: 'year'; year: number }
  | { kind: 'all' }
  | { kind: 'range'; range: CustomDateRange };

export type SpotifyTimeRange = 'short_term' | 'medium_term' | 'long_term';

export interface SpotifySnapshotBundle {
  displayName: string;
  ranges: Record<SpotifyTimeRange, PlayEvent[]>;
  coverArtByKey: Record<string, string>; // normalized artist or artist::track -> image URL
  previewUrlByKey: Record<string, string>; // normalized artist::track -> audio preview URL
}

export interface IngestSummary {
  events: PlayEvent[];
  podcastCount: number;
  shortPlayCount: number;
  ignoredFiles: string[];
  detectedSources: DataSource[];
  hasSkipTelemetry: boolean;
  yearsAvailable: number[];
  isDemo?: boolean;
  demoSeed?: number;
  demoPersonaName?: string;
  liveSourceLabel?: string; // e.g., "ListenBrainz (@alice)" or "Spotify Live"
  isLiveSpotifySnapshot?: boolean;
  spotifySnapshot?: SpotifySnapshotBundle;
  coverArtByKey?: Record<string, string>;
  previewUrlByKey?: Record<string, string>;
}

export interface ArtistStat {
  artist: string;
  totalMs: number;
  hours: number;
  minutes: number;
  playCount: number;
  sharePercent: number;
  topTrack: string;
  accentHue: number;
}

export interface TrackStat {
  track: string;
  artist: string;
  album?: string;
  totalMs: number;
  minutes: number;
  playCount: number;
  maxSingleDayPlays: number;
  maxSingleDayDate: string;
}

export interface StreakStat {
  artist: string;
  days: number;
  startDate: string; // YYYY-MM-DD local
  endDate: string;   // YYYY-MM-DD local
  totalPlays: number;
  totalMinutes: number;
  dailyCounts: { date: string; plays: number }[];
}

export interface ChronotypeStat {
  hourlyPlays: number[];     // length 24, index 0 = 12am
  hourlyMinutes: number[];   // length 24
  peakHour: number;
  archetype: string;
  subtitle: string;
  windowLabel: string;
  windowSharePercent: number;
}

export interface SkipLoyaltyStat {
  hasTelemetry: boolean;
  overallSkipRate: number; // 0..100
  mostSkippedTrack: {
    track: string;
    artist: string;
    skipCount: number;
    totalAttempts: number;
    skipRate: number;
  } | null;
  mostLoyalArtist: {
    artist: string;
    completionRate: number;
    playCount: number;
    avgMinutesPerPlay: number;
  } | null;
}

export interface DiscoveryStat {
  hasPriorHistory: boolean;
  newArtistPercent: number;
  returningArtistPercent: number;
  newArtistCount: number;
  returningArtistCount: number;
  topDiscoveries: { artist: string; hours: number; firstHeardDate: string }[];
  topComfort: { artist: string; hours: number; yearsActive: number }[];
  personaLabel: string;
  personaCaption: string;
}

export interface BiggestDayStat {
  date: string;       // YYYY-MM-DD
  formattedDate: string;
  totalMinutes: number;
  hours: number;
  playCount: number;
  topArtist: string;
}

export interface RecapStats {
  scopeLabel: string; // e.g., "2026" or "All-Time"
  year: number | 'all';
  totalMs: number;
  totalMinutes: number;
  totalHours: number;
  totalDaysEquivalent: number;
  totalPlays: number;
  uniqueArtists: number;
  uniqueTracks: number;
  activeDays: number;
  longestListeningStreakDays: number;
  biggestDay: BiggestDayStat;
  topArtists: ArtistStat[];
  topTracks: TrackStat[];
  soundtrackPool: { track: string; artist: string }[];
  biggestSingleDayBinge: {
    track: string;
    artist: string;
    plays: number;
    date: string;
    formattedDate: string;
  } | null;
  obsessionStreak: StreakStat | null;
  chronotype: ChronotypeStat;
  skipLoyalty: SkipLoyaltyStat;
  discovery: DiscoveryStat;
  seedPalette: [string, string, string, string];
  vibeTag: string;
  coverArtByKey?: Record<string, string>;
  previewUrlByKey?: Record<string, string>;
  isLiveSpotifySnapshot?: boolean;
}

export type ExportThemeId = 'acid-editorial' | 'midnight-vinyl' | 'paper-zine' | 'brutalist-mono';

export type ExportFormatId = 'story-9x16' | 'social-16x9';

export interface WorkerProgressMessage {
  type: 'progress';
  stage: string;
  percent: number;
  filesProcessed: number;
  totalFiles: number;
}

export interface WorkerResultMessage {
  type: 'result';
  summary: IngestSummary;
}

export interface WorkerErrorMessage {
  type: 'error';
  message: string;
}

export type IngestWorkerMessage =
  | WorkerProgressMessage
  | WorkerResultMessage
  | WorkerErrorMessage;
