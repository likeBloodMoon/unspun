import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';

interface Tilt3DCardProps {
  children: ReactNode;
  holographic?: boolean;
  maxTilt?: number;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * Tactile 3D perspective tilt card with live cursor-tracking specular sheen
 * and optional iridescent holographic foil reflection.
 */
export function Tilt3DCard({
  children,
  holographic = false,
  maxTilt = 11,
  reducedMotion = false,
  className = '',
}: Tilt3DCardProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    const ry = (px - 0.5) * maxTilt * 2;
    const rx = (0.5 - py) * maxTilt * 2;
    setTilt({ rx, ry, gx: px * 100, gy: py * 100, active: true });
  };

  const handleLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  return (
    <div style={{ perspective: 900 }} className={className}>
      <motion.div
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        animate={{ rotateX: tilt.rx, rotateY: tilt.ry }}
        transition={{ type: 'spring', stiffness: 260, damping: 22, mass: 0.6 }}
        style={{ transformStyle: 'preserve-3d' }}
        className="relative"
      >
        {children}

        {/* Specular glossy reflection + optional holographic rainbow foil */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
          style={{
            opacity: tilt.active ? (holographic ? 0.42 : 0.28) : 0,
            mixBlendMode: holographic ? 'color-dodge' : 'overlay',
            background: holographic
              ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.85) 0%, rgba(210,255,40,0.45) 22%, rgba(255,61,154,0.35) 48%, rgba(56,189,248,0.3) 70%, transparent 90%)`
              : `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.75) 0%, transparent 62%)`,
          }}
        />
      </motion.div>
    </div>
  );
}

/**
 * Lightweight 60fps HTML5 Canvas confetti burst for celebratory reveals (e.g. nailing Guess Your #1).
 */
export function ConfettiBurst({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 420;
    const h = canvas.clientHeight || 760;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    const colors = ['#D2FF28', '#FF2E93', '#38BDF8', '#FFE600', '#1ED760', '#FFFFFF'];
    const particles = Array.from({ length: 68 }, () => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
      const speed = 6 + Math.random() * 11;
      return {
        x: w * 0.5 + (Math.random() - 0.5) * 60,
        y: h * 0.42,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        size: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
      };
    });

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.34;
        p.vx *= 0.985;
        p.rot += p.vrot;
        p.life -= 0.014;
        if (p.life <= 0) continue;
        alive++;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        ctx.restore();
      }
      if (alive > 0) rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-40 h-full w-full"
    />
  );
}

/**
 * Subtle living harmonic pulse halo around hero artwork whenever real music is playing.
 */
export function BeatPulseHalo({
  playing,
  color = '#D2FF28',
  reducedMotion = false,
}: {
  playing: boolean;
  color?: string;
  reducedMotion?: boolean;
}) {
  if (!playing || reducedMotion) return null;
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute -inset-3 rounded-3xl blur-2xl"
      style={{ backgroundColor: color }}
      animate={{ scale: [0.96, 1.12, 0.98], opacity: [0.32, 0.62, 0.34] }}
      transition={{ duration: 1.05, repeat: Infinity, ease: 'easeInOut' }}
    />
  );
}
