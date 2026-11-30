import { useEffect, useState, type ReactNode } from 'react';
import { motion, useSpring, useTransform } from 'motion/react';
import { hashString } from '../../engine/normalize';

export const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface OdometerProps {
  value: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
  reducedMotion?: boolean;
}

export function OdometerNumber({
  value,
  decimals = 0,
  suffix = '',
  prefix = '',
  className = '',
  reducedMotion = false,
}: OdometerProps) {
  const spring = useSpring(reducedMotion ? value : 0, {
    stiffness: 62,
    damping: 18,
    mass: 0.9,
  });

  const formatted = useTransform(spring, (latest) => {
    const fixed = decimals > 0 ? latest.toFixed(decimals) : Math.round(latest).toLocaleString('en-US');
    return `${prefix}${fixed}${suffix}`;
  });

  const [display, setDisplay] = useState(() =>
    decimals > 0
      ? `${prefix}${value.toFixed(decimals)}${suffix}`
      : `${prefix}${Math.round(value).toLocaleString('en-US')}${suffix}`
  );

  useEffect(() => {
    if (reducedMotion) {
      spring.jump(value);
      setDisplay(
        decimals > 0
          ? `${prefix}${value.toFixed(decimals)}${suffix}`
          : `${prefix}${Math.round(value).toLocaleString('en-US')}${suffix}`
      );
      return;
    }
    spring.set(0);
    const id = requestAnimationFrame(() => spring.set(value));
    const unsub = formatted.on('change', (v) => setDisplay(v));
    return () => {
      cancelAnimationFrame(id);
      unsub();
    };
  }, [value, decimals, prefix, suffix, reducedMotion, spring, formatted]);

  return <span className={`tabular-nums ${className}`}>{display}</span>;
}

interface MaskedLineProps {
  children: ReactNode;
  delay?: number;
  className?: string;
  reducedMotion?: boolean;
}

export function MaskedLine({
  children,
  delay = 0,
  className = '',
  reducedMotion = false,
}: MaskedLineProps) {
  return (
    <div className="overflow-hidden py-0.5 -my-0.5">
      <motion.div
        initial={reducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: '104%' }}
        animate={{ opacity: 1, y: '0%' }}
        transition={{
          duration: reducedMotion ? 0 : 0.68,
          delay: reducedMotion ? 0 : delay,
          ease: EDITORIAL_EASE,
        }}
        className={className}
      >
        {children}
      </motion.div>
    </div>
  );
}

interface ProceduralVinylProps {
  seedLabel: string;
  size?: number;
  accentColor?: string;
  secondaryColor?: string;
  reducedMotion?: boolean;
  className?: string;
}

export function ProceduralVinyl({
  seedLabel,
  size = 152,
  accentColor = '#d8ff3e',
  secondaryColor = '#ff3d8b',
  reducedMotion = false,
  className = '',
}: ProceduralVinylProps) {
  const h = hashString(seedLabel);
  const hue1 = h % 360;
  const hue2 = (hue1 + 78) % 360;
  const initials = seedLabel
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      className={`relative shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    >
      {/* Ambient aura */}
      <div
        className="absolute -inset-3 rounded-full blur-2xl opacity-45"
        style={{
          background: `conic-gradient(from ${hue1}deg, ${accentColor}, ${secondaryColor}, hsl(${hue2}, 90%, 60%), ${accentColor})`,
        }}
      />
      {/* Spinning vinyl disc */}
      <svg
        viewBox="0 0 200 200"
        className={`relative w-full h-full drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)] ${
          reducedMotion ? '' : 'animate-vinyl'
        }`}
      >
        <defs>
          <radialGradient id={`vgrad-${h}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#1b1b24" />
            <stop offset="68%" stopColor="#0d0d13" />
            <stop offset="100%" stopColor="#050508" />
          </radialGradient>
          <linearGradient id={`sheen-${h}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.0" />
            <stop offset="55%" stopColor={accentColor} stopOpacity="0.18" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id={`lbl-${h}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={accentColor} />
            <stop offset="100%" stopColor={secondaryColor} />
          </linearGradient>
        </defs>

        <circle cx="100" cy="100" r="97" fill={`url(#vgrad-${h})`} stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
        {/* Grooves */}
        {[88, 80, 72, 64, 56, 48].map((r, i) => (
          <circle
            key={r}
            cx="100"
            cy="100"
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={i % 2 === 0 ? '0.9' : '0.5'}
            strokeDasharray={i === 2 ? '30 8' : undefined}
          />
        ))}
        {/* Iridescent light sheen */}
        <circle cx="100" cy="100" r="96" fill={`url(#sheen-${h})`} />
        {/* Center label */}
        <circle cx="100" cy="100" r="35" fill={`url(#lbl-${h})`} />
        <circle cx="100" cy="100" r="31" fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth="1" />
        <text
          x="100"
          y="105"
          textAnchor="middle"
          fill="#09090d"
          fontSize="16"
          fontWeight="800"
          fontFamily="Syne, sans-serif"
          letterSpacing="0.06em"
        >
          {initials || 'UN'}
        </text>
        {/* Spindle hole */}
        <circle cx="100" cy="100" r="6" fill="#08080c" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
      </svg>
    </div>
  );
}
