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

interface ITunesResponse {
  results?: ITunesResult[];
}

function cleanQuery(str: string): string {
  return str
    .replace(/\s*[-–—]\s*\d{4}\s*remaster.*$/i, '')
    .replace(/\s*\(feat\.[^)]*\)/gi, '')
    .replace(/\s*\(remaster[^)]*\)/gi, '')
    .trim();
}

function jsonpITunesSearch(term: string): Promise<ITunesResponse> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('No DOM for JSONP'));
      return;
    }
    const cbName = `__unspun_it_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    const script = document.createElement('script');
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error('iTunes JSONP timeout'));
    }, 6000);

    const win = window as unknown as Record<string, unknown>;
    const cleanup = () => {
      clearTimeout(timeout);
      delete win[cbName];
      script.remove();
    };

    win[cbName] = (data: ITunesResponse) => {
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      cleanup();
      reject(new Error('iTunes JSONP error'));
    };

    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=5&callback=${cbName}`;
    script.src = url;
    document.head.appendChild(script);
  });
}

async function queryITunes(term: string): Promise<ITunesResponse> {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=5`;
  try {
    const res = await fetch(url);
    if (res.ok) {
      return (await res.json()) as ITunesResponse;
    }
  } catch {
    // Fallback to CORS-immune JSONP
  }
  return jsonpITunesSearch(term);
}

function pickBestMatch(
  results: ITunesResult[],
  artist: string,
  track: string
): ITunesResult | null {
  const withPreview = results.filter((r) => typeof r.previewUrl === 'string' && r.previewUrl.length > 0);
  if (withPreview.length === 0) return null;

  const normArtist = normalizeKey(artist);
  const normTrack = normalizeKey(cleanQuery(track));

  // Prefer result matching both artist & track closely
  const exact = withPreview.find(
    (r) =>
      normalizeKey(r.artistName ?? '').includes(normArtist.split(' ')[0] ?? '') &&
      normalizeKey(r.trackName ?? '').includes(normTrack.split(' ')[0] ?? '')
  );
  if (exact) return exact;

  const artistMatch = withPreview.find((r) =>
    normalizeKey(r.artistName ?? '').includes(normArtist.split(' ')[0] ?? '')
  );
  return artistMatch ?? withPreview[0];
}

/**
 * Resolves a real 30-second audio preview URL (using Spotify preview_url if available,
 * otherwise Apple iTunes Search API with automatic JSONP fallback).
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
      const term = `${cleanQuery(artist)} ${cleanQuery(track)}`;
      const data = await queryITunes(term);
      let match = pickBestMatch(data.results ?? [], artist, track);

      // Fallback search by artist only if exact track title didn't match
      if (!match) {
        const artistData = await queryITunes(cleanQuery(artist));
        match = pickBestMatch(artistData.results ?? [], artist, '');
      }

      if (!match || !match.previewUrl) {
        previewCache.set(key, null);
        return null;
      }

      const resolved: ResolvedTrackPreview = {
        artist,
        track,
        previewUrl: match.previewUrl,
        artworkUrl: match.artworkUrl100?.replace('100x100bb', '600x600bb'),
      };
      previewCache.set(key, resolved);
      return resolved;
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

/**
 * Dual-deck HTML5 Audio player with silky volume crossfades between slides,
 * just like Spotify Wrapped's continuous soundtrack!
 */
export class WrappedMusicPlayer {
  private activeAudio: HTMLAudioElement | null = null;
  private activeUrl: string | null = null;
  private fadeTimer: number | null = null;
  private targetVolume = 0.2;
  private muted = false;
  private paused = false;

  public setVolume(normalized: number) {
    const clamped = Math.max(0, Math.min(1, normalized));
    // Perceptual curve so 35% slider feels like comfortable background music
    this.targetVolume = Math.pow(clamped, 1.75);
    if (this.activeAudio && this.fadeTimer === null) {
      this.activeAudio.volume = this.targetVolume;
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.activeAudio) {
      this.activeAudio.muted = muted;
    }
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (!this.activeAudio) return;
    if (paused) {
      this.activeAudio.pause();
    } else if (!this.muted) {
      void this.activeAudio.play().catch(() => {});
    }
  }

  public async playUrl(url: string): Promise<boolean> {
    if (this.activeUrl === url && this.activeAudio) {
      this.activeAudio.muted = this.muted;
      if (!this.paused && this.activeAudio.paused) {
        try {
          await this.activeAudio.play();
          return true;
        } catch {
          return false;
        }
      }
      return !this.activeAudio.paused;
    }

    const outgoing = this.activeAudio;
    const incoming = new Audio(url);
    incoming.loop = true;
    incoming.preload = 'auto';
    incoming.volume = 0;
    incoming.muted = this.muted;

    this.activeAudio = incoming;
    this.activeUrl = url;

    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }

    let started = false;
    if (!this.paused) {
      try {
        await incoming.play();
        started = true;
      } catch {
        // Autoplay blocked until next click/tap
        started = false;
      }
    }

    const steps = 16;
    let step = 0;
    const outStartVol = outgoing ? outgoing.volume : 0;

    this.fadeTimer = window.setInterval(() => {
      step++;
      const t = Math.min(1, step / steps);
      if (this.activeAudio === incoming) {
        incoming.volume = Math.min(1, t * this.targetVolume);
      }
      if (outgoing) {
        outgoing.volume = Math.max(0, (1 - t) * outStartVol);
      }
      if (step >= steps) {
        if (this.fadeTimer !== null) {
          window.clearInterval(this.fadeTimer);
          this.fadeTimer = null;
        }
        if (outgoing) {
          outgoing.pause();
          outgoing.src = '';
        }
      }
    }, 32);

    return started;
  }

  public stop() {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio.src = '';
      this.activeAudio = null;
    }
    this.activeUrl = null;
  }
}
