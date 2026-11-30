import { normalizeKey } from '../engine/normalize';

export interface ResolvedTrackPreview {
  track: string;
  artist: string;
  previewUrl: string;
  artworkUrl?: string;
}

const previewCache = new Map<string, ResolvedTrackPreview | null>();
const inflightRequests = new Map<string, Promise<ResolvedTrackPreview | null>>();

interface ITunesResult {
  trackName?: string;
  artistName?: string;
  previewUrl?: string;
  artworkUrl100?: string;
}

interface DeezerResult {
  title?: string;
  preview?: string;
  artist?: { name?: string };
  album?: { cover_medium?: string; cover_big?: string };
}

function cleanQuery(str: string): string {
  return str
    .replace(/\s*[-–—]\s*\d{4}\s*remaster.*$/i, '')
    .replace(/\s*\(feat\.[^)]*\)/gi, '')
    .replace(/\s*\(remaster[^)]*\)/gi, '')
    .replace(/\s*\(Catalog #\d+\)/gi, '')
    .trim();
}

function jsonpRequest<T>(url: string, cbParam: string, timeoutMs = 3500): Promise<T | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const cbName = `__unspun_jp_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    const script = document.createElement('script');
    const win = window as unknown as Record<string, unknown>;
    let settled = false;

    const finish = (val: T | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      delete win[cbName];
      script.remove();
      resolve(val);
    };

    const timer = window.setTimeout(() => finish(null), timeoutMs);

    win[cbName] = (data: T) => finish(data);
    script.onerror = () => finish(null);

    const sep = url.includes('?') ? '&' : '?';
    script.src = `${url}${sep}${cbParam}=${cbName}`;
    document.head.appendChild(script);
  });
}

async function searchDeezer(artist: string, track: string): Promise<ResolvedTrackPreview | null> {
  const q = `${cleanQuery(artist)} ${cleanQuery(track)}`.trim();
  const url = `https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=4&output=jsonp`;
  const data = await jsonpRequest<{ data?: DeezerResult[] }>(url, 'callback', 3200);
  const items = (data?.data ?? []).filter((d) => typeof d.preview === 'string' && d.preview.length > 0);
  if (items.length === 0) return null;

  const firstWord = normalizeKey(artist).split(' ')[0] ?? '';
  const best =
    items.find((d) => normalizeKey(d.artist?.name ?? '').includes(firstWord)) ?? items[0];

  if (!best?.preview) return null;
  return {
    artist,
    track,
    previewUrl: best.preview,
    artworkUrl: best.album?.cover_big || best.album?.cover_medium,
  };
}

async function searchITunes(artist: string, track: string): Promise<ResolvedTrackPreview | null> {
  const q = `${cleanQuery(artist)} ${cleanQuery(track)}`.trim();
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=4`;

  let results: ITunesResult[] = [];
  try {
    const controller = new AbortController();
    const t = window.setTimeout(() => controller.abort(), 3000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(t);
    if (res.ok) {
      const json = (await res.json()) as { results?: ITunesResult[] };
      results = json.results ?? [];
    }
  } catch {
    const jsonp = await jsonpRequest<{ results?: ITunesResult[] }>(url, 'callback', 3000);
    results = jsonp?.results ?? [];
  }

  const withPreview = results.filter((r) => typeof r.previewUrl === 'string' && r.previewUrl.length > 0);
  if (withPreview.length === 0) return null;

  const firstWord = normalizeKey(artist).split(' ')[0] ?? '';
  const best =
    withPreview.find((r) => normalizeKey(r.artistName ?? '').includes(firstWord)) ?? withPreview[0];

  if (!best?.previewUrl) return null;
  return {
    artist,
    track,
    previewUrl: best.previewUrl,
    artworkUrl: best.artworkUrl100?.replace('100x100bb', '600x600bb'),
  };
}

/**
 * Resolves a real 30-second audio preview URL quickly by racing Deezer JSONP + iTunes Search.
 */
export async function resolveTrackPreview(
  artist: string,
  track: string,
  spotifyPreviewUrl?: string
): Promise<ResolvedTrackPreview | null> {
  const key = `${normalizeKey(artist)}::${normalizeKey(track)}`;

  if (spotifyPreviewUrl) {
    const resolved: ResolvedTrackPreview = {
      artist,
      track,
      previewUrl: spotifyPreviewUrl,
    };
    previewCache.set(key, resolved);
    return resolved;
  }

  if (previewCache.has(key)) {
    return previewCache.get(key) ?? null;
  }

  const existing = inflightRequests.get(key);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const winner = await new Promise<ResolvedTrackPreview | null>((resolve) => {
        let pending = 2;
        let done = false;

        const handle = (res: ResolvedTrackPreview | null) => {
          if (done) return;
          if (res) {
            done = true;
            resolve(res);
            return;
          }
          pending -= 1;
          if (pending === 0) {
            done = true;
            resolve(null);
          }
        };

        void searchDeezer(artist, track).then(handle);
        void searchITunes(artist, track).then(handle);
      });

      if (winner) {
        previewCache.set(key, winner);
        return winner;
      }

      const artistFallback = await searchDeezer(artist, '');
      previewCache.set(key, artistFallback);
      return artistFallback;
    } catch {
      previewCache.set(key, null);
      return null;
    } finally {
      inflightRequests.delete(key);
    }
  })();

  inflightRequests.set(key, promise);
  return promise;
}

// Tiny silent WAV data URI used to synchronously unlock a persistent Audio element on iOS/Android tap
const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

/**
 * Persistent single-element HTML5 Audio player engineered specifically for iOS Safari & Android Chrome:
 * Once unlocked synchronously inside any user tap, swapping `.src` across all slides works reliably
 * without triggering mobile autoplay blocks, with smooth volume fade-ins.
 */
export class WrappedMusicPlayer {
  private audio: HTMLAudioElement;
  private activeUrl: string | null = null;
  private fadeTimer: number | null = null;
  private targetVolume = 0.2;
  private muted = false;
  private paused = false;
  private unlocked = false;

  constructor() {
    this.audio = new Audio();
    this.audio.loop = true;
    this.audio.preload = 'auto';
    this.audio.setAttribute('playsinline', 'true');
    this.audio.volume = this.targetVolume;
  }

  /**
   * Call synchronously inside a click/pointer handler to unlock audio on iOS Safari & Android.
   */
  public unlockFromGesture() {
    if (this.unlocked) return;
    this.unlocked = true;
    if (!this.activeUrl) {
      this.audio.src = SILENT_WAV;
      this.audio.volume = 0.01;
      void this.audio
        .play()
        .then(() => {
          if (!this.activeUrl) this.audio.pause();
        })
        .catch(() => {
          this.unlocked = false;
        });
    } else if (!this.paused && !this.muted) {
      this.audio.muted = false;
      void this.audio.play().catch(() => {
        this.unlocked = false;
      });
    }
  }

  public setVolume(normalized: number) {
    const clamped = Math.max(0, Math.min(1, normalized));
    this.targetVolume = Math.pow(clamped, 1.75);
    if (this.fadeTimer === null) {
      this.audio.volume = this.targetVolume;
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.audio.muted = muted;
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.audio.pause();
    } else if (!this.muted && this.activeUrl) {
      void this.audio.play().catch(() => {});
    }
  }

  public async playUrl(url: string): Promise<boolean> {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }

    if (this.activeUrl === url) {
      this.audio.muted = this.muted;
      if (!this.paused && this.audio.paused) {
        try {
          await this.audio.play();
          this.unlocked = true;
          return true;
        } catch {
          return false;
        }
      }
      return !this.audio.paused;
    }

    this.activeUrl = url;
    this.audio.src = url;
    this.audio.currentTime = 0;
    this.audio.muted = this.muted;
    this.audio.volume = 0.02;

    let started = false;
    if (!this.paused) {
      try {
        await this.audio.play();
        started = true;
        this.unlocked = true;
      } catch {
        started = false;
      }
    }

    if (started) {
      // Smooth 420ms fade-in (note: iOS ignores .volume changes and uses hardware buttons, which is fine!)
      const steps = 14;
      let step = 0;
      this.fadeTimer = window.setInterval(() => {
        step++;
        const t = Math.min(1, step / steps);
        this.audio.volume = Math.min(1, 0.02 + t * Math.max(0, this.targetVolume - 0.02));
        if (step >= steps && this.fadeTimer !== null) {
          window.clearInterval(this.fadeTimer);
          this.fadeTimer = null;
        }
      }, 30);
    }

    return started;
  }

  public stop() {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    this.activeUrl = null;
  }
}
