import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Compass,
  Crown,
  Download,
  Flame,
  Heart,
  Layers,
  Repeat,
  RotateCcw,
  Shuffle,
  SkipForward,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { CustomDateRange, ExportFormatId, ExportThemeId, PlayEvent, RecapStats } from '../../types';
import { computeEraComparison } from '../../engine/eraCompare';
import { computeArtistSprint } from '../../engine/sprint';
import { computeFourSeasons } from '../../engine/seasons';
import { formatShortDate, hashString, normalizeKey } from '../../engine/normalize';
import { EDITORIAL_EASE, MaskedLine, OdometerNumber } from './MotionPrimitives';
import { AmbientRings, GenerativeAlbumCover, KineticMarquee } from './GraphicMotifs';
import { BeatPulseHalo, ConfettiBurst, Tilt3DCard } from './DelightPrimitives';
import type { AdaptivePalette } from '../../utils/colorExtract';
import { THEME_LIST } from '../ExportCard/themes';
import { downloadPosterPng, renderPosterToDataUrl } from '../ExportCard/renderPoster';
import { playClickPop } from '../../utils/sound';

export interface SlideCommonProps {
  stats: RecapStats;
  reducedMotion: boolean;
  musicPlaying?: boolean;
  adaptivePalette?: AdaptivePalette | null;
}

/* ============================================================================
 * SLIDE 1: THE SCALE — Cinematic 2-Beat Reveal (Suspense -> Drop)
 * ========================================================================== */
export function SlideScale({ stats, reducedMotion }: SlideCommonProps) {
  const [beat, setBeat] = useState<1 | 2>(reducedMotion ? 2 : 1);

  useEffect(() => {
    if (reducedMotion) {
      setBeat(2);
      return;
    }
    setBeat(1);
    const t = window.setTimeout(() => setBeat(2), 1150);
    return () => clearTimeout(t);
  }, [stats.scopeLabel, stats.totalMinutes, reducedMotion]);

  return (
    <div
      className="relative h-full w-full overflow-hidden text-[#0B120C] flex flex-col justify-between"
      style={{
        background:
          'radial-gradient(circle at 85% 15%, #EAFF6B 0%, #C8FF00 42%, #8CE600 100%)',
      }}
    >
      {/* Subtle animated orbital light rings */}
      <AmbientRings
        color="rgba(11, 18, 12, 0.1)"
        reducedMotion={reducedMotion}
        className="absolute -right-28 -top-16 w-[380px] h-[380px]"
      />
      <div
        className="absolute -bottom-32 -left-24 w-96 h-96 rounded-full blur-3xl opacity-35 pointer-events-none"
        style={{ background: '#00B86B' }}
      />

      {/* Expanding shockwave ring on Beat 2 drop */}
      {beat === 2 && !reducedMotion && (
        <motion.div
          aria-hidden="true"
          initial={{ scale: 0.2, opacity: 0.55 }}
          animate={{ scale: 2.6, opacity: 0 }}
          transition={{ duration: 0.95, ease: EDITORIAL_EASE }}
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full border-2 border-[#0B120C]"
        />
      )}

      {/* Top Editorial Meta */}
      <div className="relative z-10 px-6 pt-14 flex items-center justify-between">
        <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-[#0B120C]/65">
          01 / {stats.scopeLabel}
        </span>
        <span className="rounded-full bg-[#0B120C] text-[#D8FF3E] px-3 py-1 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.14em]">
          {stats.isLiveSpotifySnapshot ? 'SPOTIFY LIVE' : stats.vibeTag}
        </span>
      </div>

      {/* Main Typographic Statement — 2-Beat Choreography */}
      <div className="relative z-10 px-6 my-auto">
        {beat === 1 ? (
          <motion.div
            key="beat-1"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
            className="space-y-2"
          >
            <div className="font-mono-tabular text-xs font-bold uppercase tracking-[0.22em] text-[#0B120C]/55">
              REWINDING {stats.scopeLabel}…
            </div>
            <p className="font-bold tracking-[-0.04em] text-4xl sm:text-5xl leading-[1.02] text-[#0B120C]">
              {stats.isLiveSpotifySnapshot
                ? 'Your soundtrack never stopped spinning.'
                : 'You didn’t just press play.'}
            </p>
            <p className="font-editorial italic text-3xl text-[#0B120C]/75">
              You lived inside the music.
            </p>
          </motion.div>
        ) : (
          <motion.div
            key="beat-2"
            initial={reducedMotion ? false : { opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.65, ease: EDITORIAL_EASE }}
          >
            <MaskedLine reducedMotion={reducedMotion} delay={0.02}>
              <p className="font-editorial italic text-[28px] sm:text-[32px] leading-tight text-[#0B120C]/80">
                {stats.isLiveSpotifySnapshot ? 'Your sound, right now' : 'You pressed play for'}
              </p>
            </MaskedLine>

            <div className="mt-1">
              <div className="font-bold tracking-[-0.055em] leading-[0.94] text-[clamp(4.1rem,15vw,5.6rem)] text-[#0B120C]">
                <OdometerNumber value={stats.totalMinutes} reducedMotion={reducedMotion} />
              </div>
              <div className="font-bold tracking-[-0.03em] text-2xl sm:text-3xl text-[#0B120C]/90 mt-1">
                {stats.isLiveSpotifySnapshot ? 'est. minutes in rotation.' : 'minutes of music.'}
              </div>
            </div>

            {/* Clean Swiss Hairline Stat Trio */}
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22, duration: 0.55, ease: EDITORIAL_EASE }}
              className="mt-8 pt-5 border-t border-[#0B120C]/20 grid grid-cols-3 gap-3"
            >
              {[
                { label: 'HOURS', val: stats.totalHours, dec: 1 },
                { label: 'ARTISTS', val: stats.uniqueArtists, dec: 0 },
                { label: 'TRACKS', val: stats.uniqueTracks, dec: 0 },
              ].map((item) => (
                <div key={item.label}>
                  <div className="font-bold tracking-[-0.03em] text-2xl sm:text-3xl text-[#0B120C] leading-none">
                    <OdometerNumber value={item.val} decimals={item.dec} reducedMotion={reducedMotion} />
                  </div>
                  <div className="font-mono-tabular text-[10px] font-bold tracking-[0.16em] text-[#0B120C]/55 mt-1.5">
                    {item.label}
                  </div>
                </div>
              ))}
            </motion.div>
          </motion.div>
        )}
      </div>

      {/* Bottom Feature Card — Loudest Day */}
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: beat === 2 ? 1 : 0, y: beat === 2 ? 0 : 20 }}
        transition={{ delay: beat === 2 ? 0.34 : 0, duration: 0.55, ease: EDITORIAL_EASE }}
        className="relative z-10 mx-5 mb-6 rounded-2xl bg-[#0B120C] text-white px-5 py-4 flex items-center justify-between gap-4 shadow-[0_18px_40px_rgba(11,18,12,0.28)]"
      >
        <div className="min-w-0">
          <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.18em] text-[#C8FF00]">
            {stats.isLiveSpotifySnapshot
              ? `TOP ROTATION · ${stats.scopeLabel}`
              : `LOUDEST DAY · ${stats.biggestDay.formattedDate}`}
          </div>
          <div className="font-bold text-base sm:text-lg leading-snug truncate mt-0.5">
            {stats.biggestDay.topArtist}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-bold text-xl leading-none text-[#C8FF00] tabular-nums">
            {stats.biggestDay.hours}h
          </div>
          <div className="font-mono-tabular text-[10px] text-white/55 mt-0.5">
            {stats.biggestDay.playCount} plays
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ============================================================================
 * SLIDE 2: TOP 5 ARTISTS — Interactive "Guess Your #1" Mini-Game + Leaderboard
 * ========================================================================== */
interface SlideTopArtistsProps extends SlideCommonProps {
  onInteractiveHoldChange?: (holding: boolean) => void;
}

export function SlideTopArtists({
  stats,
  reducedMotion,
  musicPlaying = false,
  adaptivePalette,
  onInteractiveHoldChange,
}: SlideTopArtistsProps) {
  const top = stats.topArtists[0];
  const maxHours = Math.max(...stats.topArtists.map((a) => a.hours), 1);

  const canQuiz = stats.topArtists.length >= 3;
  const [guessedArtist, setGuessedArtist] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(!canQuiz);

  // Deterministically shuffle 3 contenders (#1, #2, #3) so #1 isn't always first!
  const contenders = useMemo(() => {
    const trio = stats.topArtists.slice(0, 3);
    if (trio.length < 3) return trio;
    const h = hashString(`${stats.scopeLabel}::${trio[0].artist}`);
    const orders = [
      [1, 0, 2],
      [2, 1, 0],
      [0, 2, 1],
      [1, 2, 0],
    ];
    const pick = orders[h % orders.length];
    return pick.map((i) => trio[i]);
  }, [stats.topArtists, stats.scopeLabel]);

  useEffect(() => {
    onInteractiveHoldChange?.(!revealed);
    return () => onInteractiveHoldChange?.(false);
  }, [revealed, onInteractiveHoldChange]);

  const handleGuess = (artistName: string) => {
    setGuessedArtist(artistName);
    setRevealed(true);
  };

  const isCorrect = Boolean(guessedArtist && top && guessedArtist === top.artist);

  return (
    <div
      className="relative h-full w-full overflow-hidden text-white flex flex-col justify-between"
      style={{
        background: adaptivePalette
          ? `linear-gradient(165deg, ${adaptivePalette[1]} 0%, ${adaptivePalette[2]}55 40%, ${adaptivePalette[0]} 78%, #0B0912 100%)`
          : 'linear-gradient(165deg, #E11D74 0%, #6D1B5C 36%, #140D1E 74%, #0B0912 100%)',
      }}
    >
      {/* Celebratory Canvas Confetti Burst when you nail Guess Your #1! */}
      <ConfettiBurst active={revealed && isCorrect && !reducedMotion} />
      {/* Subtle luminous radial glow behind hero portrait */}
      <div
        className="absolute -top-12 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full blur-3xl opacity-50 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #FF6B9D 0%, transparent 72%)' }}
      />
      <AmbientRings
        color="rgba(255,255,255,0.09)"
        reducedMotion={reducedMotion}
        className="absolute -top-24 -right-24 w-[320px] h-[320px]"
      />

      {/* Top Kicker */}
      <div className="relative z-10 px-6 pt-14 flex items-center justify-between">
        <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-white/75">
          02 / TOP ARTISTS
        </span>
        {revealed && top ? (
          <span className="rounded-full bg-white/14 backdrop-blur-md px-3 py-1 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-white">
            {stats.isLiveSpotifySnapshot ? stats.scopeLabel : `${top.sharePercent}% OF YOUR YEAR`}
          </span>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setRevealed(true);
            }}
            className="rounded-full bg-white/12 hover:bg-white/20 px-3 py-1 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-white/85 cursor-pointer"
          >
            Skip Quiz →
          </button>
        )}
      </div>

      {!revealed ? (
        /* INTERACTIVE "GUESS YOUR #1" MINI-GAME */
        <div
          className="relative z-10 px-6 my-auto space-y-5"
          onClick={(e) => e.stopPropagation()}
        >
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D2FF28] text-[#0B120C] px-3 py-1 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em]">
              <Trophy className="w-3.5 h-3.5" />
              QUICK GUESS
            </span>
            <h2 className="font-bold tracking-[-0.035em] text-3xl sm:text-4xl leading-[1.08] text-white mt-3">
              Who claimed your #1 spot in {stats.scopeLabel}?
            </h2>
            <p className="text-sm text-white/70 mt-1">
              Tap your guess to unlock your Top 5 leaderboard.
            </p>
          </div>

          <div className="space-y-2.5">
            {contenders.map((c, idx) => (
              <motion.button
                key={c.artist}
                type="button"
                initial={reducedMotion ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + idx * 0.08, duration: 0.45, ease: EDITORIAL_EASE }}
                whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                onClick={() => handleGuess(c.artist)}
                className="w-full rounded-2xl bg-white/12 hover:bg-white/22 ring-1 ring-white/20 backdrop-blur-md p-3.5 flex items-center gap-3.5 text-left transition cursor-pointer"
              >
                <GenerativeAlbumCover
                  seed={c.artist}
                  imageUrl={stats.coverArtByKey?.[normalizeKey(c.artist)]}
                  size={48}
                  rounded="full"
                  className="ring-1 ring-white/25"
                />
                <span className="font-bold text-lg text-white truncate flex-1">{c.artist}</span>
                <span className="font-mono-tabular text-xs font-bold text-[#D2FF28]">Pick →</span>
              </motion.button>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* #1 Artist Editorial Hero Spotlight */}
          {top && (
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.55, ease: EDITORIAL_EASE }}
              className="relative z-10 px-6 pt-3 pb-2 flex items-center gap-4"
            >
              <div className="relative shrink-0">
                <BeatPulseHalo
                  playing={musicPlaying}
                  color={adaptivePalette?.[1] ?? '#FF5C97'}
                  reducedMotion={reducedMotion}
                />
                <Tilt3DCard reducedMotion={reducedMotion} maxTilt={14}>
                  <GenerativeAlbumCover
                    seed={top.artist}
                    imageUrl={stats.coverArtByKey?.[normalizeKey(top.artist)]}
                    size={104}
                    rounded="xl"
                    className="relative shadow-[0_18px_40px_rgba(0,0,0,0.45)] ring-1 ring-white/25"
                  />
                </Tilt3DCard>
              </div>

              <div className="min-w-0 flex-1">
                <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.2em] text-[#D2FF28]">
                  {guessedArtist
                    ? isCorrect
                      ? '★ NAILED IT · #1 ARTIST'
                      : 'PLOT TWIST · #1 ARTIST'
                    : '#1 ARTIST'}
                </div>
                <h2 className="font-bold tracking-[-0.03em] text-[28px] sm:text-[34px] leading-[1.08] text-white mt-0.5 break-words">
                  {top.artist}
                </h2>
                <p className="font-mono-tabular text-xs text-white/75 mt-1.5">
                  {stats.isLiveSpotifySnapshot
                    ? `Top anthem · ${top.topTrack}`
                    : `${top.hours} hrs · ${top.playCount.toLocaleString('en-US')} streams`}
                </p>
              </div>
            </motion.div>
          )}

          {/* Full-Width Top 5 Leaderboard */}
          <div className="relative z-10 px-5 pb-6 pt-3 flex-1 flex flex-col justify-end gap-2">
            {stats.topArtists.map((artist, idx) => {
              const fillPct = Math.max(16, Math.round((artist.hours / maxHours) * 100));
              const isFirst = idx === 0;
              return (
                <motion.div
                  key={artist.artist}
                  initial={reducedMotion ? false : { opacity: 0, x: -24 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    delay: 0.08 + idx * 0.07,
                    duration: 0.5,
                    ease: EDITORIAL_EASE,
                  }}
                  className={`relative overflow-hidden rounded-2xl px-3.5 py-2.5 flex items-center gap-3 ${
                    isFirst
                      ? 'bg-white text-[#120B18] shadow-[0_12px_30px_rgba(0,0,0,0.35)]'
                      : 'bg-white/[0.08] text-white backdrop-blur-md'
                  }`}
                >
                  {!isFirst && (
                    <motion.div
                      initial={reducedMotion ? { width: `${fillPct}%` } : { width: '0%' }}
                      animate={{ width: `${fillPct}%` }}
                      transition={{ delay: 0.2 + idx * 0.07, duration: 0.8, ease: EDITORIAL_EASE }}
                      className="absolute inset-y-0 left-0 pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(90deg, rgba(255, 61, 139, 0.34) 0%, rgba(255, 61, 139, 0.08) 100%)',
                      }}
                    />
                  )}

                  <span
                    className={`relative font-mono-tabular font-bold text-sm w-5 text-center shrink-0 ${
                      isFirst ? 'text-[#E11D74]' : 'text-white/55'
                    }`}
                  >
                    {idx + 1}
                  </span>

                  <GenerativeAlbumCover
                    seed={artist.artist}
                    imageUrl={stats.coverArtByKey?.[normalizeKey(artist.artist)]}
                    size={40}
                    rounded="full"
                    className="relative ring-1 ring-white/20"
                  />

                  <div className="relative min-w-0 flex-1">
                    <div className="font-bold text-[15px] sm:text-base leading-snug truncate">
                      {artist.artist}
                    </div>
                    {!stats.isLiveSpotifySnapshot && (
                      <div
                        className={`font-mono-tabular text-[10px] leading-tight mt-0.5 ${
                          isFirst ? 'text-[#120B18]/60' : 'text-white/55'
                        }`}
                      >
                        {artist.sharePercent}% share
                      </div>
                    )}
                  </div>

                  <div
                    className={`relative shrink-0 font-mono-tabular font-bold text-xs ${
                      isFirst ? 'text-[#120B18]' : 'text-white/85'
                    }`}
                  >
                    {stats.isLiveSpotifySnapshot ? `#${idx + 1}` : `${artist.hours}h`}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ============================================================================
 * SLIDE 3: TOP 5 TRACKS — Archival Editorial Cream + Vermilion Accent
 * ========================================================================== */
export function SlideTopTracks({ stats, reducedMotion }: SlideCommonProps) {
  const top = stats.topTracks[0];
  const binge = stats.biggestSingleDayBinge;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#F5F1E8] text-[#111116] flex flex-col justify-between">
      {/* Subtle warm editorial corner tint */}
      <div
        className="absolute -top-24 -right-24 w-72 h-72 rounded-full blur-3xl opacity-35 pointer-events-none"
        style={{ background: '#FF5533' }}
      />

      {/* Top Header */}
      <div className="relative z-10 px-6 pt-14 flex items-end justify-between gap-3">
        <div>
          <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-[#E63928]">
            03 / ON REPEAT
          </span>
          <h2 className="font-bold tracking-[-0.035em] text-3xl sm:text-[34px] leading-[1.06] text-[#111116] mt-0.5">
            Your Top Tracks
          </h2>
        </div>

        {/* Minimalist animated equalizer */}
        <div className="flex items-end gap-[3px] h-7 pb-1 shrink-0" aria-hidden="true">
          {[0.45, 0.95, 0.65, 1, 0.55].map((h, i) => (
            <motion.div
              key={i}
              className="w-[3.5px] rounded-full bg-[#E63928]"
              animate={
                reducedMotion
                  ? { height: `${h * 24}px` }
                  : { height: [`${h * 8}px`, `${h * 26}px`, `${h * 10}px`] }
              }
              transition={{
                duration: 0.72 + i * 0.11,
                repeat: Infinity,
                repeatType: 'mirror',
                ease: 'easeInOut',
              }}
            />
          ))}
        </div>
      </div>

      {/* #1 Track Hero Banner */}
      {top && (
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.55, ease: EDITORIAL_EASE }}
          className="relative z-10 mx-5 mt-3 rounded-2xl bg-[#111116] text-white p-3.5 flex items-center gap-3.5 shadow-[0_14px_34px_rgba(17,17,22,0.18)]"
        >
          <GenerativeAlbumCover
            seed={`${top.artist}-${top.track}`}
            imageUrl={
              stats.coverArtByKey?.[`${normalizeKey(top.artist)}::${normalizeKey(top.track)}`] ??
              stats.coverArtByKey?.[normalizeKey(top.artist)]
            }
            size={64}
            rounded="lg"
            className="shadow-md"
          />
          <div className="min-w-0 flex-1">
            <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.18em] text-[#FF5740]">
              #1 SONG OF {stats.scopeLabel.toUpperCase()}
            </div>
            <div className="font-bold text-lg leading-snug truncate text-white mt-0.5">
              {top.track}
            </div>
            <div className="text-xs text-white/65 truncate">{top.artist}</div>
          </div>
          {!stats.isLiveSpotifySnapshot && (
            <div className="shrink-0 text-right font-mono-tabular pr-1">
              <div className="font-bold text-lg text-[#D8FF3E] leading-none">{top.playCount}×</div>
              <div className="text-[10px] text-white/50 mt-0.5">{top.minutes}m</div>
            </div>
          )}
        </motion.div>
      )}

      {/* Tracks #2 – #5 Full-Width Editorial List */}
      <div className="relative z-10 px-5 py-2.5 space-y-1.5 flex-1 flex flex-col justify-center">
        {stats.topTracks.slice(1, 5).map((track, idx) => (
          <motion.div
            key={`${track.artist}-${track.track}`}
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              delay: 0.18 + idx * 0.07,
              duration: 0.5,
              ease: EDITORIAL_EASE,
            }}
            className="rounded-xl bg-white/85 px-3 py-2 flex items-center gap-3 shadow-[0_2px_10px_rgba(17,17,22,0.05)]"
          >
            <span className="font-mono-tabular font-bold text-xs text-[#111116]/45 w-5 text-center shrink-0">
              0{idx + 2}
            </span>
            <GenerativeAlbumCover
              seed={`${track.artist}-${track.track}`}
              imageUrl={
                stats.coverArtByKey?.[`${normalizeKey(track.artist)}::${normalizeKey(track.track)}`] ??
                stats.coverArtByKey?.[normalizeKey(track.artist)]
              }
              size={40}
              rounded="md"
            />
            <div className="min-w-0 flex-1">
              <div className="font-bold text-sm leading-snug truncate text-[#111116]">
                {track.track}
              </div>
              <div className="text-xs text-[#111116]/60 truncate">{track.artist}</div>
            </div>
            {!stats.isLiveSpotifySnapshot && (
              <div className="shrink-0 font-mono-tabular font-bold text-xs text-[#111116]/80">
                {track.playCount}×
              </div>
            )}
          </motion.div>
        ))}
      </div>

      {/* Bottom Binge Highlight */}
      {binge && !stats.isLiveSpotifySnapshot ? (
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.48, duration: 0.55, ease: EDITORIAL_EASE }}
          className="relative z-10 mx-5 mb-6 rounded-2xl bg-[#E63928] text-white px-4 py-3 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-full bg-white/18 flex items-center justify-center shrink-0">
              <Repeat className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em] text-white/80">
                SINGLE-DAY BINGE · {binge.formattedDate}
              </div>
              <div className="font-bold text-sm truncate">{binge.track}</div>
            </div>
          </div>
          <div className="shrink-0 font-mono-tabular font-bold text-base bg-black/25 rounded-lg px-2.5 py-1">
            {binge.plays}×
          </div>
        </motion.div>
      ) : (
        <div className="relative z-10 mx-5 mb-6 rounded-2xl bg-[#111116]/8 px-4 py-3 font-mono-tabular text-[11px] text-[#111116]/65 text-center">
          Ranked directly from your live Spotify profile
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * SLIDE 4: OBSESSION STREAK — Deep Solar Ember + Luminous Pulse Strip
 * ========================================================================== */
export function SlideObsessionStreak({ stats, reducedMotion }: SlideCommonProps) {
  const streak = stats.obsessionStreak;
  const maxDayPlays = Math.max(...(streak?.dailyCounts.map((d) => d.plays) ?? [1]), 1);

  return (
    <div
      className="relative h-full w-full overflow-hidden text-white flex flex-col justify-between"
      style={{
        background:
          'linear-gradient(160deg, #FF4D1A 0%, #B81D38 44%, #1A0912 85%, #0E060A 100%)',
      }}
    >
      {/* Subtle ghost kinetic ticker behind */}
      <div className="absolute inset-x-0 top-1/3 opacity-[0.06] pointer-events-none">
        <KineticMarquee
          text="ON REPEAT · UNBROKEN STREAK · PURE OBSESSION"
          className="font-bold text-6xl uppercase tracking-tight"
          reducedMotion={reducedMotion}
        />
      </div>

      {/* Top Kicker */}
      <div className="relative z-10 px-6 pt-14 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-white/80">
          <Flame className="w-3.5 h-3.5 text-[#FFD166]" />
          04 / OBSESSION STREAK
        </span>
      </div>

      {streak ? (
        <div className="relative z-10 px-6 my-auto">
          <MaskedLine reducedMotion={reducedMotion} delay={0.08}>
            <p className="font-editorial italic text-2xl sm:text-3xl text-white/85">
              You couldn’t go a day without
            </p>
          </MaskedLine>

          <MaskedLine reducedMotion={reducedMotion} delay={0.14}>
            <h2 className="font-bold tracking-[-0.035em] text-4xl sm:text-[42px] leading-[1.08] text-white mt-1 break-words">
              {streak.artist}
            </h2>
          </MaskedLine>

          {/* Clean Giant Streak Number */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.22, duration: 0.65, ease: EDITORIAL_EASE }}
            className="mt-5 flex items-baseline gap-3"
          >
            <span className="font-bold tracking-[-0.05em] text-[5.2rem] sm:text-[6rem] leading-none text-[#FFD166]">
              <OdometerNumber value={streak.days} reducedMotion={reducedMotion} />
            </span>
            <div>
              <div className="font-bold text-xl sm:text-2xl leading-tight text-white">
                days straight
              </div>
              <div className="font-mono-tabular text-xs text-white/65 mt-0.5">
                {formatShortDate(streak.startDate)} → {formatShortDate(streak.endDate)}
              </div>
            </div>
          </motion.div>

          {/* Sleek Glowing Pulse Bars */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.34, duration: 0.6, ease: EDITORIAL_EASE }}
            className="mt-7 rounded-2xl bg-black/30 backdrop-blur-md p-4 ring-1 ring-white/12"
          >
            <div className="flex items-center justify-between font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-white/60 mb-3">
              <span>DAILY INTENSITY</span>
              <span>
                {streak.totalPlays} plays · {streak.totalMinutes}m
              </span>
            </div>
            <div className="flex items-end gap-1 h-24">
              {streak.dailyCounts.slice(0, 32).map((d, idx) => {
                const hPct = Math.max(18, Math.round((d.plays / maxDayPlays) * 100));
                return (
                  <motion.div
                    key={d.date}
                    title={`${formatShortDate(d.date)}: ${d.plays} plays`}
                    initial={reducedMotion ? { scaleY: 1 } : { scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{
                      delay: reducedMotion ? 0 : 0.38 + idx * 0.02,
                      duration: 0.45,
                      ease: EDITORIAL_EASE,
                    }}
                    style={{
                      height: `${hPct}%`,
                      transformOrigin: 'bottom',
                      background: 'linear-gradient(180deg, #FFD166 0%, #FF5733 100%)',
                    }}
                    className="flex-1 rounded-full min-w-[3px]"
                  />
                );
              })}
            </div>
          </motion.div>
        </div>
      ) : (
        <div className="relative z-10 px-6 my-auto text-white/75">
          Not enough consecutive days to compute a streak yet.
        </div>
      )}

      <div className="relative z-10 px-6 pb-6 flex items-center justify-between font-mono-tabular text-[11px] text-white/55">
        <span>LONGEST ACTIVE RUN: {stats.longestListeningStreakDays}D</span>
        <span>{stats.activeDays} ACTIVE DAYS</span>
      </div>
    </div>
  );
}

/* ============================================================================
 * SLIDE 5: LISTENING CLOCK (CHRONOTYPE) — Midnight Cosmic Precision Sunburst
 * ========================================================================== */
export function SlideChronotype({ stats, reducedMotion }: SlideCommonProps) {
  const { chronotype } = stats;
  const maxHourly = Math.max(...chronotype.hourlyPlays, 1);

  const cx = 160;
  const cy = 160;
  const innerR = 48;
  const outerR = 128;

  const formatHourLabel = (h: number) => {
    if (h === 0) return '12 AM';
    if (h === 12) return '12 PM';
    return h < 12 ? `${h} AM` : `${h - 12} PM`;
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden text-white flex flex-col justify-between"
      style={{
        background:
          'radial-gradient(circle at 50% 38%, #1C2059 0%, #0B0D29 52%, #050614 100%)',
      }}
    >
      <div
        className="absolute top-1/4 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full blur-3xl opacity-35 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #00E5FF, #7C3AED 70%, transparent)' }}
      />

      {/* Top Kicker */}
      <div className="relative z-10 px-6 pt-14 flex items-center justify-between">
        <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">
          05 / LISTENING CLOCK
        </span>
        <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em] text-[#5EEAD4]">
          24-HOUR RHYTHM
        </span>
      </div>

      {/* Luminous 24-Hour Radial Sunburst */}
      <div className="relative z-10 flex items-center justify-center my-auto px-4">
        <svg viewBox="0 0 320 320" className="w-64 h-64 sm:w-[276px] sm:h-[276px] overflow-visible">
          <circle cx={cx} cy={cy} r={outerR} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={(innerR + outerR) / 2} fill="none" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 5" strokeWidth="1" />
          <circle cx={cx} cy={cy} r={innerR} fill="rgba(7,9,27,0.85)" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />

          {chronotype.hourlyPlays.map((count, h) => {
            const angle = (h / 24) * Math.PI * 2 - Math.PI / 2;
            const ratio = count / maxHourly;
            const targetR = innerR + (outerR - innerR) * (0.14 + ratio * 0.86);
            const x1 = cx + Math.cos(angle) * (innerR + 5);
            const y1 = cy + Math.sin(angle) * (innerR + 5);
            const x2 = cx + Math.cos(angle) * targetR;
            const y2 = cy + Math.sin(angle) * targetR;
            const isHot = ratio >= 0.65 || h === chronotype.peakHour;

            return (
              <motion.line
                key={h}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isHot ? '#5EEAD4' : '#A78BFA'}
                strokeOpacity={0.3 + ratio * 0.7}
                strokeWidth={isHot ? 7.5 : 5}
                strokeLinecap="round"
                initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{
                  delay: reducedMotion ? 0 : 0.1 + h * 0.022,
                  duration: 0.55,
                  ease: EDITORIAL_EASE,
                }}
              />
            );
          })}

          <text
            x={cx}
            y={cy - 6}
            textAnchor="middle"
            fill="rgba(255,255,255,0.55)"
            fontSize="9"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
            letterSpacing="0.18em"
          >
            PEAK
          </text>
          <text
            x={cx}
            y={cy + 14}
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="18"
            fontWeight="700"
            fontFamily="Space Grotesk, sans-serif"
          >
            {formatHourLabel(chronotype.peakHour)}
          </text>

          {[
            { label: '12AM', x: cx, y: 18 },
            { label: '6AM', x: 304, y: cy + 4 },
            { label: '12PM', x: cx, y: 310 },
            { label: '6PM', x: 16, y: cy + 4 },
          ].map((c) => (
            <text
              key={c.label}
              x={c.x}
              y={c.y}
              textAnchor="middle"
              fill="rgba(255,255,255,0.55)"
              fontSize="10"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              {c.label}
            </text>
          ))}
        </svg>
      </div>

      {/* Bottom Archetype Narrative */}
      <div className="relative z-10 px-6 pb-7 text-center">
        <MaskedLine reducedMotion={reducedMotion} delay={0.16}>
          <h2 className="font-bold tracking-[-0.035em] text-4xl sm:text-[42px] leading-[1.05] text-white">
            {chronotype.archetype}
          </h2>
        </MaskedLine>

        <motion.p
          initial={reducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.28 }}
          className="font-editorial italic text-2xl text-white/75 mt-1"
        >
          {chronotype.subtitle}
        </motion.p>

        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.38 }}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 ring-1 ring-white/18 backdrop-blur-md px-4 py-1.5 font-mono-tabular text-xs font-bold text-[#5EEAD4]"
        >
          <span>{chronotype.windowSharePercent}% of plays</span>
          <span className="opacity-40">·</span>
          <span className="text-white">{chronotype.windowLabel}</span>
        </motion.div>
      </div>
    </div>
  );
}

/* ============================================================================
 * SLIDE 6: SKIP RATE VS. LOYALTY — Razor-Sharp Swiss Editorial Split Screen
 * ========================================================================== */
export function SlideSkipLoyalty({ stats, reducedMotion }: SlideCommonProps) {
  const { skipLoyalty } = stats;

  return (
    <div className="relative h-full w-full overflow-hidden flex flex-col">
      {/* TOP HALF: Vibrant Editorial Crimson/Rose — INSTANT SKIP */}
      <div
        className="relative flex-1 text-white pt-14 pb-6 px-6 flex flex-col justify-between overflow-hidden"
        style={{
          background: 'linear-gradient(155deg, #FF2A6D 0%, #C81D55 100%)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-white/85">
            <SkipForward className="w-3.5 h-3.5" />
            INSTANT SKIP
          </span>
          {skipLoyalty.hasTelemetry && (
            <span className="rounded-full bg-black/25 px-3 py-0.5 font-mono-tabular text-[11px] font-bold">
              {skipLoyalty.overallSkipRate}% overall skip rate
            </span>
          )}
        </div>

        <div className="my-auto">
          {skipLoyalty.hasTelemetry && skipLoyalty.mostSkippedTrack ? (
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.14, duration: 0.55, ease: EDITORIAL_EASE }}
            >
              <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.18em] text-white/70">
                FASTEST SKIPPED TRACK
              </div>
              <h3 className="font-bold tracking-[-0.03em] text-3xl sm:text-4xl leading-[1.08] text-white mt-1 line-clamp-2">
                {skipLoyalty.mostSkippedTrack.track}
              </h3>
              <div className="flex items-center justify-between gap-3 mt-3">
                <span className="text-sm font-medium text-white/85 truncate">
                  {skipLoyalty.mostSkippedTrack.artist}
                </span>
                <span className="shrink-0 rounded-full bg-white text-[#C81D55] font-mono-tabular font-bold text-xs px-3 py-1">
                  <OdometerNumber
                    value={skipLoyalty.mostSkippedTrack.skipCount}
                    suffix="× skipped"
                    reducedMotion={reducedMotion}
                  />
                </span>
              </div>
            </motion.div>
          ) : (
            <div>
              <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.18em] text-white/75">
                {stats.isLiveSpotifySnapshot ? 'SPOTIFY LIVE SNAPSHOT' : 'EXTENDED HISTORY BONUS'}
              </div>
              <h3 className="font-bold tracking-[-0.03em] text-2xl sm:text-3xl leading-snug text-white mt-1">
                Skip stats unlock with your Spotify ZIP
              </h3>
              <p className="text-xs sm:text-sm text-white/80 mt-2 leading-relaxed">
                Spotify’s Web API hides skip buttons—drop your Extended Streaming History ZIP anytime to see your fastest skips.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM HALF: Iconic Spotify Emerald — ZERO-SKIP ROYALTY */}
      <div
        className="relative flex-1 text-[#09160E] pt-6 pb-7 px-6 flex flex-col justify-between overflow-hidden"
        style={{
          background: 'linear-gradient(155deg, #1ED760 0%, #10B954 100%)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-[#09160E]/80">
            <Heart className="w-3.5 h-3.5 fill-[#09160E]" />
            ZERO-SKIP ROYALTY
          </span>
          <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em] text-[#09160E]/60">
            MOST DEVOTED
          </span>
        </div>

        <div className="my-auto">
          {skipLoyalty.hasTelemetry && skipLoyalty.mostLoyalArtist ? (
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.24, duration: 0.55, ease: EDITORIAL_EASE }}
            >
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em] text-[#09160E]/65">
                    HIGHEST COMPLETION
                  </div>
                  <h3 className="font-bold tracking-[-0.03em] text-3xl sm:text-4xl leading-[1.08] text-[#09160E] mt-1 truncate">
                    {skipLoyalty.mostLoyalArtist.artist}
                  </h3>
                </div>
                <div className="font-bold tracking-[-0.04em] text-4xl sm:text-5xl leading-none text-[#09160E] shrink-0">
                  <OdometerNumber
                    value={skipLoyalty.mostLoyalArtist.completionRate}
                    decimals={1}
                    suffix="%"
                    reducedMotion={reducedMotion}
                  />
                </div>
              </div>

              <div className="mt-4 h-2.5 w-full rounded-full bg-[#09160E]/18 overflow-hidden">
                <motion.div
                  initial={
                    reducedMotion
                      ? { width: `${skipLoyalty.mostLoyalArtist.completionRate}%` }
                      : { width: '0%' }
                  }
                  animate={{ width: `${skipLoyalty.mostLoyalArtist.completionRate}%` }}
                  transition={{ delay: 0.4, duration: 0.85, ease: EDITORIAL_EASE }}
                  className="h-full rounded-full bg-[#09160E]"
                />
              </div>

              <div className="font-mono-tabular text-xs font-bold text-[#09160E]/75 mt-2.5">
                {skipLoyalty.mostLoyalArtist.playCount.toLocaleString('en-US')} full listens · avg{' '}
                {skipLoyalty.mostLoyalArtist.avgMinutesPerPlay} min/track
              </div>
            </motion.div>
          ) : (
            stats.topArtists[0] && (
              <div className="flex items-center gap-4">
                <GenerativeAlbumCover
                  seed={stats.topArtists[0].artist}
                  imageUrl={stats.coverArtByKey?.[normalizeKey(stats.topArtists[0].artist)]}
                  size={68}
                  rounded="full"
                  className="shadow-lg"
                />
                <div className="min-w-0">
                  <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em] text-[#09160E]/65">
                    YOUR #1 LOYAL ARTIST
                  </div>
                  <h3 className="font-bold tracking-[-0.03em] text-3xl leading-[1.08] text-[#09160E] truncate mt-0.5">
                    {stats.topArtists[0].artist}
                  </h3>
                  <div className="font-mono-tabular text-xs font-bold text-[#09160E]/70 mt-1">
                    Top track: {stats.topArtists[0].topTrack}
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * SLIDE 7: DISCOVERY VS. COMFORT — Seamless Proportional Duotone Horizon
 * ========================================================================== */
export function SlideDiscovery({ stats, reducedMotion }: SlideCommonProps) {
  const { discovery } = stats;
  const topFlex = Math.max(38, Math.min(62, discovery.newArtistPercent));
  const bottomFlex = 100 - topFlex;

  return (
    <div className="relative h-full w-full overflow-hidden flex flex-col bg-[#1A103D]">
      {/* TOP FIELD: Electric Volt — FRESH DISCOVERIES */}
      <motion.div
        initial={reducedMotion ? { flexGrow: topFlex } : { flexGrow: 50 }}
        animate={{ flexGrow: topFlex }}
        transition={{ delay: 0.14, duration: 0.85, ease: EDITORIAL_EASE }}
        className="relative bg-[#D2FF28] text-[#0E1308] pt-14 pb-6 px-6 flex flex-col justify-between overflow-hidden basis-0"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-[#0E1308]/70">
            07 / NEW DISCOVERIES
          </span>
          <span className="font-mono-tabular text-[11px] font-bold text-[#0E1308]/75">
            {discovery.newArtistCount} artists
          </span>
        </div>

        <div className="my-auto flex items-end justify-between gap-3">
          <div className="font-bold tracking-[-0.05em] text-6xl sm:text-[68px] leading-none text-[#0E1308]">
            <OdometerNumber value={discovery.newArtistPercent} suffix="%" reducedMotion={reducedMotion} />
          </div>
          <div className="flex flex-wrap justify-end gap-1.5 max-w-[58%]">
            {discovery.topDiscoveries.slice(0, 3).map((d) => (
              <span
                key={d.artist}
                className="rounded-full bg-[#0E1308] text-[#D2FF28] px-3 py-1 font-bold text-xs truncate max-w-[148px]"
              >
                {d.artist}
              </span>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Center Persona Pill */}
      <div className="relative z-20 h-0 flex items-center justify-center">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.35, duration: 0.5, ease: EDITORIAL_EASE }}
          className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#1A103D] px-4 py-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.3)] font-bold text-xs uppercase tracking-wider"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#6D28D9]" />
          {discovery.personaLabel}
        </motion.div>
      </div>

      {/* BOTTOM FIELD: Deep Royal Indigo — COMFORT CLASSICS */}
      <motion.div
        initial={reducedMotion ? { flexGrow: bottomFlex } : { flexGrow: 50 }}
        animate={{ flexGrow: bottomFlex }}
        transition={{ delay: 0.14, duration: 0.85, ease: EDITORIAL_EASE }}
        className="relative text-white pt-8 pb-6 px-6 flex flex-col justify-between overflow-hidden basis-0"
        style={{
          background: 'linear-gradient(160deg, #3B1D8E 0%, #1A103D 100%)',
        }}
      >
        <div className="my-auto flex items-end justify-between gap-3">
          <div className="font-bold tracking-[-0.05em] text-6xl sm:text-[68px] leading-none text-white">
            <OdometerNumber
              value={discovery.returningArtistPercent}
              suffix="%"
              reducedMotion={reducedMotion}
            />
          </div>
          <div className="flex flex-wrap justify-end gap-1.5 max-w-[58%]">
            {discovery.topComfort.slice(0, 3).map((c) => (
              <span
                key={c.artist}
                className="rounded-full bg-white/14 backdrop-blur-md text-white px-3 py-1 font-bold text-xs truncate max-w-[148px]"
              >
                {c.artist}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-white/75">
            COMFORT CLASSICS
          </span>
          <span className="font-editorial italic text-xl text-[#D2FF28] truncate">
            {discovery.returningArtistCount} returning favorites
          </span>
        </div>
      </motion.div>
    </div>
  );
}

/* ============================================================================
 * TOP ARTIST SPRINT — Animated Month-by-Month Bar-Chart Race
 * ========================================================================== */
interface SlideArtistSprintProps {
  allEvents: PlayEvent[];
  selectedYear: number | 'all';
  customRange?: CustomDateRange | null;
  coverArtByKey?: Record<string, string>;
  reducedMotion: boolean;
}

const SPRINT_COLORS = ['#D2FF28', '#38BDF8', '#FF5C97', '#A78BFA', '#FBBF24', '#34D399'];

export function SlideArtistSprint({
  allEvents,
  selectedYear,
  customRange,
  coverArtByKey,
  reducedMotion,
}: SlideArtistSprintProps) {
  const sprint = useMemo(
    () =>
      computeArtistSprint(allEvents, {
        year: selectedYear,
        dateRange: customRange ?? undefined,
      }),
    [allEvents, selectedYear, customRange]
  );

  const [frameIdx, setFrameIdx] = useState(reducedMotion ? Math.max(0, sprint.frames.length - 1) : 0);

  useEffect(() => {
    if (reducedMotion || sprint.frames.length <= 1) {
      setFrameIdx(Math.max(0, sprint.frames.length - 1));
      return;
    }
    setFrameIdx(0);
    const id = window.setInterval(() => {
      setFrameIdx((prev) => {
        if (prev >= sprint.frames.length - 1) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 1;
      });
    }, 620);
    return () => window.clearInterval(id);
  }, [sprint.frames.length, reducedMotion]);

  const frame = sprint.frames[Math.min(frameIdx, Math.max(0, sprint.frames.length - 1))];
  const colorFor = (artist: string) => {
    const idx = sprint.contenders.indexOf(artist);
    return SPRINT_COLORS[(idx >= 0 ? idx : 0) % SPRINT_COLORS.length];
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden text-white flex flex-col justify-between px-5 sm:px-6 pt-14 pb-6"
      style={{
        background: 'linear-gradient(160deg, #0D1B2A 0%, #111827 50%, #090910 100%)',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-[#D2FF28]">
          TOP ARTIST SPRINT
        </span>
        <button
          type="button"
          onClick={() => setFrameIdx(0)}
          className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/18 px-3 py-1 font-mono-tabular text-[10px] font-bold text-white cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          Replay Race
        </button>
      </div>

      <div className="flex items-end justify-between gap-2 mt-2">
        <div>
          <h2 className="font-bold tracking-[-0.035em] text-2xl sm:text-3xl leading-tight">
            The Race for #1
          </h2>
          <p className="font-mono-tabular text-[11px] text-white/55 mt-0.5">
            {sprint.leadChanges > 0
              ? `${sprint.leadChanges} lead change${sprint.leadChanges > 1 ? 's' : ''} across the year`
              : 'Wire-to-wire dominance'}
          </p>
        </div>
        {frame && (
          <div className="font-bold tracking-[-0.04em] text-4xl text-[#D2FF28] leading-none">
            {frame.label}
          </div>
        )}
      </div>

      {/* Live Reordering Racing Bars */}
      <div className="my-auto space-y-2.5 py-2">
        {frame?.rankings.slice(0, 5).map((row, rank) => {
          const pct = Math.max(12, Math.round((row.hours / Math.max(sprint.maxHours, 0.1)) * 100));
          const color = colorFor(row.artist);
          return (
            <motion.div
              key={row.artist}
              layout={!reducedMotion}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="relative overflow-hidden rounded-2xl bg-white/[0.07] px-3 py-2.5 flex items-center gap-3"
            >
              <motion.div
                animate={{ width: `${pct}%` }}
                transition={{ duration: reducedMotion ? 0 : 0.45, ease: EDITORIAL_EASE }}
                className="absolute inset-y-0 left-0 opacity-28 pointer-events-none"
                style={{ backgroundColor: color }}
              />
              <span className="relative font-mono-tabular font-bold text-xs w-5 text-center shrink-0 text-white/75">
                {rank === 0 ? <Crown className="w-4 h-4 text-[#D2FF28] mx-auto" /> : rank + 1}
              </span>
              <GenerativeAlbumCover
                seed={row.artist}
                imageUrl={coverArtByKey?.[normalizeKey(row.artist)]}
                size={34}
                rounded="full"
                className="relative"
              />
              <div className="relative font-bold text-sm truncate flex-1">{row.artist}</div>
              <div className="relative font-mono-tabular font-bold text-xs shrink-0" style={{ color }}>
                {row.hours}h
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Interactive Month Scrubber Pills */}
      <div className="flex items-center gap-1 overflow-x-auto pt-1">
        {sprint.frames.map((f, idx) => (
          <button
            key={f.monthKey}
            type="button"
            onClick={() => setFrameIdx(idx)}
            className={`flex-1 min-w-[26px] rounded-full py-1 font-mono-tabular text-[10px] font-bold transition cursor-pointer ${
              idx === frameIdx
                ? 'bg-[#D2FF28] text-[#0B120C]'
                : idx < frameIdx
                ? 'bg-white/15 text-white/80'
                : 'bg-white/[0.05] text-white/40'
            }`}
          >
            {f.label.slice(0, 1)}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
 * SLIDE 8 (MULTI-YEAR): ERA COMPARISON — "2023 You vs. 2026 You"
 * ========================================================================== */
interface SlideEraComparisonProps {
  allEvents: PlayEvent[];
  yearsAvailable: number[];
  reducedMotion: boolean;
}

export function SlideEraComparison({
  allEvents,
  yearsAvailable,
  reducedMotion,
}: SlideEraComparisonProps) {
  const sortedAsc = useMemo(() => [...yearsAvailable].sort((a, b) => a - b), [yearsAvailable]);
  const [yearA, setYearA] = useState(sortedAsc[0] ?? 2023);
  const [yearB, setYearB] = useState(sortedAsc[sortedAsc.length - 1] ?? 2026);

  const era = useMemo(
    () => computeEraComparison(allEvents, yearA, yearB),
    [allEvents, yearA, yearB]
  );

  const formatHr = (h: number) => (h === 0 ? '12AM' : h === 12 ? '12PM' : h < 12 ? `${h}AM` : `${h - 12}PM`);

  return (
    <div
      className="relative h-full w-full overflow-hidden text-white flex flex-col justify-between px-6 pt-14 pb-6"
      style={{
        background:
          'linear-gradient(155deg, #0F172A 0%, #1E1B4B 48%, #3B0764 100%)',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Top Kicker + Interactive Year Pickers */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-[#38BDF8]">
          08 / ERA COMPARISON
        </span>
        <div className="flex items-center gap-1.5 font-mono-tabular text-xs">
          <select
            aria-label="Compare earlier year"
            value={yearA}
            onChange={(e) => setYearA(Number(e.target.value))}
            className="rounded-full bg-white/12 border border-white/20 px-2.5 py-0.5 font-bold text-white cursor-pointer"
          >
            {sortedAsc.map((y) => (
              <option key={y} value={y} className="bg-[#0f172a]">
                {y}
              </option>
            ))}
          </select>
          <span className="text-white/50">vs</span>
          <select
            aria-label="Compare later year"
            value={yearB}
            onChange={(e) => setYearB(Number(e.target.value))}
            className="rounded-full bg-[#D2FF28] text-[#0B120C] px-2.5 py-0.5 font-bold cursor-pointer"
          >
            {sortedAsc.map((y) => (
              <option key={y} value={y} className="bg-[#0f172a] text-white">
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Title & Taste Drift Verdict */}
      <div className="mt-2">
        <MaskedLine reducedMotion={reducedMotion} delay={0.08}>
          <h2 className="font-bold tracking-[-0.035em] text-3xl sm:text-[34px] leading-[1.06]">
            {yearA} You <span className="text-[#38BDF8]">vs.</span> {yearB} You
          </h2>
        </MaskedLine>
        <p className="font-editorial italic text-xl text-white/80 mt-1">
          {era.verdictSubtitle}
        </p>
      </div>

      {/* Side-by-Side Era Columns */}
      <div className="grid grid-cols-2 gap-3 my-auto py-2">
        {[
          { snap: era.eraA, accent: '#38BDF8', bg: 'bg-white/[0.07]' },
          { snap: era.eraB, accent: '#D2FF28', bg: 'bg-white/[0.11] ring-1 ring-[#D2FF28]/35' },
        ].map(({ snap, accent, bg }, idx) => (
          <motion.div
            key={`${snap.year}-${idx}`}
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16 + idx * 0.1, duration: 0.5, ease: EDITORIAL_EASE }}
            className={`rounded-2xl p-3.5 flex flex-col justify-between ${bg}`}
          >
            <div>
              <div
                className="font-mono-tabular font-bold text-lg leading-none"
                style={{ color: accent }}
              >
                {snap.year}
              </div>
              <div className="font-mono-tabular text-[11px] text-white/60 mt-1">
                {snap.totalHours}h · {snap.uniqueArtists} artists
              </div>

              <div className="mt-3 space-y-1.5">
                {snap.topArtists.map((a, i) => (
                  <div key={a.artist} className="text-xs flex items-center gap-1.5">
                    <span className="font-mono-tabular opacity-50">{i + 1}.</span>
                    <span className="font-bold truncate">{a.artist}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-white/10 font-mono-tabular text-[10px] text-white/70">
              {snap.archetype} · Peak {formatHr(snap.peakHour)}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Turnover & Survivors Footer */}
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.36, duration: 0.5, ease: EDITORIAL_EASE }}
        className="rounded-2xl bg-black/35 ring-1 ring-white/12 p-4 space-y-2.5"
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-white/55">
              TASTE DRIFT ({era.verdictTitle.toUpperCase()})
            </div>
            <div className="font-bold text-2xl text-[#D2FF28] leading-tight">
              <OdometerNumber value={era.turnoverPercent} suffix="% new artists" reducedMotion={reducedMotion} />
            </div>
          </div>
          <div className="text-right font-mono-tabular">
            <div className="text-xs font-bold text-[#38BDF8] inline-flex items-center gap-1">
              {formatHr(era.eraA.peakHour)} <ArrowRight className="w-3 h-3" /> {formatHr(era.eraB.peakHour)}
            </div>
            <div className="text-[10px] text-white/50">
              {era.hoursDeltaPercent >= 0 ? `+${era.hoursDeltaPercent}%` : `${era.hoursDeltaPercent}%`} hrs
            </div>
          </div>
        </div>

        {era.survivors.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
            <span className="font-mono-tabular text-[10px] text-white/50 mr-1">SURVIVORS:</span>
            {era.survivors.map((s) => (
              <span
                key={s}
                className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-white"
              >
                {s}
              </span>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}

/* ============================================================================
 * YOUR AUDIO AURA — Hypnotic Multi-Color Mood Orb Sculpted by Your Sound
 * ========================================================================== */
export function SlideAudioAura({
  stats,
  reducedMotion,
  musicPlaying = false,
  adaptivePalette,
}: SlideCommonProps) {
  const pal = adaptivePalette ?? stats.seedPalette;

  // Derive 3 poetic sonic descriptors from chronotype, discovery, and loyalty
  const word1 =
    stats.chronotype.archetype === 'Night Owl'
      ? 'Nocturnal'
      : stats.chronotype.archetype === 'Dawn Chaser'
      ? 'Sunlit'
      : stats.chronotype.archetype === 'Twilight Cruiser'
      ? 'Golden-Hour'
      : 'Kinetic';

  const word2 =
    stats.discovery.newArtistPercent >= 55
      ? 'Restless'
      : stats.discovery.returningArtistPercent >= 65
      ? 'Devoted'
      : 'Curated';

  const word3 =
    stats.skipLoyalty.hasTelemetry && stats.skipLoyalty.overallSkipRate <= 15
      ? 'Hypnotic'
      : 'Electric';

  return (
    <div
      className="relative h-full w-full overflow-hidden text-white flex flex-col justify-between px-6 pt-14 pb-7"
      style={{
        background: `radial-gradient(circle at 50% 42%, ${pal[2]}44 0%, ${pal[0]} 65%, #06060C 100%)`,
      }}
    >
      <div className="flex items-center justify-between">
        <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">
          YOUR AUDIO AURA
        </span>
        <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em] text-white/55">
          {stats.scopeLabel}
        </span>
      </div>

      {/* Breathing Multi-Layered Aura Orb */}
      <div className="relative my-auto flex items-center justify-center">
        <AmbientRings
          color="rgba(255,255,255,0.1)"
          reducedMotion={reducedMotion}
          className="absolute w-80 h-80"
        />

        <motion.div
          animate={
            reducedMotion
              ? undefined
              : {
                  scale: musicPlaying ? [0.96, 1.07, 0.98] : [0.98, 1.03, 0.98],
                  rotate: [0, 360],
                }
          }
          transition={{
            scale: { duration: musicPlaying ? 1.4 : 4.2, repeat: Infinity, ease: 'easeInOut' },
            rotate: { duration: 24, repeat: Infinity, ease: 'linear' },
          }}
          className="relative w-56 h-56 sm:w-64 sm:h-64 rounded-full"
          style={{
            background: `conic-gradient(from 40deg, ${pal[1]}, ${pal[2]}, ${pal[3]}, ${pal[1]})`,
            filter: 'blur(26px)',
            opacity: 0.9,
          }}
        />

        {/* Crisp Inner Glass Core */}
        <motion.div
          animate={
            reducedMotion
              ? undefined
              : { scale: musicPlaying ? [0.98, 1.04, 0.98] : [1, 1.02, 1] }
          }
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute w-40 h-40 sm:w-44 sm:h-44 rounded-full ring-1 ring-white/30 backdrop-blur-md flex flex-col items-center justify-center text-center p-4 shadow-[inset_0_0_40px_rgba(255,255,255,0.28)]"
          style={{
            background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.34), ${pal[1]}44 55%, ${pal[0]}bb 100%)`,
          }}
        >
          <span className="font-mono-tabular text-[9px] font-bold uppercase tracking-[0.22em] text-white/75">
            SONIC SIGNATURE
          </span>
          <span className="font-editorial italic text-2xl sm:text-3xl leading-tight text-white mt-1">
            {word1}
          </span>
        </motion.div>
      </div>

      {/* 3 Poetic Mood Descriptors */}
      <div className="text-center space-y-3">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {[word1, word2, word3].map((w, idx) => (
            <motion.span
              key={w}
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16 + idx * 0.1, duration: 0.5, ease: EDITORIAL_EASE }}
              className="rounded-full bg-white/12 ring-1 ring-white/20 backdrop-blur-md px-3.5 py-1 font-bold text-xs tracking-wide text-white"
            >
              {w}
            </motion.span>
          ))}
        </div>
        <p className="font-editorial italic text-2xl text-white/85 leading-snug">
          Sculpted by {stats.topArtists[0]?.artist ?? 'your rotation'} &amp; your{' '}
          {stats.chronotype.archetype.toLowerCase()} rhythm.
        </p>
      </div>
    </div>
  );
}

/* ============================================================================
 * YOUR 4 SEASONS — Vibrant 2×2 Seasonal Soundtrack Grid
 * ========================================================================== */
interface SlideFourSeasonsProps {
  allEvents: PlayEvent[];
  selectedYear: number | 'all';
  coverArtByKey?: Record<string, string>;
  reducedMotion: boolean;
}

export function SlideFourSeasons({
  allEvents,
  selectedYear,
  coverArtByKey,
  reducedMotion,
}: SlideFourSeasonsProps) {
  const seasons = useMemo(
    () => computeFourSeasons(allEvents, selectedYear),
    [allEvents, selectedYear]
  );

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B0B11] text-white flex flex-col justify-between px-5 pt-14 pb-6">
      <div>
        <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-[#D2FF28]">
          YOUR 4 SEASONS · {selectedYear === 'all' ? 'ALL-TIME' : selectedYear}
        </span>
        <h2 className="font-bold tracking-[-0.035em] text-2xl sm:text-3xl leading-tight mt-0.5">
          How Your Year Sounded
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-3 my-auto py-2">
        {seasons.map((s, idx) => (
          <motion.div
            key={s.id}
            initial={reducedMotion ? false : { opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.1 + idx * 0.08, duration: 0.5, ease: EDITORIAL_EASE }}
            style={{ background: s.gradient }}
            className="rounded-2xl p-3.5 flex flex-col justify-between min-h-[188px] ring-1 ring-white/15 shadow-lg"
          >
            <div className="flex items-center justify-between gap-1">
              <span
                className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em]"
                style={{ color: s.accent }}
              >
                {s.label}
              </span>
              <span className="font-mono-tabular text-[10px] text-white/60">{s.hours}h</span>
            </div>

            <div className="my-2.5 flex items-center gap-2.5">
              <GenerativeAlbumCover
                seed={s.topArtist}
                imageUrl={
                  coverArtByKey?.[`${normalizeKey(s.topTrackArtist)}::${normalizeKey(s.topTrack)}`] ??
                  coverArtByKey?.[normalizeKey(s.topArtist)]
                }
                size={44}
                rounded="lg"
                className="shadow-md"
              />
              <div className="min-w-0 flex-1">
                <div className="font-bold text-xs text-white/95 truncate">{s.topArtist}</div>
                <div className="font-mono-tabular text-[9px] text-white/55">{s.monthsLabel}</div>
              </div>
            </div>

            <div className="pt-2 border-t border-white/12">
              <div className="font-mono-tabular text-[9px] uppercase tracking-wider text-white/55">
                ANTHEM
              </div>
              <div className="font-bold text-xs text-white truncate mt-0.5">{s.topTrack}</div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="font-mono-tabular text-[10px] text-white/45 text-center">
        SEASONAL BREAKDOWN IN YOUR LOCAL TIMEZONE
      </div>
    </div>
  );
}

/* ============================================================================
 * FINAL SLIDE: SHAREABLE POSTER STUDIO — Holographic 3D Preview + 4 Themes
 * ========================================================================== */
interface SlidePosterStudioProps extends SlideCommonProps {
  themeId: ExportThemeId;
  onThemeChange: (id: ExportThemeId) => void;
  soundEnabled: boolean;
  isDemo?: boolean;
  onShuffleDemo?: () => void;
  onOpenExplorer?: () => void;
}

export function SlidePosterStudio({
  stats,
  reducedMotion,
  themeId,
  onThemeChange,
  soundEnabled,
  isDemo,
  onShuffleDemo,
  onOpenExplorer,
}: SlidePosterStudioProps) {
  const [format, setFormat] = useState<ExportFormatId>('story-9x16');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void renderPosterToDataUrl(stats, themeId, format).then((url) => {
      if (!cancelled) setPreviewUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [stats, themeId, format]);

  const handleDownload = async () => {
    setDownloading(true);
    playClickPop(soundEnabled);
    try {
      await downloadPosterPng(stats, themeId, format);
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2200);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="relative h-full w-full overflow-y-auto bg-[#0D0D13] text-white pt-14 pb-6 px-5 sm:px-7 flex flex-col"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-[#D2FF28]">
            <Layers className="w-3.5 h-3.5" />
            08 / SHAREABLE POSTER STUDIO
          </span>
          <h2 className="font-bold tracking-[-0.03em] text-2xl sm:text-3xl leading-tight mt-0.5">
            Export Your Recap
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {onOpenExplorer && (
            <button
              type="button"
              onClick={onOpenExplorer}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/18 ring-1 ring-white/15 px-3.5 py-1.5 font-mono-tabular text-xs font-bold text-white transition cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-[#D2FF28]" />
              Open Explorer
            </button>
          )}
          {isDemo && onShuffleDemo && (
            <button
              type="button"
              onClick={() => {
                playClickPop(soundEnabled);
                onShuffleDemo();
              }}
              className="inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-white/18 ring-1 ring-white/15 px-4 py-1.5 font-mono-tabular text-xs font-bold text-[#D2FF28] transition cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle Random Data
            </button>
          )}
        </div>
      </div>

      {/* Live Canvas Poster + Control Studio */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <motion.div
          key={`${themeId}-${format}`}
          initial={reducedMotion ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
          className="lg:col-span-7 flex items-center justify-center h-full max-h-[44vh] lg:max-h-[64vh]"
        >
          {previewUrl ? (
            <Tilt3DCard
              holographic
              maxTilt={9}
              reducedMotion={reducedMotion}
              className="max-h-full max-w-full flex items-center justify-center"
            >
              <img
                src={previewUrl}
                alt={`Unspun ${stats.scopeLabel} poster in ${themeId} theme`}
                className="max-h-[44vh] lg:max-h-[64vh] max-w-full w-auto h-auto rounded-2xl shadow-[0_24px_65px_rgba(0,0,0,0.7)] ring-1 ring-white/15 object-contain"
              />
            </Tilt3DCard>
          ) : (
            <div className="w-56 h-80 rounded-2xl bg-white/10 animate-pulse" />
          )}
        </motion.div>

        <div className="lg:col-span-5 space-y-4">
          {/* 4 Theme Swatches */}
          <div>
            <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.2em] text-white/55 mb-2">
              1. ART DIRECTION
            </div>
            <div className="grid grid-cols-2 gap-2">
              {THEME_LIST.map((t) => {
                const active = t.id === themeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      playClickPop(soundEnabled);
                      onThemeChange(t.id);
                    }}
                    className={`rounded-2xl border p-3 text-left transition cursor-pointer ${
                      active
                        ? 'border-[#D2FF28] bg-white/12'
                        : 'border-white/12 bg-white/[0.04] hover:bg-white/8'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-2">
                      <span className="h-3.5 w-3.5 rounded-full border border-white/25" style={{ backgroundColor: t.bg }} />
                      <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: t.accent }} />
                      <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: t.accentSecondary }} />
                    </div>
                    <div className="font-bold text-sm text-white leading-tight">{t.name}</div>
                    <div className="text-[11px] text-white/50 truncate mt-0.5">{t.tagline}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Aspect Format Switch */}
          <div>
            <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.2em] text-white/55 mb-2">
              2. RESOLUTION (ZERO WATERMARKS)
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'story-9x16' as const, label: '9:16 Story', dims: '1080 × 1920' },
                { id: 'social-16x9' as const, label: 'Social Card', dims: '1200 × 630' },
              ].map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => {
                    playClickPop(soundEnabled);
                    setFormat(fmt.id);
                  }}
                  className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                    format === fmt.id
                      ? 'border-[#D2FF28] bg-[#D2FF28]/14 text-white'
                      : 'border-white/12 bg-white/[0.04] text-white/70 hover:bg-white/8'
                  }`}
                >
                  <div className="font-bold text-sm">{fmt.label}</div>
                  <div className="font-mono-tabular text-[10px] opacity-65">{fmt.dims} PNG</div>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={downloading}
            onClick={handleDownload}
            className="w-full rounded-full bg-[#D2FF28] hover:bg-[#e1ff66] active:scale-[0.98] text-[#0B120C] font-bold text-base py-3.5 px-5 flex items-center justify-center gap-2 transition shadow-[0_12px_30px_rgba(210,255,40,0.28)] cursor-pointer disabled:opacity-60"
          >
            {downloaded ? (
              <>
                <Check className="w-5 h-5" />
                Saved PNG!
              </>
            ) : (
              <>
                <Download className="w-5 h-5" />
                {downloading ? 'Rendering…' : 'Download Print-Sharp PNG'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
