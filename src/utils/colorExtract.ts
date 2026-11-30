export type AdaptivePalette = [string, string, string, string];

const paletteCache = new Map<string, AdaptivePalette>();

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (v: number) =>
    Math.round(Math.max(0, Math.min(255, (v + m) * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Samples dominant vibrant colors from a real artist/album cover image on a tiny
 * 24x24 offscreen canvas (zero dependencies, <15ms, graceful null fallback if CORS fails).
 */
export function extractAdaptivePalette(imageUrl: string): Promise<AdaptivePalette | null> {
  if (!imageUrl || typeof document === 'undefined') return Promise.resolve(null);
  if (paletteCache.has(imageUrl)) {
    return Promise.resolve(paletteCache.get(imageUrl)!);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 3000);

    img.onload = () => {
      clearTimeout(timer);
      try {
        const size = 24;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        // Bucket hues into 12 sectors weighted by saturation & mid-lightness
        const buckets = Array.from({ length: 12 }, () => ({
          weight: 0,
          hueSum: 0,
          satSum: 0,
          count: 0,
        }));

        for (let i = 0; i < data.length; i += 4) {
          const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
          if (l < 0.08 || l > 0.92 || s < 0.14) continue;
          const idx = Math.floor(h / 30) % 12;
          const w = s * (1 - Math.abs(l - 0.52) * 1.4);
          buckets[idx].weight += w;
          buckets[idx].hueSum += h * w;
          buckets[idx].satSum += s * w;
          buckets[idx].count += 1;
        }

        const ranked = buckets
          .filter((b) => b.weight > 0)
          .sort((a, b) => b.weight - a.weight);

        if (ranked.length === 0) {
          resolve(null);
          return;
        }

        const primaryHue = ranked[0].hueSum / ranked[0].weight;
        const secondaryBucket =
          ranked.find((b) => {
            const h2 = b.hueSum / b.weight;
            const diff = Math.min(Math.abs(h2 - primaryHue), 360 - Math.abs(h2 - primaryHue));
            return diff >= 45;
          }) ?? ranked[0];
        const secondaryHue =
          secondaryBucket !== ranked[0]
            ? secondaryBucket.hueSum / secondaryBucket.weight
            : (primaryHue + 135) % 360;

        const palette: AdaptivePalette = [
          hslToHex(primaryHue, 0.45, 0.07),      // Deep rich background
          hslToHex(primaryHue, 0.88, 0.6),       // Vibrant primary highlight
          hslToHex(secondaryHue, 0.82, 0.56),    // Vibrant secondary accent
          hslToHex((primaryHue + 32) % 360, 0.9, 0.64), // Warm harmonic bloom
        ];

        paletteCache.set(imageUrl, palette);
        resolve(palette);
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };

    img.src = imageUrl;
  });
}
