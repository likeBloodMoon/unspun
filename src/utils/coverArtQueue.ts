import { normalizeKey } from '../engine/normalize';
import { getCachedCoverArtMap, saveCachedCoverArt } from '../storage/vault';

interface CoverLookupItem {
  artist: string;
  track?: string;
}

function jsonpLookup(term: string): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const cb = `__unspun_art_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    const script = document.createElement('script');
    const win = window as unknown as Record<string, unknown>;
    const timer = window.setTimeout(() => {
      cleanup();
      resolve(null);
    }, 5000);

    const cleanup = () => {
      clearTimeout(timer);
      delete win[cb];
      script.remove();
    };

    win[cb] = (data: { results?: { artworkUrl100?: string }[] }) => {
      cleanup();
      const art = data?.results?.[0]?.artworkUrl100;
      resolve(art ? art.replace('100x100bb', '600x600bb') : null);
    };

    script.onerror = () => {
      cleanup();
      resolve(null);
    };

    script.src = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=1&callback=${cb}`;
    document.head.appendChild(script);
  });
}

async function fetchSingleCover(artist: string, track?: string): Promise<string | null> {
  const term = track ? `${artist} ${track}` : artist;
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=1`;
  try {
    const res = await fetch(url);
    if (res.ok) {
      const json = (await res.json()) as { results?: { artworkUrl100?: string }[] };
      const art = json.results?.[0]?.artworkUrl100;
      if (art) return art.replace('100x100bb', '600x600bb');
    }
  } catch {
    return jsonpLookup(term);
  }
  return null;
}

/**
 * Opt-in, rate-limited keyless cover art fetcher strictly for the visible Top 5–10 items.
 * Caches every resolved URL in IndexedDB so repeat loads make zero network requests.
 */
export async function fetchOptInCoverArt(
  items: CoverLookupItem[],
  existing: Record<string, string>,
  onUpdate: (key: string, url: string) => void,
  signal?: AbortSignal
): Promise<void> {
  const cached = await getCachedCoverArtMap();
  const merged = { ...cached, ...existing };

  // Emit cached items immediately
  for (const [k, v] of Object.entries(cached)) {
    if (!existing[k]) onUpdate(k, v);
  }

  // Strictly cap to top 10 unique lookups per invocation
  const queue: { key: string; artist: string; track?: string }[] = [];
  const seen = new Set<string>();

  for (const item of items) {
    const aKey = normalizeKey(item.artist);
    const key = item.track ? `${aKey}::${normalizeKey(item.track)}` : aKey;
    if (seen.has(key) || merged[key]) continue;
    seen.add(key);
    queue.push({ key, artist: item.artist, track: item.track });
    if (queue.length >= 10) break;
  }

  for (let i = 0; i < queue.length; i++) {
    if (signal?.aborted) return;
    const job = queue[i];
    const url = await fetchSingleCover(job.artist, job.track);
    if (signal?.aborted) return;
    if (url) {
      await saveCachedCoverArt(job.key, url);
      onUpdate(job.key, url);
    }
    // Gentle 320ms rate-limit spacing
    if (i < queue.length - 1) {
      await new Promise((r) => setTimeout(r, 320));
    }
  }
}
