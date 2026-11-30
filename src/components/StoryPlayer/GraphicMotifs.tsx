import { useState } from 'react';
import { motion } from 'motion/react';
import { hashString } from '../../engine/normalize';

interface MarqueeProps {
  text: string;
  className?: string;
  reverse?: boolean;
  fast?: boolean;
  reducedMotion?: boolean;
}

export function KineticMarquee({
  text,
  className = '',
  reverse = false,
  fast = false,
  reducedMotion = false,
}: MarqueeProps) {
  const animClass = reducedMotion
    ? 'flex whitespace-nowrap'
    : reverse
    ? 'animate-marquee-reverse'
    : fast
    ? 'animate-marquee-fast'
    : 'animate-marquee';

  const items = Array.from({ length: 8 }).map((_, i) => (
    <span key={i} className="inline-flex items-center gap-5 pr-5 shrink-0">
      <span>{text}</span>
      <span className="opacity-40">•</span>
    </span>
  ));

  return (
    <div className={`overflow-hidden select-none pointer-events-none ${className}`}>
      <div className={animClass}>
        <div className="flex shrink-0">{items}</div>
        <div className="flex shrink-0" aria-hidden="true">
          {items}
        </div>
      </div>
    </div>
  );
}

interface GenerativeAlbumCoverProps {
  seed: string;
  size?: number;
  imageUrl?: string;
  rounded?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  className?: string;
}

const COVER_PALETTES: [string, string, string][] = [
  ['#FF2E7E', '#FF8A3D', '#181024'],
  ['#1ED760', '#0A2E1D', '#D2FF28'],
  ['#6D28D9', '#EC4899', '#0F0B1F'],
  ['#0EA5E9', '#6366F1', '#081226'],
  ['#F97316', '#FACC15', '#1C110A'],
  ['#14B8A6', '#38BDF8', '#061A1D'],
];

const RADIUS_CLASS = {
  sm: 'rounded-md',
  md: 'rounded-lg',
  lg: 'rounded-xl',
  xl: 'rounded-2xl',
  full: 'rounded-full',
};

/**
 * Sleek high-res Spotify artwork renderer with refined editorial gradient fallback
 * when offline or when artwork isn't available.
 */
export function GenerativeAlbumCover({
  seed,
  size = 96,
  imageUrl,
  rounded = 'lg',
  className = '',
}: GenerativeAlbumCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const h = hashString(seed);
  const pal = COVER_PALETTES[h % COVER_PALETTES.length];
  const angle = (h % 6) * 45 + 25;
  const initials = seed
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const radClass = RADIUS_CLASS[rounded];

  if (imageUrl && !imgFailed) {
    return (
      <div
        className={`relative overflow-hidden shrink-0 bg-black/20 ${radClass} ${className}`}
        style={{ width: size, height: size }}
      >
        <img
          src={imageUrl}
          alt={seed}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover block"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden shrink-0 flex items-center justify-center select-none ${radClass} ${className}`}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(${angle}deg, ${pal[0]} 0%, ${pal[1]} 65%, ${pal[2]} 100%)`,
      }}
    >
      {/* Subtle geometric light disc */}
      <div
        className="absolute -top-1/3 -right-1/3 w-full h-full rounded-full opacity-35 blur-md"
        style={{ backgroundColor: pal[1] }}
      />
      <span
        className="relative font-bold tracking-tight text-white/95 drop-shadow-sm"
        style={{ fontSize: Math.max(12, Math.round(size * 0.3)) }}
      >
        {initials || 'U'}
      </span>
    </div>
  );
}

/**
 * Subtle organic animated orbital rings (Spotify Wrapped 2024–2025 graphic motif).
 */
export function AmbientRings({
  color = 'rgba(255,255,255,0.12)',
  reducedMotion = false,
  className = '',
}: {
  color?: string;
  reducedMotion?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 400 400"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      {[85, 130, 175, 220].map((r, i) => (
        <motion.circle
          key={r}
          cx="200"
          cy="200"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={i === 1 ? '1.5' : '1'}
          strokeDasharray={i % 2 === 1 ? '6 10' : undefined}
          animate={
            reducedMotion
              ? undefined
              : {
                  scale: [1, 1.035, 1],
                  rotate: i % 2 === 0 ? [0, 360] : [360, 0],
                }
          }
          transition={{
            scale: { duration: 6 + i * 1.5, repeat: Infinity, ease: 'easeInOut' },
            rotate: { duration: 48 + i * 14, repeat: Infinity, ease: 'linear' },
          }}
          style={{ transformOrigin: '200px 200px' }}
        />
      ))}
    </svg>
  );
}
