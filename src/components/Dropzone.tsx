import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  CalendarPlus,
  Check,
  ChevronDown,
  Compass,
  Copy,
  Database,
  FileArchive,
  Play,
  Radio,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import type { VaultMetadata } from '../storage/vault';
import { EDITORIAL_EASE, MaskedLine, ProceduralVinyl } from './StoryPlayer/MotionPrimitives';
import { GenerativeAlbumCover } from './StoryPlayer/GraphicMotifs';
import {
  getEnvSpotifyClientId,
  getSavedSpotifyClientId,
  getSpotifyRedirectUri,
} from '../adapters/spotifyPkce';
import { getSavedLastFmApiKey } from '../adapters/liveSync';

export type ConnectTab = 'zip' | 'spotify' | 'scrobbler';

interface DropzoneProps {
  onFilesSelected: (files: FileList | File[]) => void;
  onPlayDemo: () => void;
  onConnectSpotify: (clientId: string) => void;
  onSyncListenBrainz: (username: string) => void;
  onSyncLastFm: (username: string, apiKey: string) => void;
  onCancelSync?: () => void;
  savedVault?: VaultMetadata | null;
  onResumeVault?: (mode: 'story' | 'explorer') => void;
  onWipeVault?: () => void;
  isProcessing: boolean;
  canCancelSync?: boolean;
  progressStage: string;
  progressPercent: number;
  errorMessage: string | null;
  reducedMotion: boolean;
}

function downloadSpotifyReminderIcs() {
  const target = new Date(Date.now() + 14 * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = target.getUTCFullYear();
  const m = pad(target.getUTCMonth() + 1);
  const d = pad(target.getUTCDate());
  const stamp = `${y}${m}${d}T100000Z`;
  const endStamp = `${y}${m}${d}T103000Z`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Unspun//Spotify Export Reminder//EN',
    'BEGIN:VEVENT',
    `UID:unspun-reminder-${Date.now()}@unspun.local`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${stamp}`,
    `DTEND:${endStamp}`,
    'SUMMARY:Unwrap your Spotify Extended History in Unspun',
    'DESCRIPTION:Check your inbox for your Spotify Extended Streaming History ZIP and drop it into Unspun locally.',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'unspun-spotify-export-reminder.ics';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const TAB_ORDER: ConnectTab[] = ['zip', 'spotify', 'scrobbler'];

export function Dropzone({
  onFilesSelected,
  onPlayDemo,
  onConnectSpotify,
  onSyncListenBrainz,
  onSyncLastFm,
  onCancelSync,
  savedVault,
  onResumeVault,
  onWipeVault,
  isProcessing,
  canCancelSync = false,
  progressStage,
  progressPercent,
  errorMessage,
  reducedMotion,
}: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<ConnectTab>('zip');
  const [tabDirection, setTabDirection] = useState(1);
  const [dragActive, setDragActive] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const selectTab = (next: ConnectTab) => {
    if (next === tab) return;
    setTabDirection(TAB_ORDER.indexOf(next) > TAB_ORDER.indexOf(tab) ? 1 : -1);
    setTab(next);
  };

  // Spotify PKCE state (supports 1-click mode when VITE_SPOTIFY_CLIENT_ID is set)
  const envClientId = getEnvSpotifyClientId();
  const [spotifyClientId, setSpotifyClientId] = useState(() => getSavedSpotifyClientId());
  const [showCustomSpotify, setShowCustomSpotify] = useState(!envClientId);
  const [copiedUri, setCopiedUri] = useState(false);
  const redirectUri = getSpotifyRedirectUri();

  // ListenBrainz / Last.fm state
  const [scrobblerProvider, setScrobblerProvider] = useState<'listenbrainz' | 'lastfm'>('listenbrainz');
  const [username, setUsername] = useState('');
  const [lastFmApiKey, setLastFmApiKey] = useState(() => getSavedLastFmApiKey());

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  const copyRedirect = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri);
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="relative z-10 min-h-screen w-full flex flex-col justify-between overflow-x-hidden">
      {/* Main Content Container */}
      <div className="w-full max-w-6xl mx-auto px-5 sm:px-10 py-6 sm:py-8 flex-1 flex flex-col justify-between">
        {/* Sleek Editorial Brand Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#D2FF28] shadow-[0_0_24px_rgba(210,255,40,0.35)]">
              <span className="h-3 w-3 rounded-full bg-[#09090D]" />
            </div>
            <div>
              <div className="font-bold tracking-[-0.03em] text-xl leading-none text-white">
                Unspun
              </div>
              <div className="font-mono-tabular text-[10px] font-bold tracking-[0.18em] uppercase text-white/55 mt-0.5">
                v0.5 · INTERACTIVE STORIES + BLEND
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.08] ring-1 ring-white/15 backdrop-blur-xl px-3.5 py-1.5 font-mono-tabular text-[11px] sm:text-xs text-white/85">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1ED760] shrink-0" />
            <span>100% in-browser · zero backend</span>
          </div>
        </header>

        {/* Main Hero Split */}
        <main className="my-auto py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left: Clean, Museum-Grade Spotify Editorial Hero */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 ring-1 ring-white/15 backdrop-blur-md px-3.5 py-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.16em] text-[#D2FF28]">
              <Sparkles className="w-3.5 h-3.5" />
              Spotify Live · ZIP Drop · ListenBrainz
            </div>

            <div>
              <MaskedLine reducedMotion={reducedMotion} delay={0.06}>
                <h1 className="font-bold tracking-[-0.045em] text-[clamp(3.1rem,7.8vw,5.8rem)] leading-[0.95] text-white">
                  Your year in sound,
                </h1>
              </MaskedLine>
              <MaskedLine reducedMotion={reducedMotion} delay={0.13}>
                <div className="flex items-baseline flex-wrap gap-x-4">
                  <span className="font-editorial italic text-[clamp(3.5rem,8.4vw,6.4rem)] leading-[0.95] text-[#D2FF28]">
                    unspun.
                  </span>
                </div>
              </MaskedLine>
            </div>

            <motion.p
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22, duration: 0.55, ease: EDITORIAL_EASE }}
              className="text-base sm:text-lg text-white/75 max-w-xl leading-relaxed"
            >
              Connect your Spotify account live, sync a ListenBrainz or Last.fm username, or drop
              your complete Spotify ZIP archive for an 8-slide kinetic recap and print-sharp posters.
            </motion.p>

            {/* Refined High-Contrast CTAs */}
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.55, ease: EDITORIAL_EASE }}
              className="flex flex-wrap items-center gap-3.5 pt-1"
            >
              <button
                type="button"
                onClick={onPlayDemo}
                disabled={isProcessing}
                className="group inline-flex items-center gap-2.5 rounded-full bg-[#D2FF28] hover:bg-[#e1ff66] active:scale-[0.98] text-[#0B120C] font-bold text-base sm:text-lg px-7 py-4 shadow-[0_14px_40px_rgba(210,255,40,0.3)] transition cursor-pointer disabled:opacity-60"
              >
                <Play className="w-5 h-5 fill-[#0B120C] transition-transform group-hover:scale-110" />
                Play Demo Wrapped
                <span className="inline-flex items-center gap-1 rounded-full bg-black/10 px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold uppercase">
                  <Shuffle className="w-3 h-3" />
                  Random
                </span>
              </button>

              <button
                type="button"
                onClick={() => selectTab('spotify')}
                disabled={isProcessing}
                className="inline-flex items-center gap-2 rounded-full bg-[#1ED760] hover:bg-[#2ee570] active:scale-[0.97] text-[#07140B] font-bold text-sm sm:text-base px-6 py-4 shadow-[0_12px_32px_rgba(30,215,96,0.25)] transition cursor-pointer"
              >
                <Zap className="w-4 h-4 fill-[#07140B]" />
                Connect Spotify
              </button>
            </motion.div>

            {/* Saved Local IndexedDB Vault Resume Banner */}
            {savedVault && onResumeVault && (
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl bg-white/[0.08] ring-1 ring-white/15 backdrop-blur-xl p-4 flex flex-wrap items-center justify-between gap-3 max-w-xl"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#D2FF28]/15 text-[#D2FF28] flex items-center justify-center shrink-0">
                    <Database className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em] text-[#D2FF28]">
                      SAVED IN LOCAL VAULT
                    </div>
                    <div className="font-bold text-sm text-white truncate">
                      {savedVault.label}{' '}
                      <span className="font-normal text-white/60">
                        · {savedVault.eventCount.toLocaleString('en-US')} plays
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onResumeVault('story')}
                    className="rounded-full bg-white text-[#111116] hover:bg-[#D2FF28] px-3 py-1.5 font-bold text-xs transition cursor-pointer"
                  >
                    Open Story
                  </button>
                  <button
                    type="button"
                    onClick={() => onResumeVault('explorer')}
                    className="inline-flex items-center gap-1 rounded-full bg-white/12 hover:bg-white/20 text-white px-3 py-1.5 font-bold text-xs transition cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5 text-[#D2FF28]" />
                    Explorer
                  </button>
                  {onWipeVault && (
                    <button
                      type="button"
                      onClick={onWipeVault}
                      title="Wipe All Local Data"
                      className="p-1.5 rounded-full bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </div>

          {/* Right: Sleek Archival Cream Connect Card (Zero Cartoon Borders!) */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.6, ease: EDITORIAL_EASE }}
            className="lg:col-span-5"
          >
            <motion.div
              layout={!reducedMotion}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`relative rounded-[28px] p-5 sm:p-6 text-[#111116] shadow-[0_28px_80px_rgba(0,0,0,0.55)] ring-1 ring-white/25 transition-colors duration-200 overflow-hidden ${
                dragActive ? 'bg-[#D2FF28] scale-[1.015]' : 'bg-[#F5F1E8]'
              }`}
            >

              <input
                ref={inputRef}
                type="file"
                accept=".zip,.json,.jsonl,.ndjson,.csv,application/zip,application/json,text/csv"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onFilesSelected(e.target.files);
                    e.target.value = '';
                  }
                }}
              />

              {/* 3-Tab Mode Switcher with Silky Sliding Spring Pill */}
              <div className="relative z-10 grid grid-cols-3 gap-1 bg-[#111116]/10 p-1 rounded-2xl mb-5">
                {[
                  { id: 'zip' as const, label: 'ZIP Drop', icon: Upload, accent: '#D2FF28' },
                  { id: 'spotify' as const, label: 'Spotify Live', icon: Zap, accent: '#1ED760' },
                  { id: 'scrobbler' as const, label: 'LB / Last.fm', icon: Radio, accent: '#FF6B4A' },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      disabled={isProcessing}
                      whileTap={reducedMotion ? undefined : { scale: 0.96 }}
                      onClick={() => selectTab(item.id)}
                      className={`relative rounded-xl py-2.5 px-2 font-mono-tabular font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        active ? 'text-white' : 'text-[#111116]/65 hover:text-[#111116]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="connectTabPill"
                          transition={
                            reducedMotion
                              ? { duration: 0 }
                              : { type: 'spring', stiffness: 460, damping: 32 }
                          }
                          className="absolute inset-0 rounded-xl bg-[#111116] shadow-[0_6px_18px_rgba(17,17,22,0.28)]"
                        />
                      )}
                      <motion.span
                        animate={
                          active && !reducedMotion
                            ? { scale: [1, 1.2, 1], rotate: [0, -8, 0] }
                            : { scale: 1, rotate: 0 }
                        }
                        transition={{ duration: 0.32 }}
                        className="relative z-10 flex items-center"
                        style={active ? { color: item.accent } : undefined}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                      </motion.span>
                      <span className="relative z-10 truncate">{item.label}</span>
                    </motion.button>
                  );
                })}
              </div>

              <div className="relative z-10">
                <AnimatePresence mode="wait" initial={false} custom={tabDirection}>
                {isProcessing ? (
                  <motion.div
                    key="processing"
                    initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                    className="w-full space-y-3 py-8 text-center"
                  >
                    <div className="font-bold text-lg text-[#111116]">
                      {progressStage || 'Processing locally…'}
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#111116]/12 overflow-hidden">
                      <motion.div
                        className="h-full bg-[#1ED760] rounded-full"
                        initial={{ width: '8%' }}
                        animate={{ width: `${Math.max(10, progressPercent)}%` }}
                        transition={{ duration: 0.25 }}
                      />
                    </div>
                    <div className="font-mono-tabular font-bold text-xs text-[#111116]/55">
                      {progressPercent}% complete
                    </div>
                    {canCancelSync && onCancelSync && (
                      <button
                        type="button"
                        onClick={onCancelSync}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#111116] text-white px-4 py-2 font-mono-tabular font-bold text-xs cursor-pointer"
                      >
                        Stop &amp; Unwrap Now
                      </button>
                    )}
                  </motion.div>
                ) : tab === 'zip' ? (
                  /* TAB 1: 100% OFFLINE SPOTIFY ZIP DROP */
                  <motion.div
                    key="tab-zip"
                    custom={tabDirection}
                    initial={
                      reducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, x: tabDirection * 28, filter: 'blur(4px)' }
                    }
                    animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                    exit={
                      reducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, x: tabDirection * -28, filter: 'blur(4px)' }
                    }
                    transition={{ duration: reducedMotion ? 0.12 : 0.26, ease: EDITORIAL_EASE }}
                    className="flex flex-col items-center text-center"
                  >
                    <div className="relative pr-9 mb-4">
                      <div className="absolute top-1/2 -translate-y-1/2 right-0">
                        <ProceduralVinyl
                          seedLabel="Unspun 2026"
                          size={80}
                          accentColor="#D2FF28"
                          secondaryColor="#E11D74"
                          reducedMotion={reducedMotion}
                        />
                      </div>
                      <GenerativeAlbumCover
                        seed="Unspun Mixtape 2026"
                        size={86}
                        rounded="xl"
                        className="relative z-10 shadow-lg"
                      />
                    </div>

                    <h2 className="font-bold tracking-[-0.03em] text-2xl leading-tight text-[#111116]">
                      Drop any music archive
                    </h2>
                    <p className="text-xs text-[#111116]/65 mt-1.5 max-w-xs leading-relaxed">
                      Spotify ZIP/JSON, Apple Music CSV, Last.fm CSV, ListenBrainz JSON/JSONL &amp; YouTube Music Takeout.{' '}
                      <strong className="text-[#111116]">Drop multiple to stitch &amp; dedupe.</strong>
                    </p>

                    <button
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      className="mt-4 w-full rounded-full bg-[#111116] hover:bg-[#22222c] text-white py-3 px-4 font-bold text-sm flex items-center justify-center gap-2 transition shadow-md cursor-pointer"
                    >
                      <FileArchive className="w-4 h-4 text-[#D2FF28]" />
                      Browse ZIP, JSON, JSONL or CSV
                    </button>

                    {/* 3-Step Guide */}
                    <div className="w-full mt-4 pt-3.5 border-t border-[#111116]/12 text-left">
                      <button
                        type="button"
                        onClick={() => setGuideOpen((o) => !o)}
                        className="w-full flex items-center justify-between text-[11px] font-mono-tabular font-bold uppercase tracking-[0.08em] text-[#111116]/70 hover:text-[#111116] cursor-pointer"
                      >
                        <span>How to request your Spotify ZIP</span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${guideOpen ? 'rotate-180' : ''}`}
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {guideOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                          >
                            <ol className="mt-2.5 space-y-1 text-xs text-[#111116]/80 list-decimal list-inside">
                              <li>Open <strong>spotify.com/account/privacy</strong>.</li>
                              <li>Request <strong>Extended Streaming History</strong> (or 1-Year Account Data).</li>
                              <li>Drop the emailed <code className="bg-[#111116]/10 px-1 rounded">.zip</code> here.</li>
                            </ol>
                            <button
                              type="button"
                              onClick={downloadSpotifyReminderIcs}
                              className="mt-2.5 w-full rounded-full bg-[#111116]/10 hover:bg-[#111116]/15 text-[#111116] px-3 py-2 font-mono-tabular font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" />
                              Add 14-Day Calendar Reminder (.ics)
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                ) : tab === 'spotify' ? (
                  /* TAB 2: SPOTIFY LIVE PKCE OAUTH */
                  <motion.form
                    key="tab-spotify"
                    custom={tabDirection}
                    initial={
                      reducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, x: tabDirection * 28, filter: 'blur(4px)' }
                    }
                    animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                    exit={
                      reducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, x: tabDirection * -28, filter: 'blur(4px)' }
                    }
                    transition={{ duration: reducedMotion ? 0.12 : 0.26, ease: EDITORIAL_EASE }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      onConnectSpotify(spotifyClientId);
                    }}
                    className="space-y-3.5 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-bold tracking-[-0.03em] text-xl sm:text-2xl leading-tight text-[#111116]">
                        Spotify Live Connect
                      </h2>
                      <span className="rounded-full bg-[#1ED760]/20 text-[#0A6E31] px-2.5 py-0.5 font-mono-tabular font-bold text-[10px] uppercase">
                        PKCE
                      </span>
                    </div>

                    <p className="text-xs text-[#111116]/70 leading-relaxed">
                      Pulls your live <strong className="text-[#111116]">Top Artists, Top Tracks, real cover art &amp; recent 50 plays</strong> across 4 weeks, 6 months, and ~1 year directly in your browser.
                    </p>

                    {envClientId && !showCustomSpotify ? (
                      <div className="space-y-2.5 pt-1">
                        <button
                          type="submit"
                          className="w-full rounded-full bg-[#1ED760] hover:bg-[#2ee570] active:scale-[0.98] text-[#07140B] py-3.5 px-4 font-bold text-base flex items-center justify-center gap-2 transition shadow-md cursor-pointer"
                        >
                          <Zap className="w-4 h-4 fill-[#07140B]" />
                          Connect with Spotify
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCustomSpotify(true)}
                          className="w-full text-center font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#111116]/55 hover:text-[#111116] cursor-pointer"
                        >
                          Use custom Client ID / Self-host settings
                        </button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <label className="block font-mono-tabular font-bold text-[10px] uppercase tracking-wider text-[#111116]/65 mb-1">
                            Spotify Developer Client ID
                          </label>
                          <input
                            type="text"
                            value={spotifyClientId}
                            onChange={(e) => setSpotifyClientId(e.target.value)}
                            placeholder="Paste 32-character Client ID…"
                            className="w-full rounded-xl bg-white border border-[#111116]/20 px-3.5 py-2.5 font-mono-tabular text-xs text-[#111116] placeholder:text-[#111116]/35 focus:outline-none focus:border-[#111116]"
                          />
                        </div>

                        <div className="rounded-xl bg-white/80 border border-[#111116]/12 p-3 space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-mono-tabular font-bold uppercase text-[#111116]/65">
                            <span>Redirect URI for Spotify Dashboard</span>
                            <button
                              type="button"
                              onClick={copyRedirect}
                              className="inline-flex items-center gap-1 text-[#111116] hover:text-[#1ED760] cursor-pointer"
                            >
                              {copiedUri ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                              {copiedUri ? 'Copied!' : 'Copy'}
                            </button>
                          </div>
                          <code className="block font-mono-tabular text-[11px] font-bold bg-[#111116] text-[#1ED760] rounded-lg px-2.5 py-1.5 break-all">
                            {redirectUri}
                          </code>
                          <p className="text-[10px] text-[#111116]/65 leading-snug">
                            Remove any <code className="font-bold">localhost</code> URIs in your Spotify Dashboard, add the URI above, and hit Save.
                          </p>
                        </div>

                        <button
                          type="submit"
                          className="w-full rounded-full bg-[#1ED760] hover:bg-[#2ee570] active:scale-[0.98] text-[#07140B] py-3 px-4 font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition shadow-md cursor-pointer"
                        >
                          <Zap className="w-4 h-4 fill-[#07140B]" />
                          Connect Spotify Now
                        </button>
                      </>
                    )}
                  </motion.form>
                ) : (
                  /* TAB 3: LISTENBRAINZ & LAST.FM 1-CLICK USERNAME SYNC */
                  <motion.form
                    key="tab-scrobbler"
                    custom={tabDirection}
                    initial={
                      reducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, x: tabDirection * 28, filter: 'blur(4px)' }
                    }
                    animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                    exit={
                      reducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, x: tabDirection * -28, filter: 'blur(4px)' }
                    }
                    transition={{ duration: reducedMotion ? 0.12 : 0.26, ease: EDITORIAL_EASE }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (scrobblerProvider === 'listenbrainz') {
                        onSyncListenBrainz(username);
                      } else {
                        onSyncLastFm(username, lastFmApiKey);
                      }
                    }}
                    className="space-y-3.5 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-bold tracking-[-0.03em] text-xl sm:text-2xl leading-tight text-[#111116]">
                        1-Click Username Sync
                      </h2>
                      <span className="rounded-full bg-[#111116]/10 text-[#111116] px-2.5 py-0.5 font-mono-tabular font-bold text-[10px] uppercase">
                        NO LIMITS
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1 bg-[#111116]/8 p-1 rounded-xl">
                      {[
                        { id: 'listenbrainz' as const, label: 'ListenBrainz (No Key)', activeText: 'text-[#D2FF28]' },
                        { id: 'lastfm' as const, label: 'Last.fm', activeText: 'text-[#FF5740]' },
                      ].map((p) => {
                        const active = scrobblerProvider === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setScrobblerProvider(p.id)}
                            className={`relative rounded-lg py-2 px-2.5 font-mono-tabular font-bold text-xs transition-colors cursor-pointer ${
                              active ? p.activeText : 'text-[#111116]/70 hover:text-[#111116]'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="scrobblerSubPill"
                                transition={
                                  reducedMotion
                                    ? { duration: 0 }
                                    : { type: 'spring', stiffness: 460, damping: 32 }
                                }
                                className="absolute inset-0 rounded-lg bg-[#111116] shadow-sm"
                              />
                            )}
                            <span className="relative z-10">{p.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-xs text-[#111116]/70 leading-relaxed">
                      {scrobblerProvider === 'listenbrainz'
                        ? 'Type your ListenBrainz username for instant real timestamped history — zero API keys needed.'
                        : 'Type your Last.fm username + free API key to pull real timestamped scrobbles.'}
                    </p>

                    <div>
                      <label className="block font-mono-tabular font-bold text-[10px] uppercase tracking-wider text-[#111116]/65 mb-1">
                        {scrobblerProvider === 'listenbrainz' ? 'ListenBrainz Username' : 'Last.fm Username'}
                      </label>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder={scrobblerProvider === 'listenbrainz' ? 'e.g. rob or your username…' : 'Your Last.fm username…'}
                        className="w-full rounded-xl bg-white border border-[#111116]/20 px-3.5 py-2.5 font-mono-tabular text-xs text-[#111116] placeholder:text-[#111116]/35 focus:outline-none focus:border-[#111116]"
                      />
                    </div>

                    <AnimatePresence initial={false}>
                      {scrobblerProvider === 'lastfm' && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                          className="overflow-hidden"
                        >
                          <label className="block font-mono-tabular font-bold text-[10px] uppercase tracking-wider text-[#111116]/65 mb-1">
                            Last.fm API Key (saved locally)
                          </label>
                          <input
                            type="text"
                            value={lastFmApiKey}
                            onChange={(e) => setLastFmApiKey(e.target.value)}
                            placeholder="Paste your free Last.fm API key…"
                            className="w-full rounded-xl bg-white border border-[#111116]/20 px-3.5 py-2.5 font-mono-tabular text-xs text-[#111116] placeholder:text-[#111116]/35 focus:outline-none focus:border-[#111116]"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <button
                      type="submit"
                      className="w-full rounded-full bg-[#111116] hover:bg-[#22222c] active:scale-[0.98] text-white py-3 px-4 font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition shadow-md cursor-pointer"
                    >
                      <Radio className="w-4 h-4 text-[#D2FF28]" />
                      Sync &amp; Unwrap Now
                    </button>
                  </motion.form>
                )}
                </AnimatePresence>

                {/* Error Banner */}
                <AnimatePresence>
                  {errorMessage && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="mt-4 w-full rounded-xl bg-[#E63928] text-white p-3 text-left text-xs font-medium flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMessage}</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </motion.div>
        </main>

        {/* Bottom Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/15 font-mono-tabular text-[11px] font-bold text-white/60">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>FFLATE WEB WORKER</span>
            <span>✦</span>
            <span>SPOTIFY PKCE OAUTH</span>
            <span>✦</span>
            <span>LISTENBRAINZ &amp; LAST.FM</span>
          </div>
          <div>MIT OPEN SOURCE · NO BACKEND REQUIRED</div>
        </footer>
      </div>
    </div>
  );
}
