import type { ExportFormatId, ExportThemeId, RecapStats } from '../../types';
import { normalizeKey } from '../../engine/normalize';
import { EXPORT_THEMES, type ExportThemeConfig } from './themes';

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function drawHeroPortrait(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  artistName: string,
  x: number,
  y: number,
  size: number,
  radius: number,
  theme: ExportThemeConfig
) {
  ctx.save();

  // Midnight Vinyl: draw sleek dark vinyl disc peeking out to the right!
  if (theme.id === 'midnight-vinyl') {
    const vx = x + size * 0.94;
    const vy = y + size * 0.5;
    const vr = size * 0.47;
    ctx.beginPath();
    ctx.arc(vx, vy, vr, 0, Math.PI * 2);
    ctx.fillStyle = '#0A0B14';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (let gr = vr * 0.42; gr < vr * 0.92; gr += 18) {
      ctx.beginPath();
      ctx.arc(vx, vy, gr, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(vx, vy, vr * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(vx, vy, vr * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = '#0A0B14';
    ctx.fill();
  }

  // Soft elevation shadow
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Clip rounded square
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.clip();

  if (img) {
    if (theme.id === 'brutalist-mono') {
      ctx.filter = 'grayscale(100%) contrast(116%)';
    }
    // Cover-crop square
    const aspect = img.width / Math.max(1, img.height);
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;
    if (aspect > 1) {
      sw = img.height;
      sx = (img.width - sw) / 2;
    } else if (aspect < 1) {
      sh = img.width;
      sy = (img.height - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, size, size);
    ctx.filter = 'none';
  } else {
    // Sleek generative gradient emblem fallback
    const g = ctx.createLinearGradient(x, y, x + size, y + size);
    g.addColorStop(0, theme.accent);
    g.addColorStop(1, theme.accentSecondary);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, size, size);

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(x + size * 0.78, y + size * 0.24, size * 0.42, 0, Math.PI * 2);
    ctx.fill();

    const initials = artistName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('');
    ctx.fillStyle = theme.id === 'paper-zine' ? '#FFF8EE' : '#09090D';
    ctx.font = `700 ${Math.round(size * 0.32)}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials || 'U', x + size / 2, y + size / 2 + 4);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  ctx.restore();

  // Crisp subtle hairline border
  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.strokeStyle = theme.isLight ? 'rgba(17,17,22,0.18)' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function drawAtmosphericBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: ExportThemeConfig
) {
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, w, h);

  if (theme.id === 'acid-editorial') {
    // Lush Spotify-Wrapped-grade sweeping aurora gradient
    const g1 = ctx.createRadialGradient(w * 0.16, h * 0.16, 40, w * 0.16, h * 0.16, w * 0.95);
    g1.addColorStop(0, 'rgba(225, 29, 116, 0.58)');
    g1.addColorStop(0.5, 'rgba(109, 40, 217, 0.26)');
    g1.addColorStop(1, 'rgba(9, 9, 13, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const g2 = ctx.createRadialGradient(w * 0.88, h * 0.82, 40, w * 0.88, h * 0.82, w * 0.82);
    g2.addColorStop(0, 'rgba(216, 255, 62, 0.34)');
    g2.addColorStop(0.55, 'rgba(30, 215, 96, 0.10)');
    g2.addColorStop(1, 'rgba(9, 9, 13, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);

    // Subtle organic orbital rings
    ctx.strokeStyle = 'rgba(255,255,255,0.065)';
    ctx.lineWidth = 2;
    [260, 380, 500].forEach((r) => {
      ctx.beginPath();
      ctx.arc(w * 0.85, h * 0.14, r, 0, Math.PI * 2);
      ctx.stroke();
    });
  } else if (theme.id === 'midnight-vinyl') {
    const g1 = ctx.createRadialGradient(w * 0.22, h * 0.2, 40, w * 0.22, h * 0.2, w * 0.9);
    g1.addColorStop(0, 'rgba(255, 122, 198, 0.42)');
    g1.addColorStop(0.55, 'rgba(56, 189, 248, 0.16)');
    g1.addColorStop(1, 'rgba(7, 9, 25, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const g2 = ctx.createRadialGradient(w * 0.84, h * 0.78, 40, w * 0.84, h * 0.78, w * 0.82);
    g2.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
    g2.addColorStop(1, 'rgba(7, 9, 25, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
  } else if (theme.id === 'paper-zine') {
    // Warm museum-grade archival cream with clean vermilion accent bar
    const g = ctx.createRadialGradient(w * 0.86, h * 0.1, 20, w * 0.86, h * 0.1, w * 0.7);
    g.addColorStop(0, 'rgba(230, 59, 46, 0.18)');
    g.addColorStop(1, 'rgba(244, 239, 230, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, 0, w, 18);
  } else {
    // Brutalist Mono architectural grid lines
    ctx.strokeStyle = 'rgba(244, 244, 240, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, w - 72, h - 72);
  }
}

function drawMicroNoise(ctx: CanvasRenderingContext2D, w: number, h: number, light: boolean) {
  ctx.save();
  ctx.globalAlpha = light ? 0.032 : 0.04;
  for (let i = 0; i < 4800; i++) {
    const x = (i * 197.3) % w;
    const y = (i * 431.7) % h;
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#000000';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
}

function drawMiniRadialClock(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  hourlyPlays: number[],
  theme: ExportThemeConfig
) {
  const maxVal = Math.max(...hourlyPlays, 1);
  const innerRadius = outerRadius * 0.36;

  ctx.save();
  ctx.strokeStyle = theme.isLight ? 'rgba(21,21,25,0.14)' : 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2);
  ctx.stroke();

  for (let h = 0; h < 24; h++) {
    const angle = (h / 24) * Math.PI * 2 - Math.PI / 2;
    const ratio = hourlyPlays[h] / maxVal;
    const len = innerRadius + (outerRadius - innerRadius) * (0.18 + ratio * 0.82);

    ctx.strokeStyle = ratio > 0.65 ? theme.accent : theme.accentSecondary;
    ctx.globalAlpha = 0.35 + ratio * 0.65;
    ctx.lineWidth = Math.max(4, outerRadius * 0.085);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * innerRadius, cy + Math.sin(angle) * innerRadius);
    ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
    ctx.stroke();
  }
  ctx.restore();
}

function renderStory9x16(
  ctx: CanvasRenderingContext2D,
  stats: RecapStats,
  theme: ExportThemeConfig,
  heroImg: HTMLImageElement | null
) {
  const w = 1080;
  const h = 1920;
  const pad = 76;
  const isMono = theme.id === 'brutalist-mono';
  const topArtist = stats.topArtists[0];
  const ruleColor = theme.isLight ? 'rgba(21,21,25,0.16)' : 'rgba(255,255,255,0.14)';

  drawAtmosphericBackdrop(ctx, w, h, theme);

  // Header metadata row
  ctx.fillStyle = theme.accent;
  ctx.font = `700 26px "JetBrains Mono", monospace`;
  ctx.fillText(`UNSPUN // ${stats.scopeLabel.toUpperCase()}`, pad, 114);

  const pillText = stats.isLiveSpotifySnapshot ? 'SPOTIFY LIVE' : stats.vibeTag;
  ctx.font = `700 20px "JetBrains Mono", monospace`;
  const pillW = ctx.measureText(pillText).width + 42;
  drawRoundedRect(ctx, w - pad - pillW, 82, pillW, 44, isMono ? 0 : 22);
  ctx.fillStyle = theme.isLight ? theme.ink : 'rgba(255,255,255,0.12)';
  ctx.fill();
  ctx.fillStyle = theme.isLight ? theme.bg : theme.accent;
  ctx.fillText(pillText, w - pad - pillW + 21, 111);

  // MAGAZINE COVER HERO: Real #1 Artist Portrait + Bold Name
  const imgSize = 360;
  const imgX = pad;
  const imgY = 178;
  drawHeroPortrait(
    ctx,
    heroImg,
    topArtist?.artist ?? 'Unspun',
    imgX,
    imgY,
    imgSize,
    isMono ? 0 : 32,
    theme
  );

  // Right of portrait (or below when Midnight Vinyl disc peeks right)
  const heroTextX = theme.id === 'midnight-vinyl' ? pad : pad + imgSize + 48;
  const heroTextY = theme.id === 'midnight-vinyl' ? 616 : 264;
  const heroMaxW = theme.id === 'midnight-vinyl' ? w - pad * 2 : w - heroTextX - pad;

  ctx.fillStyle = theme.accent;
  ctx.font = `700 22px "JetBrains Mono", monospace`;
  ctx.fillText('#1 TOP ARTIST', heroTextX, heroTextY);

  const artistTitle = topArtist?.artist ?? 'Your Sound';
  ctx.fillStyle = theme.ink;
  ctx.font =
    theme.displayFont === 'Instrument Serif'
      ? `400 92px "Instrument Serif", Georgia, serif`
      : `700 72px "Space Grotesk", sans-serif`;

  // Clean 2-line wrap for long artist names so diacritics & names never truncate awkwardly
  const words = artistTitle.split(/\s+/);
  const lines: string[] = [];
  let curr = '';
  for (const word of words) {
    const test = curr ? `${curr} ${word}` : word;
    if (ctx.measureText(test).width <= heroMaxW || !curr) {
      curr = test;
    } else {
      lines.push(curr);
      curr = word;
    }
  }
  if (curr) lines.push(curr);

  const lineH = theme.displayFont === 'Instrument Serif' ? 92 : 80;
  lines.slice(0, 2).forEach((ln, idx) => {
    ctx.fillText(fitText(ctx, ln, heroMaxW), heroTextX, heroTextY + 86 + idx * lineH);
  });

  const subY = heroTextY + 86 + Math.min(2, lines.length) * lineH + 14;
  ctx.fillStyle = theme.mutedInk;
  ctx.font = `500 28px "Space Grotesk", sans-serif`;
  const heroSub = stats.isLiveSpotifySnapshot
    ? `Anthem · ${topArtist?.topTrack ?? stats.topTracks[0]?.track ?? ''}`
    : `${topArtist?.hours ?? 0} hrs · ${topArtist?.sharePercent ?? 0}% of your year`;
  ctx.fillText(fitText(ctx, heroSub, heroMaxW), heroTextX, subY);

  // Clean Editorial Divider
  const listTopY = theme.id === 'midnight-vinyl' ? 840 : 620;
  ctx.strokeStyle = ruleColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, listTopY);
  ctx.lineTo(w - pad, listTopY);
  ctx.stroke();

  // BORDERLESS TWO-COLUMN SWISS EDITORIAL LIST (ZERO CLUNKY BOXES!)
  const colGap = 54;
  const colW = (w - pad * 2 - colGap) / 2;
  const rightX = pad + colW + colGap;

  // Vertical hairline separating columns
  ctx.beginPath();
  ctx.moveTo(pad + colW + colGap / 2, listTopY + 34);
  ctx.lineTo(pad + colW + colGap / 2, listTopY + 660);
  ctx.stroke();

  // Column 1: Top Artists
  ctx.fillStyle = theme.accent;
  ctx.font = `700 22px "JetBrains Mono", monospace`;
  ctx.fillText('TOP ARTISTS', pad, listTopY + 62);

  stats.topArtists.slice(0, 5).forEach((a, idx) => {
    const ry = listTopY + 148 + idx * 108;
    ctx.fillStyle = idx === 0 ? theme.accent : theme.mutedInk;
    ctx.font = `700 28px "JetBrains Mono", monospace`;
    ctx.fillText(`${idx + 1}`, pad, ry);

    ctx.fillStyle = theme.ink;
    ctx.font = idx === 0 ? `700 34px "Space Grotesk", sans-serif` : `600 30px "Space Grotesk", sans-serif`;
    ctx.fillText(fitText(ctx, a.artist, colW - 50), pad + 46, ry);

    if (!stats.isLiveSpotifySnapshot) {
      ctx.fillStyle = theme.mutedInk;
      ctx.font = `500 21px "JetBrains Mono", monospace`;
      ctx.fillText(`${a.hours}h · ${a.sharePercent}%`, pad + 46, ry + 32);
    } else {
      ctx.fillStyle = theme.mutedInk;
      ctx.font = `500 20px "Space Grotesk", sans-serif`;
      ctx.fillText(fitText(ctx, a.topTrack, colW - 50), pad + 46, ry + 32);
    }
  });

  // Column 2: Top Tracks
  ctx.fillStyle = theme.accent;
  ctx.font = `700 22px "JetBrains Mono", monospace`;
  ctx.fillText('TOP SONGS', rightX, listTopY + 62);

  stats.topTracks.slice(0, 5).forEach((t, idx) => {
    const ry = listTopY + 148 + idx * 108;
    ctx.fillStyle = idx === 0 ? theme.accent : theme.mutedInk;
    ctx.font = `700 28px "JetBrains Mono", monospace`;
    ctx.fillText(`${idx + 1}`, rightX, ry);

    ctx.fillStyle = theme.ink;
    ctx.font = idx === 0 ? `700 32px "Space Grotesk", sans-serif` : `600 28px "Space Grotesk", sans-serif`;
    ctx.fillText(fitText(ctx, t.track, colW - 50), rightX + 46, ry);

    ctx.fillStyle = theme.mutedInk;
    ctx.font = `500 21px "Space Grotesk", sans-serif`;
    const sub = stats.isLiveSpotifySnapshot ? t.artist : `${t.artist} · ${t.playCount}×`;
    ctx.fillText(fitText(ctx, sub, colW - 50), rightX + 46, ry + 32);
  });

  // Bottom Signature Telemetry Band
  const bottomY = listTopY + 716;
  ctx.strokeStyle = ruleColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, bottomY);
  ctx.lineTo(w - pad, bottomY);
  ctx.stroke();

  // Left: Big Stat (Minutes or Discovery Persona)
  ctx.fillStyle = theme.mutedInk;
  ctx.font = `700 20px "JetBrains Mono", monospace`;
  ctx.fillText(
    stats.isLiveSpotifySnapshot ? 'ROTATION VOLUME' : 'MINUTES LISTENED',
    pad,
    bottomY + 68
  );

  ctx.fillStyle = theme.ink;
  ctx.font =
    theme.displayFont === 'Instrument Serif'
      ? `400 124px "Instrument Serif", Georgia, serif`
      : `700 108px "Space Grotesk", sans-serif`;
  ctx.fillText(stats.totalMinutes.toLocaleString('en-US'), pad, bottomY + 186);

  ctx.fillStyle = theme.accent;
  ctx.font = `700 24px "JetBrains Mono", monospace`;
  ctx.fillText(
    `${stats.totalHours} HRS  ·  ${stats.uniqueArtists} ARTISTS`,
    pad,
    bottomY + 236
  );

  // Right: Mini Radial Chronotype Clock + Archetype
  const clockCx = w - pad - 102;
  const clockCy = bottomY + 148;
  drawMiniRadialClock(ctx, clockCx, clockCy, 94, stats.chronotype.hourlyPlays, theme);

  ctx.textAlign = 'right';
  ctx.fillStyle = theme.mutedInk;
  ctx.font = `700 20px "JetBrains Mono", monospace`;
  ctx.fillText('CHRONOTYPE', clockCx - 122, bottomY + 114);

  ctx.fillStyle = theme.ink;
  ctx.font = `700 38px "Space Grotesk", sans-serif`;
  ctx.fillText(stats.chronotype.archetype, clockCx - 122, bottomY + 162);

  ctx.fillStyle = theme.accent;
  ctx.font = `600 22px "JetBrains Mono", monospace`;
  ctx.fillText(stats.chronotype.windowLabel, clockCx - 122, bottomY + 202);
  ctx.textAlign = 'left';

  // Clean unwatermarked footer
  ctx.fillStyle = theme.mutedInk;
  ctx.font = `500 22px "JetBrains Mono", monospace`;
  ctx.fillText('UNSPUN · LOCAL-FIRST MUSIC RECAP', pad, h - 66);
  ctx.textAlign = 'right';
  ctx.fillText(stats.scopeLabel.toUpperCase(), w - pad, h - 66);
  ctx.textAlign = 'left';

  drawMicroNoise(ctx, w, h, theme.isLight);
}

function renderSocial16x9(
  ctx: CanvasRenderingContext2D,
  stats: RecapStats,
  theme: ExportThemeConfig,
  heroImg: HTMLImageElement | null
) {
  const w = 1200;
  const h = 630;
  const pad = 56;
  const isMono = theme.id === 'brutalist-mono';
  const topArtist = stats.topArtists[0];
  const ruleColor = theme.isLight ? 'rgba(21,21,25,0.16)' : 'rgba(255,255,255,0.14)';

  drawAtmosphericBackdrop(ctx, w, h, theme);

  // Left: Hero Portrait + Artist + Minutes
  ctx.fillStyle = theme.accent;
  ctx.font = `700 18px "JetBrains Mono", monospace`;
  ctx.fillText(`UNSPUN // ${stats.scopeLabel.toUpperCase()}`, pad, 74);

  drawHeroPortrait(
    ctx,
    heroImg,
    topArtist?.artist ?? 'Unspun',
    pad,
    102,
    240,
    isMono ? 0 : 24,
    theme
  );

  ctx.fillStyle = theme.accent;
  ctx.font = `700 15px "JetBrains Mono", monospace`;
  ctx.fillText('#1 ARTIST', pad, 382);

  ctx.fillStyle = theme.ink;
  ctx.font = `700 40px "Space Grotesk", sans-serif`;
  ctx.fillText(fitText(ctx, topArtist?.artist ?? '—', 410), pad, 430);

  ctx.fillStyle = theme.mutedInk;
  ctx.font = `600 18px "JetBrains Mono", monospace`;
  ctx.fillText(
    `${stats.totalMinutes.toLocaleString('en-US')} MIN · ${stats.chronotype.archetype.toUpperCase()}`,
    pad,
    472
  );

  // Mini radial clock bottom-left
  drawMiniRadialClock(ctx, pad + 42, 540, 36, stats.chronotype.hourlyPlays, theme);
  ctx.fillStyle = theme.ink;
  ctx.font = `600 18px "Space Grotesk", sans-serif`;
  ctx.fillText(
    `${stats.chronotype.windowSharePercent}% · ${stats.chronotype.windowLabel}`,
    pad + 96,
    546
  );

  // Right: Clean Borderless 2-Column Top 5 Artists + Songs
  const rightStart = 510;
  ctx.strokeStyle = ruleColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rightStart - 28, 66);
  ctx.lineTo(rightStart - 28, h - 66);
  ctx.stroke();

  const colW = (w - rightStart - pad - 32) / 2;

  ctx.fillStyle = theme.accent;
  ctx.font = `700 16px "JetBrains Mono", monospace`;
  ctx.fillText('TOP ARTISTS', rightStart, 88);

  stats.topArtists.slice(0, 5).forEach((a, idx) => {
    const ry = 148 + idx * 88;
    ctx.fillStyle = idx === 0 ? theme.accent : theme.mutedInk;
    ctx.font = `700 18px "JetBrains Mono", monospace`;
    ctx.fillText(`${idx + 1}`, rightStart, ry);

    ctx.fillStyle = theme.ink;
    ctx.font = idx === 0 ? `700 22px "Space Grotesk", sans-serif` : `600 19px "Space Grotesk", sans-serif`;
    ctx.fillText(fitText(ctx, a.artist, colW - 34), rightStart + 30, ry);

    ctx.fillStyle = theme.mutedInk;
    ctx.font = `500 14px "Space Grotesk", sans-serif`;
    ctx.fillText(
      fitText(ctx, stats.isLiveSpotifySnapshot ? a.topTrack : `${a.hours}h · ${a.sharePercent}%`, colW - 34),
      rightStart + 30,
      ry + 24
    );
  });

  const col2X = rightStart + colW + 32;
  ctx.fillStyle = theme.accent;
  ctx.font = `700 16px "JetBrains Mono", monospace`;
  ctx.fillText('TOP SONGS', col2X, 88);

  stats.topTracks.slice(0, 5).forEach((t, idx) => {
    const ry = 148 + idx * 88;
    ctx.fillStyle = idx === 0 ? theme.accent : theme.mutedInk;
    ctx.font = `700 18px "JetBrains Mono", monospace`;
    ctx.fillText(`${idx + 1}`, col2X, ry);

    ctx.fillStyle = theme.ink;
    ctx.font = idx === 0 ? `700 21px "Space Grotesk", sans-serif` : `600 18px "Space Grotesk", sans-serif`;
    ctx.fillText(fitText(ctx, t.track, colW - 34), col2X + 30, ry);

    ctx.fillStyle = theme.mutedInk;
    ctx.font = `500 14px "Space Grotesk", sans-serif`;
    ctx.fillText(
      fitText(ctx, stats.isLiveSpotifySnapshot ? t.artist : `${t.artist} · ${t.playCount}×`, colW - 34),
      col2X + 30,
      ry + 24
    );
  });

  drawMicroNoise(ctx, w, h, theme.isLight);
}

export async function renderPosterToDataUrl(
  stats: RecapStats,
  themeId: ExportThemeId,
  format: ExportFormatId
): Promise<string> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const theme = EXPORT_THEMES[themeId];
  const width = format === 'story-9x16' ? 1080 : 1200;
  const height = format === 'story-9x16' ? 1920 : 630;

  // Attempt to load real #1 artist portrait via CORS (graceful fallback if offline/blocked)
  const topArtist = stats.topArtists[0]?.artist;
  const coverUrl = topArtist ? stats.coverArtByKey?.[normalizeKey(topArtist)] : undefined;
  const heroImg = coverUrl ? await loadCorsImage(coverUrl) : null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context.');
  }

  if (format === 'story-9x16') {
    renderStory9x16(ctx, stats, theme, heroImg);
  } else {
    renderSocial16x9(ctx, stats, theme, heroImg);
  }

  return canvas.toDataURL('image/png');
}

export async function downloadPosterPng(
  stats: RecapStats,
  themeId: ExportThemeId,
  format: ExportFormatId
): Promise<void> {
  const dataUrl = await renderPosterToDataUrl(stats, themeId, format);
  const link = document.createElement('a');
  const dims = format === 'story-9x16' ? '1080x1920' : '1200x630';
  link.download = `unspun-${stats.scopeLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${themeId}-${dims}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
