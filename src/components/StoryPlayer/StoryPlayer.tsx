import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Music2,
  Pause,
  Play,
  Shuffle,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CustomDateRange, ExportThemeId, PlayEvent, RecapStats, SpotifyTimeRange } from '../../types';
import { EXPORT_THEMES } from '../ExportCard/themes';
import { EDITORIAL_EASE } from './MotionPrimitives';
import {
  SlideArtistSprint,
  SlideAudioAura,
  SlideChronotype,
  SlideDiscovery,
  SlideEraComparison,
  SlideFourSeasons,
  SlideObsessionStreak,
  SlidePosterStudio,
  SlideScale,
  SlideSkipLoyalty,
  SlideTopArtists,
  SlideTopTracks,
} from './slides';
import { playClickPop } from '../../utils/sound';
import {
  resolveTrackPreview,
  WrappedMusicPlayer,
  type ResolvedTrackPreview,
} from '../../utils/musicPlayer';
import { extractAdaptivePalette, type AdaptivePalette } from '../../utils/colorExtract';
import { normalizeKey } from '../../engine/normalize';

const SLIDE_DURATION_MS = 7800;

interface StoryPlayerProps {
  stats: RecapStats;
  allEvents: PlayEvent[];
  yearsAvailable: number[];
  selectedYear: number | 'all';
  customRange?: CustomDateRange | null;
  onSelectYear: (year: number | 'all') => void;
  spotifyTimeRange?: SpotifyTimeRange;
  onSelectSpotifyRange?: (range: SpotifyTimeRange) => void;
  liveSourceLabel?: string;
  onExit: () => void;
  onPaletteChange: (palette: [string, string, string, string]) => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  isDemo?: boolean;
  demoPersonaName?: string;
  onShuffleDemo?: () => void;
  onOpenExplorer?: () => void;
}

export function StoryPlayer({
  stats,
  allEvents,
  yearsAvailable,
  selectedYear,
  customRange = null,
  onSelectYear,
  spotifyTimeRange,
  onSelectSpotifyRange,
  liveSourceLabel,
  onExit,
  onPaletteChange,
  reducedMotion,
  onToggleReducedMotion,
  isDemo,
  demoPersonaName,
  onShuffleDemo,
  onOpenExplorer,
}: StoryPlayerProps) {
  const hasSprintSlide = !stats.isLiveSpotifySnapshot && stats.activeDays >= 45;
  const hasSeasonsSlide = !stats.isLiveSpotifySnapshot && stats.activeDays >= 90;
  const hasEraSlide = yearsAvailable.length >= 2 && !stats.isLiveSpotifySnapshot;

  // Dynamic ordered slide sequence
  const slideTypes: (
    | 'scale'
    | 'artists'
    | 'sprint'
    | 'tracks'
    | 'seasons'
    | 'streak'
    | 'clock'
    | 'aura'
    | 'skip'
    | 'discovery'
    | 'era'
    | 'poster'
  )[] = [
    'scale',
    'artists',
    ...(hasSprintSlide ? (['sprint'] as const) : []),
    'tracks',
    ...(hasSeasonsSlide ? (['seasons'] as const) : []),
    'streak',
    'clock',
    'aura',
    'skip',
    'discovery',
    ...(hasEraSlide ? (['era'] as const) : []),
    'poster',
  ];

  const totalSlides = slideTypes.length;
  const studioSlideIndex = totalSlides - 1;
  const [slide, setSlide] = useState(0);
  const currentSlideType = slideTypes[slide] ?? 'scale';
  const [quizHolding, setQuizHolding] = useState(false);
  const [adaptivePalette, setAdaptivePalette] = useState<AdaptivePalette | null>(null);

  // Extract real dominant colors from the user's #1 Artist photo for adaptive palettes!
  useEffect(() => {
    const topArtist = stats.topArtists[0]?.artist;
    const imgUrl = topArtist ? stats.coverArtByKey?.[normalizeKey(topArtist)] : undefined;
    if (!imgUrl) {
      setAdaptivePalette(null);
      return;
    }
    let cancelled = false;
    void extractAdaptivePalette(imgUrl).then((pal) => {
      if (!cancelled) setAdaptivePalette(pal);
    });
    return () => {
      cancelled = true;
    };
  }, [stats.topArtists, stats.coverArtByKey]);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [volume, setVolume] = useState(() => {
    if (typeof window === 'undefined') return 0.35;
    const saved = Number(localStorage.getItem('unspun_volume'));
    return Number.isFinite(saved) && saved >= 0 && saved <= 1 ? saved : 0.35;
  });
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [nowPlaying, setNowPlaying] = useState<ResolvedTrackPreview | null>(null);
  const [exportTheme, setExportTheme] = useState<ExportThemeId>('acid-editorial');

  const pointerStartX = useRef<number | null>(null);
  const holdTimer = useRef<number | null>(null);
  const wasHoldRef = useRef(false);
  const playerRef = useRef<WrappedMusicPlayer | null>(null);

  // Initialize dual-deck real music crossfader
  useEffect(() => {
    const player = new WrappedMusicPlayer();
    player.setVolume(volume);
    playerRef.current = player;
    return () => {
      player.stop();
      playerRef.current = null;
    };
  }, []);

  useEffect(() => {
    playerRef.current?.setVolume(volume);
    try {
      localStorage.setItem('unspun_volume', String(volume));
    } catch {
      // Ignore storage errors
    }
  }, [volume]);

  useEffect(() => {
    playerRef.current?.setVolume(volume);
  }, [volume]);

  // Play a distinct real song on every slide (resolving current slide FIRST, then gently prefetching next!)
  useEffect(() => {
    let cancelled = false;
    const pool = stats.soundtrackPool.length > 0 ? stats.soundtrackPool : stats.topTracks;
    if (pool.length === 0) return;

    const loadCurrentAndNext = async () => {
      // Try current slide's assigned track; if no preview exists, try up to 2 fallback tracks
      let resolved: ResolvedTrackPreview | null = null;
      for (let attempt = 0; attempt < Math.min(3, pool.length); attempt++) {
        if (cancelled) return;
        const candidate = pool[(slide + attempt) % pool.length];
        const key = `${normalizeKey(candidate.artist)}::${normalizeKey(candidate.track)}`;
        resolved = await resolveTrackPreview(
          candidate.artist,
          candidate.track,
          stats.previewUrlByKey?.[key]
        );
        if (resolved) break;
      }

      if (cancelled || !resolved || !playerRef.current) return;
      setNowPlaying(resolved);
      playerRef.current.setMuted(!soundEnabled);
      if (soundEnabled && !paused && !holding) {
        const ok = await playerRef.current.playUrl(resolved.previewUrl);
        if (!cancelled) {
          setMusicPlaying(ok);
          setAutoplayBlocked(!ok);
        }
      }

      // Gently prefetch ONLY the next slide after current slide starts (avoids API rate-limiting!)
      if (!cancelled && slide + 1 < totalSlides && pool.length > 1) {
        const nextCandidate = pool[(slide + 1) % pool.length];
        const nextKey = `${normalizeKey(nextCandidate.artist)}::${normalizeKey(nextCandidate.track)}`;
        window.setTimeout(() => {
          if (!cancelled) {
            void resolveTrackPreview(
              nextCandidate.artist,
              nextCandidate.track,
              stats.previewUrlByKey?.[nextKey]
            );
          }
        }, 700);
      }
    };

    void loadCurrentAndNext();

    return () => {
      cancelled = true;
    };
  }, [slide, stats, soundEnabled]);

  // Keep music pause/mute state tightly synced with Story controls
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    player.setMuted(!soundEnabled);
    player.setPaused(paused || holding || !soundEnabled);
    if (paused || holding || !soundEnabled) {
      setMusicPlaying(false);
    } else if (nowPlaying) {
      void player.playUrl(nowPlaying.previewUrl).then((ok) => {
        setMusicPlaying(ok);
        setAutoplayBlocked(!ok);
      });
    }
  }, [paused, holding, soundEnabled, nowPlaying]);

  const unlockAndPlayMusic = useCallback(() => {
    setSoundEnabled(true);
    setAutoplayBlocked(false);
    const player = playerRef.current;
    if (!player) return;
    // Synchronously unlock persistent Audio element for iOS Safari & Android Chrome
    player.unlockFromGesture();
    if (nowPlaying) {
      player.setMuted(false);
      player.setPaused(false);
      void player.playUrl(nowPlaying.previewUrl).then((ok) => {
        setMusicPlaying(ok);
        setAutoplayBlocked(!ok);
      });
    }
  }, [nowPlaying]);

  const isAutoAdvancing = !paused && !holding && !quizHolding && slide < studioSlideIndex;
  const isStudioSlide = slide === studioSlideIndex;
  const isLightTop =
    currentSlideType === 'scale' || currentSlideType === 'tracks' || currentSlideType === 'discovery';

  // Sync outer ambient WebGL shader halo to each slide's cohesive color world
  useEffect(() => {
    const paletteMap: Record<typeof currentSlideType, [string, string, string, string]> = {
      scale: ['#081408', '#c8ff00', '#00b86b', '#1a3a1a'],
      artists: adaptivePalette ?? ['#120816', '#e11d74', '#6d1b5c', '#ff6b9d'],
      sprint: ['#0a1628', '#d2ff28', '#38bdf8', '#1e293b'],
      tracks: ['#18120e', '#f5f1e8', '#e63928', '#33241c'],
      seasons: ['#090d18', '#fde047', '#be185d', '#38bdf8'],
      streak: ['#16070a', '#ff4d1a', '#b81d38', '#ffd166'],
      clock: ['#050614', '#5eead4', '#4f46e5', '#a78bfa'],
      aura: adaptivePalette ?? stats.seedPalette,
      skip: ['#120810', '#ff2a6d', '#1ed760', '#181020'],
      discovery: ['#0c0a1d', '#d2ff28', '#3b1d8e', '#1a103d'],
      era: ['#0b1128', '#38bdf8', '#3b0764', '#d2ff28'],
      poster: EXPORT_THEMES[exportTheme].shaderPalette,
    };
    onPaletteChange(paletteMap[currentSlideType] ?? stats.seedPalette);
  }, [currentSlideType, adaptivePalette, stats.seedPalette, exportTheme, onPaletteChange]);

  const goToSlide = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(totalSlides - 1, next));
      if (clamped === slide) return;
      setDirection(clamped > slide ? 1 : -1);
      setSlide(clamped);
      setProgress(0);
    },
    [slide, totalSlides]
  );

  const goNext = useCallback(() => {
    if (slide < totalSlides - 1) goToSlide(slide + 1);
  }, [slide, totalSlides, goToSlide]);

  const goPrev = useCallback(() => {
    if (slide > 0) goToSlide(slide - 1);
  }, [slide, goToSlide]);

  // Smooth RAF auto-advance
  useEffect(() => {
    if (!isAutoAdvancing) return;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      setProgress((prev) => {
        const next = prev + dt / SLIDE_DURATION_MS;
        if (next >= 1) {
          queueMicrotask(() => {
            setDirection(1);
            setSlide((s) => Math.min(totalSlides - 1, s + 1));
          });
          return 0;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isAutoAdvancing, slide, totalSlides]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === 'Escape') {
        onExit();
      } else if ((e.key === 'r' || e.key === 'R') && isDemo && onShuffleDemo) {
        onShuffleDemo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, onExit, isDemo, onShuffleDemo]);

  // Press-and-hold pause + swipe + edge taps inside the Story Stage
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (soundEnabled) {
      playerRef.current?.unlockFromGesture();
      if (autoplayBlocked) unlockAndPlayMusic();
    }
    if ((e.target as HTMLElement).closest('button, select, a')) return;
    pointerStartX.current = e.clientX;
    wasHoldRef.current = false;
    holdTimer.current = window.setTimeout(() => {
      setHolding(true);
      wasHoldRef.current = true;
    }, 200);
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    if (holding) setHolding(false);
    if ((e.target as HTMLElement).closest('button, select, a')) {
      pointerStartX.current = null;
      return;
    }
    if (pointerStartX.current === null) return;
    const dx = e.clientX - pointerStartX.current;
    pointerStartX.current = null;

    if (wasHoldRef.current) return;

    if (Math.abs(dx) > 42) {
      if (dx < 0) goNext();
      else goPrev();
      return;
    }

    if (isStudioSlide) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.34) goPrev();
    else goNext();
  };

  const handleStagePointerCancel = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    setHolding(false);
    pointerStartX.current = null;
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-center sm:p-4 select-none">
      {/* Desktop Top Floating Controls (outside the 9:16 story canvas!) */}
      <div className="hidden sm:flex fixed top-4 inset-x-6 z-30 items-center justify-between pointer-events-none">
        <div className="flex items-center gap-2.5 pointer-events-auto">
          <div className="flex items-center gap-2 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 px-3.5 py-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C8FF00]" />
            <span className="font-poster tracking-wider text-sm text-white">UNSPUN</span>
          </div>

          {spotifyTimeRange && onSelectSpotifyRange ? (
            <select
              aria-label="Select Spotify time window"
              value={spotifyTimeRange}
              onChange={(e) => {
                onSelectSpotifyRange(e.target.value as SpotifyTimeRange);
                setProgress(0);
              }}
              className="rounded-full border border-[#1ED760]/60 bg-black/65 backdrop-blur-xl px-3.5 py-1.5 font-mono-tabular text-xs font-bold text-[#1ED760] focus:outline-none cursor-pointer"
            >
              <option value="short_term" className="bg-[#0b0b12] text-white">
                Last 4 Weeks
              </option>
              <option value="medium_term" className="bg-[#0b0b12] text-white">
                Last 6 Months
              </option>
              <option value="long_term" className="bg-[#0b0b12] text-white">
                Last ~1 Year
              </option>
            </select>
          ) : (
            <select
              aria-label="Select recap year"
              value={selectedYear === 'all' ? 'all' : String(selectedYear)}
              onChange={(e) => {
                const v = e.target.value;
                onSelectYear(v === 'all' ? 'all' : Number(v));
                setProgress(0);
              }}
              className="rounded-full border border-white/20 bg-black/55 backdrop-blur-xl px-3.5 py-1.5 font-mono-tabular text-xs font-bold text-white focus:outline-none focus:border-[#C8FF00] cursor-pointer"
            >
              {yearsAvailable.map((yr) => (
                <option key={yr} value={yr} className="bg-[#0b0b12] text-white">
                  {yr}
                </option>
              ))}
              {yearsAvailable.length > 1 && (
                <option value="all" className="bg-[#0b0b12] text-white">
                  All-Time
                </option>
              )}
            </select>
          )}

          {liveSourceLabel && !isDemo && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00E88F] text-[#0A0A0E] border-2 border-[#0A0A0E] shadow-brutal-sm px-3 py-1 font-mono-tabular text-xs font-bold">
              ● {liveSourceLabel}
            </span>
          )}

          {isDemo && (
            <button
              type="button"
              onClick={() => {
                playClickPop(soundEnabled);
                onShuffleDemo?.();
              }}
              title="Generate fresh randomized listening data (Press R)"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE600] hover:bg-[#fff04d] text-[#0A0A0E] border-2 border-[#0A0A0E] shadow-brutal-sm px-3.5 py-1.5 font-mono-tabular text-xs font-bold transition cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              {demoPersonaName ?? 'Random Demo'} · Shuffle
            </button>
          )}
          {onOpenExplorer && (
            <button
              type="button"
              onClick={onOpenExplorer}
              title="Open Explorer Dashboard (Heatmap, History & Artist Deep-Dive)"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/18 bg-black/55 hover:bg-white/15 px-3.5 py-1.5 font-mono-tabular text-xs font-bold text-white backdrop-blur-xl transition cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-[#D2FF28]" />
              Explore
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Resume story' : 'Pause story'}
            className="p-2.5 rounded-full border border-white/15 bg-black/55 hover:bg-white/20 text-white backdrop-blur-xl transition cursor-pointer"
          >
            {paused || holding ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>

          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-black/55 backdrop-blur-xl pl-1.5 pr-3 py-1">
            <button
              type="button"
              onClick={() => {
                if (!soundEnabled || autoplayBlocked) {
                  unlockAndPlayMusic();
                } else {
                  setSoundEnabled(false);
                }
              }}
              aria-label={soundEnabled && !autoplayBlocked ? 'Mute music' : 'Play music'}
              title={soundEnabled && !autoplayBlocked ? 'Mute soundtrack' : 'Play soundtrack'}
              className={`p-1.5 rounded-full transition cursor-pointer ${
                soundEnabled && !autoplayBlocked
                  ? 'text-[#1ED760]'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              {soundEnabled && !autoplayBlocked && volume > 0 ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              aria-label="Music volume"
              min={0}
              max={1}
              step={0.02}
              value={soundEnabled ? volume : 0}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                if (v > 0 && (!soundEnabled || autoplayBlocked)) {
                  unlockAndPlayMusic();
                } else if (v === 0) {
                  setSoundEnabled(false);
                }
              }}
              className="w-16 accent-[#1ED760] h-1 bg-white/25 rounded-full cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={onToggleReducedMotion}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-2 font-mono-tabular text-[11px] font-bold backdrop-blur-xl transition cursor-pointer ${
              reducedMotion
                ? 'border-[#C8FF00] bg-[#C8FF00]/20 text-[#C8FF00]'
                : 'border-white/15 bg-black/55 text-white/75 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {reducedMotion ? 'Calm' : 'Motion'}
          </button>

          <button
            type="button"
            onClick={onExit}
            aria-label="Back to landing"
            className="p-2.5 rounded-full border border-white/15 bg-black/55 hover:bg-white/20 text-white backdrop-blur-xl transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Desktop Left / Right Theater Arrows */}
      <button
        type="button"
        onClick={goPrev}
        disabled={slide === 0}
        aria-label="Previous slide"
        className="hidden sm:flex fixed left-6 top-1/2 -translate-y-1/2 z-30 h-13 w-13 items-center justify-center rounded-full bg-black/55 hover:bg-[#FFE600] hover:text-black border border-white/20 text-white backdrop-blur-xl transition disabled:opacity-20 cursor-pointer disabled:cursor-default"
      >
        <ChevronLeft className="w-7 h-7" />
      </button>

      <button
        type="button"
        onClick={goNext}
        disabled={slide === totalSlides - 1}
        aria-label="Next slide"
        className="hidden sm:flex fixed right-6 top-1/2 -translate-y-1/2 z-30 h-13 w-13 items-center justify-center rounded-full bg-black/55 hover:bg-[#FFE600] hover:text-black border border-white/20 text-white backdrop-blur-xl transition disabled:opacity-20 cursor-pointer disabled:cursor-default"
      >
        <ChevronRight className="w-7 h-7" />
      </button>

      {/* THE 9:16 SPOTIFY-WRAPPED THEATRICAL STORY STAGE */}
      <motion.div
        layout
        transition={{ duration: 0.42, ease: EDITORIAL_EASE }}
        onPointerDown={handleStagePointerDown}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerCancel}
        className={`relative overflow-hidden w-full h-[100dvh] sm:h-[min(86vh,790px)] sm:rounded-[32px] sm:ring-1 sm:ring-white/18 sm:shadow-[0_32px_100px_rgba(0,0,0,0.75)] ${
          isStudioSlide
            ? 'sm:w-[min(92vw,920px)]'
            : 'sm:w-[min(92vw,428px)]'
        }`}
      >
        {/* Inside-Stage Segmented Story Progress Bars (Authentic Story UX!) */}
        <div className="absolute top-0 inset-x-0 z-30 px-3.5 pt-3 pb-2 pointer-events-none">
          <div className="flex gap-1.5 pointer-events-auto">
            {Array.from({ length: totalSlides }).map((_, idx) => {
              const fill =
                idx < slide ? 1 : idx === slide ? (isStudioSlide ? 1 : progress) : 0;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Jump to slide ${idx + 1}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    goToSlide(idx);
                  }}
                  className={`h-1.5 flex-1 rounded-full overflow-hidden cursor-pointer transition ${
                    isLightTop ? 'bg-black/20' : 'bg-white/25'
                  }`}
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-75 ${
                      isLightTop ? 'bg-[#0A0A0E]' : 'bg-white'
                    }`}
                    style={{ width: `${Math.min(100, fill * 100)}%` }}
                  />
                </button>
              );
            })}
          </div>

          {/* Mobile Compact Top Row (inside stage on small screens only) */}
          <div className="flex sm:hidden items-center justify-between mt-2.5 pointer-events-auto">
            <div className="flex items-center gap-1.5">
              <span
                className={`font-poster text-sm tracking-wider ${
                  isLightTop ? 'text-[#0A0A0E]' : 'text-white'
                }`}
              >
                UNSPUN
              </span>
              {isDemo && (
                <button
                  type="button"
                  onClick={() => {
                    playClickPop(soundEnabled);
                    onShuffleDemo?.();
                  }}
                  className="rounded-full bg-[#0A0A0E] text-[#FFE600] px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold flex items-center gap-1"
                >
                  <Shuffle className="w-3 h-3" />
                  Shuffle
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (!soundEnabled || autoplayBlocked) unlockAndPlayMusic();
                  else setSoundEnabled(false);
                }}
                aria-label={soundEnabled && !autoplayBlocked ? 'Mute music' : 'Play music'}
                className="p-1.5 rounded-full bg-black/45 text-white"
              >
                {soundEnabled && !autoplayBlocked ? (
                  <Volume2 className="w-3.5 h-3.5 text-[#1ED760]" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="p-1.5 rounded-full bg-black/45 text-white"
              >
                {paused || holding ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={onExit}
                className="p-1.5 rounded-full bg-black/45 text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Silky Overlapping Slide Transitions (zero black flash between slides!) */}
        <div className="relative h-full w-full overflow-hidden">
          <AnimatePresence initial={false} custom={direction}>
            <motion.div
              key={`${slide}-${stats.scopeLabel}-${stats.totalMinutes}`}
              custom={direction}
              variants={{
                enter: (dir: number) =>
                  reducedMotion
                    ? { opacity: 0 }
                    : {
                        x: dir > 0 ? '100%' : '-100%',
                        scale: 0.96,
                        opacity: 0.35,
                      },
                center: {
                  x: '0%',
                  scale: 1,
                  opacity: 1,
                },
                exit: (dir: number) =>
                  reducedMotion
                    ? { opacity: 0 }
                    : {
                        x: dir > 0 ? '-32%' : '32%',
                        scale: 0.92,
                        opacity: 0,
                      },
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={
                reducedMotion
                  ? { duration: 0.18, ease: 'easeOut' }
                  : {
                      x: { type: 'spring', stiffness: 280, damping: 32, mass: 0.9 },
                      scale: { duration: 0.45, ease: EDITORIAL_EASE },
                      opacity: { duration: 0.35, ease: 'easeOut' },
                    }
              }
              style={{ willChange: 'transform, opacity' }}
              className="absolute inset-0 h-full w-full"
            >
            {currentSlideType === 'scale' && <SlideScale stats={stats} reducedMotion={reducedMotion} />}
            {currentSlideType === 'artists' && (
              <SlideTopArtists
                stats={stats}
                reducedMotion={reducedMotion}
                musicPlaying={musicPlaying}
                adaptivePalette={adaptivePalette}
                onInteractiveHoldChange={setQuizHolding}
              />
            )}
            {currentSlideType === 'sprint' && (
              <SlideArtistSprint
                allEvents={allEvents}
                selectedYear={selectedYear}
                customRange={customRange}
                coverArtByKey={stats.coverArtByKey}
                reducedMotion={reducedMotion}
              />
            )}
            {currentSlideType === 'tracks' && <SlideTopTracks stats={stats} reducedMotion={reducedMotion} />}
            {currentSlideType === 'seasons' && (
              <SlideFourSeasons
                allEvents={allEvents}
                selectedYear={selectedYear}
                coverArtByKey={stats.coverArtByKey}
                reducedMotion={reducedMotion}
              />
            )}
            {currentSlideType === 'streak' && <SlideObsessionStreak stats={stats} reducedMotion={reducedMotion} />}
            {currentSlideType === 'clock' && <SlideChronotype stats={stats} reducedMotion={reducedMotion} />}
            {currentSlideType === 'aura' && (
              <SlideAudioAura
                stats={stats}
                reducedMotion={reducedMotion}
                musicPlaying={musicPlaying}
                adaptivePalette={adaptivePalette}
              />
            )}
            {currentSlideType === 'skip' && <SlideSkipLoyalty stats={stats} reducedMotion={reducedMotion} />}
            {currentSlideType === 'discovery' && <SlideDiscovery stats={stats} reducedMotion={reducedMotion} />}
            {currentSlideType === 'era' && (
              <SlideEraComparison
                allEvents={allEvents}
                yearsAvailable={yearsAvailable}
                reducedMotion={reducedMotion}
              />
            )}
            {currentSlideType === 'poster' && (
              <SlidePosterStudio
                stats={stats}
                reducedMotion={reducedMotion}
                themeId={exportTheme}
                onThemeChange={setExportTheme}
                soundEnabled={soundEnabled}
                isDemo={isDemo}
                onShuffleDemo={onShuffleDemo}
                onOpenExplorer={onOpenExplorer}
              />
            )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Subtle tactile paper/film grain inside poster stage */}
        <div className="slide-grain" aria-hidden="true" />

        {/* Mobile Floating Now Playing / Tap-for-Sound Pill (visible on phones!) */}
        {!isStudioSlide && (
          <div className="sm:hidden absolute bottom-3 inset-x-0 z-30 flex justify-center pointer-events-none px-4">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!soundEnabled || autoplayBlocked) unlockAndPlayMusic();
                else setSoundEnabled(false);
              }}
              className={`pointer-events-auto inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 backdrop-blur-xl border text-xs font-bold shadow-lg max-w-[88%] ${
                autoplayBlocked
                  ? 'bg-[#1ED760] text-[#07140B] border-[#1ED760]'
                  : 'bg-black/65 text-white border-white/15'
              }`}
            >
              <Music2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {autoplayBlocked
                  ? 'Tap to Play Music'
                  : nowPlaying
                  ? `${nowPlaying.track} · ${nowPlaying.artist}`
                  : 'Loading soundtrack…'}
              </span>
            </button>
          </div>
        )}
      </motion.div>

      {/* Live Now Playing Music Pill + Controls Below Story Stage */}
      <div className="hidden sm:flex items-center justify-between gap-4 mt-3.5 w-full max-w-[440px]">
        <button
          type="button"
          onClick={() => {
            if (!soundEnabled || autoplayBlocked) unlockAndPlayMusic();
            else setSoundEnabled(false);
          }}
          className={`flex items-center gap-2.5 rounded-full px-3.5 py-1.5 backdrop-blur-xl border transition min-w-0 max-w-[290px] cursor-pointer ${
            autoplayBlocked
              ? 'bg-[#1ED760] text-[#07140B] border-[#1ED760] animate-pulse'
              : 'bg-black/55 hover:bg-black/75 text-white border-white/15'
          }`}
        >
          {nowPlaying?.artworkUrl || stats.coverArtByKey?.[`${normalizeKey(nowPlaying?.artist ?? '')}::${normalizeKey(nowPlaying?.track ?? '')}`] ? (
            <img
              src={
                stats.coverArtByKey?.[`${normalizeKey(nowPlaying?.artist ?? '')}::${normalizeKey(nowPlaying?.track ?? '')}`] ??
                nowPlaying?.artworkUrl
              }
              alt=""
              className={`w-6 h-6 rounded-full object-cover shrink-0 ${
                musicPlaying && !reducedMotion ? 'animate-vinyl' : ''
              }`}
            />
          ) : (
            <Music2 className="w-4 h-4 shrink-0 text-[#1ED760]" />
          )}

          <div className="min-w-0 text-left">
            <div className="text-xs font-bold truncate leading-tight">
              {autoplayBlocked
                ? 'Click to Play Soundtrack'
                : nowPlaying
                ? nowPlaying.track
                : 'Finding preview…'}
            </div>
            {nowPlaying && !autoplayBlocked && (
              <div className="text-[10px] opacity-65 truncate leading-tight">
                {nowPlaying.artist}
              </div>
            )}
          </div>

          {musicPlaying && !autoplayBlocked && (
            <div className="flex items-end gap-[2px] h-3.5 ml-1 shrink-0" aria-hidden="true">
              {[0.5, 1, 0.7].map((h, i) => (
                <motion.span
                  key={i}
                  className="w-[2.5px] rounded-full bg-[#1ED760]"
                  animate={
                    reducedMotion
                      ? { height: `${h * 12}px` }
                      : { height: [`${h * 4}px`, `${h * 14}px`, `${h * 5}px`] }
                  }
                  transition={{
                    duration: 0.55 + i * 0.12,
                    repeat: Infinity,
                    repeatType: 'mirror',
                  }}
                />
              ))}
            </div>
          )}
        </button>

        <span className="font-mono-tabular text-[11px] text-white/55 shrink-0">
          {slide + 1} / {totalSlides}
          {holding ? ' · HOLD' : paused ? ' · PAUSED' : ''}
        </span>
      </div>
    </div>
  );
}
