import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpDown,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  FolderPlus,
  HeartHandshake,
  Image as ImageIcon,
  Play,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { CustomDateRange, IngestSummary, RecapStats } from '../../types';
import {
  buildArtistDeepDive,
  buildDailyHeatmap,
  buildFirstDiscoveriesTimeline,
  filterEventsByScope,
} from '../../engine/explorer';
import { formatReadableDate, getLocalDateParts, normalizeKey } from '../../engine/normalize';
import { GenerativeAlbumCover } from '../StoryPlayer/GraphicMotifs';
import { ListeningHeatmap } from './ListeningHeatmap';
import { ArtistDeepDive } from './ArtistDeepDive';
import { BlendPanel } from './BlendPanel';

interface ExplorerDashboardProps {
  summary: IngestSummary;
  stats: RecapStats;
  yearsAvailable: number[];
  selectedYear: number | 'all';
  customRange: CustomDateRange | null;
  onSelectYear: (year: number | 'all') => void;
  onSelectCustomRange: (range: CustomDateRange | null) => void;
  optInCovers: boolean;
  onToggleOptInCovers: () => void;
  onPlayStory: () => void;
  onExit: () => void;
  onWipeVault: () => void;
  onMergeFiles?: (files: FileList | File[]) => void;
  mergeNotice?: string | null;
  hasSavedVault: boolean;
  initialFriendBlendCode?: string | null;
}

type ExplorerTab = 'overview' | 'history' | 'discoveries' | 'blend';
type SortField = 'date' | 'duration' | 'artist' | 'track';

const PAGE_SIZE = 50;

export function ExplorerDashboard({
  summary,
  stats,
  yearsAvailable,
  selectedYear,
  customRange,
  onSelectYear,
  onSelectCustomRange,
  optInCovers,
  onToggleOptInCovers,
  onPlayStory,
  onExit,
  onWipeVault,
  onMergeFiles,
  mergeNotice,
  hasSavedVault,
  initialFriendBlendCode = null,
}: ExplorerDashboardProps) {
  const mergeInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<ExplorerTab>(
    initialFriendBlendCode ? 'blend' : 'overview'
  );
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedArtist, setSelectedArtist] = useState<string | null>(null);

  // Time Travel custom date range popover state
  const [rangeOpen, setRangeOpen] = useState(false);
  const latestYear = yearsAvailable[0] ?? 2026;
  const [draftStart, setDraftStart] = useState(customRange?.start ?? `${latestYear}-06-01`);
  const [draftEnd, setDraftEnd] = useState(customRange?.end ?? `${latestYear}-08-31`);

  // History table state
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(0);

  const scopeOptions = useMemo(
    () => ({
      year: selectedYear,
      dateRange: customRange ?? undefined,
    }),
    [selectedYear, customRange]
  );

  const heatmap = useMemo(
    () => buildDailyHeatmap(summary.events, scopeOptions),
    [summary.events, scopeOptions]
  );

  const discoveries = useMemo(
    () => buildFirstDiscoveriesTimeline(summary.events),
    [summary.events]
  );

  const artistDeepDive = useMemo(() => {
    if (!selectedArtist) return null;
    return buildArtistDeepDive(summary.events, selectedArtist, scopeOptions);
  }, [summary.events, selectedArtist, scopeOptions]);

  // Filtered & sorted Play History rows
  const filteredHistory = useMemo(() => {
    const scoped = filterEventsByScope(summary.events, scopeOptions);
    const q = search.trim().toLowerCase();

    const matched = scoped.filter(({ ev, dateKey }) => {
      if (selectedDay && dateKey !== selectedDay) return false;
      if (!q) return true;
      return (
        ev.track.toLowerCase().includes(q) ||
        ev.artist.toLowerCase().includes(q) ||
        (ev.album?.toLowerCase().includes(q) ?? false)
      );
    });

    matched.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') cmp = a.ev.ts - b.ev.ts;
      else if (sortField === 'duration') cmp = a.ev.msPlayed - b.ev.msPlayed;
      else if (sortField === 'artist') cmp = a.ev.artist.localeCompare(b.ev.artist);
      else cmp = a.ev.track.localeCompare(b.ev.track);
      return sortAsc ? cmp : -cmp;
    });

    return matched;
  }, [summary.events, scopeOptions, search, selectedDay, sortField, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = filteredHistory.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortAsc((a) => !a);
    else {
      setSortField(field);
      setSortAsc(field === 'artist' || field === 'track');
    }
    setPage(0);
  };

  const applySeasonalPreset = (label: string, start: string, end: string) => {
    setDraftStart(start);
    setDraftEnd(end);
    onSelectCustomRange({ start, end, label });
    setRangeOpen(false);
    setSelectedDay(null);
    setPage(0);
  };

  return (
    <div className="relative z-10 min-h-screen w-full text-white bg-[#09090F]/85 backdrop-blur-xl">
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#09090F]/85 backdrop-blur-2xl">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExit}
              className="flex items-center gap-2 hover:opacity-80 transition cursor-pointer"
            >
              <span className="h-3 w-3 rounded-full bg-[#D2FF28]" />
              <span className="font-bold tracking-tight text-lg">Unspun</span>
            </button>
            <span className="text-white/20">/</span>
            <span className="font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#D2FF28]">
              Explorer · {stats.scopeLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Time Travel Year Selector */}
            {!summary.isLiveSpotifySnapshot && (
              <div className="relative flex items-center gap-1.5">
                <select
                  aria-label="Select year"
                  value={customRange ? 'custom' : selectedYear === 'all' ? 'all' : String(selectedYear)}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'custom') {
                      setRangeOpen(true);
                    } else {
                      onSelectCustomRange(null);
                      onSelectYear(v === 'all' ? 'all' : Number(v));
                      setSelectedDay(null);
                      setPage(0);
                    }
                  }}
                  className="rounded-full border border-white/18 bg-white/[0.06] px-3.5 py-1.5 font-mono-tabular text-xs font-bold text-white focus:outline-none focus:border-[#D2FF28] cursor-pointer"
                >
                  {yearsAvailable.map((yr) => (
                    <option key={yr} value={yr} className="bg-[#0e0e16]">
                      {yr}
                    </option>
                  ))}
                  {yearsAvailable.length > 1 && (
                    <option value="all" className="bg-[#0e0e16]">
                      All-Time
                    </option>
                  )}
                  {customRange && (
                    <option value="custom" className="bg-[#0e0e16]">
                      {customRange.label || `${customRange.start} → ${customRange.end}`}
                    </option>
                  )}
                </select>

                <button
                  type="button"
                  onClick={() => setRangeOpen((o) => !o)}
                  title="Time Travel — Custom Date Range"
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono-tabular text-xs font-bold transition cursor-pointer ${
                    customRange || rangeOpen
                      ? 'border-[#D2FF28] bg-[#D2FF28]/15 text-[#D2FF28]'
                      : 'border-white/15 bg-white/[0.06] text-white/80 hover:text-white'
                  }`}
                >
                  <CalendarRange className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Time Travel</span>
                </button>

                {/* Custom Date Range Popover */}
                <AnimatePresence>
                  {rangeOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      className="absolute right-0 top-11 z-40 w-80 rounded-2xl bg-[#13131E] border border-white/15 p-4 shadow-2xl space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-[#D2FF28]">
                          Time Travel Range
                        </span>
                        <button
                          type="button"
                          onClick={() => setRangeOpen(false)}
                          className="text-white/50 hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            applySeasonalPreset(
                              `Summer ${latestYear}`,
                              `${latestYear}-06-01`,
                              `${latestYear}-08-31`
                            )
                          }
                          className="rounded-full bg-white/10 hover:bg-[#D2FF28] hover:text-black px-2.5 py-1 font-mono-tabular text-[11px] font-bold transition cursor-pointer"
                        >
                          Summer {latestYear}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            applySeasonalPreset(
                              `Spring ${latestYear}`,
                              `${latestYear}-03-01`,
                              `${latestYear}-05-31`
                            )
                          }
                          className="rounded-full bg-white/10 hover:bg-[#D2FF28] hover:text-black px-2.5 py-1 font-mono-tabular text-[11px] font-bold transition cursor-pointer"
                        >
                          Spring {latestYear}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const end = new Date();
                            const start = new Date(Date.now() - 90 * 86_400_000);
                            applySeasonalPreset(
                              'Last 90 Days',
                              getLocalDateParts(start.getTime()).dateKey,
                              getLocalDateParts(end.getTime()).dateKey
                            );
                          }}
                          className="rounded-full bg-white/10 hover:bg-[#D2FF28] hover:text-black px-2.5 py-1 font-mono-tabular text-[11px] font-bold transition cursor-pointer"
                        >
                          Last 90 Days
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block font-mono-tabular text-[10px] text-white/50 mb-1">
                            From
                          </label>
                          <input
                            type="date"
                            value={draftStart}
                            onChange={(e) => setDraftStart(e.target.value)}
                            className="w-full rounded-lg bg-black/40 border border-white/15 px-2 py-1.5 font-mono-tabular text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="block font-mono-tabular text-[10px] text-white/50 mb-1">
                            To
                          </label>
                          <input
                            type="date"
                            value={draftEnd}
                            onChange={(e) => setDraftEnd(e.target.value)}
                            className="w-full rounded-lg bg-black/40 border border-white/15 px-2 py-1.5 font-mono-tabular text-xs text-white"
                          />
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (draftStart && draftEnd && draftStart <= draftEnd) {
                              onSelectCustomRange({ start: draftStart, end: draftEnd });
                              setRangeOpen(false);
                              setSelectedDay(null);
                              setPage(0);
                            }
                          }}
                          className="flex-1 rounded-full bg-[#D2FF28] text-black font-bold text-xs py-2 cursor-pointer"
                        >
                          Apply Range
                        </button>
                        {customRange && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectCustomRange(null);
                              setRangeOpen(false);
                            }}
                            className="rounded-full bg-white/10 text-white text-xs px-3 py-2 cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Opt-In Keyless Cover Art Toggle */}
            {!summary.isLiveSpotifySnapshot && (
              <button
                type="button"
                onClick={onToggleOptInCovers}
                title="Opt-in: fetches artwork for Top 10 items via iTunes Search and caches in IndexedDB"
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono-tabular text-xs font-bold transition cursor-pointer ${
                  optInCovers
                    ? 'border-[#1ED760]/60 bg-[#1ED760]/15 text-[#1ED760]'
                    : 'border-white/15 bg-white/[0.05] text-white/65 hover:text-white'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{optInCovers ? 'Cover Art: On' : 'Cover Art: Off'}</span>
              </button>
            )}

            {/* Merge / Stitch Another Archive */}
            {onMergeFiles && (
              <>
                <input
                  ref={mergeInputRef}
                  type="file"
                  accept=".zip,.json,.jsonl,.ndjson,.csv,application/zip,application/json,text/csv"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      onMergeFiles(e.target.files);
                      e.target.value = '';
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => mergeInputRef.current?.click()}
                  title="Stitch another archive (Spotify, Apple Music, Last.fm, ListenBrainz, YouTube Music) with automatic deduplication"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/15 px-3 py-1.5 font-mono-tabular text-xs font-bold text-white transition cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5 text-[#D2FF28]" />
                  <span className="hidden md:inline">Merge Archive</span>
                </button>
              </>
            )}

            {/* Launch Story CTA */}
            <button
              type="button"
              onClick={onPlayStory}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D2FF28] hover:bg-[#e1ff66] text-[#0B120C] font-bold text-xs sm:text-sm px-4 py-1.5 transition cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-[#0B120C]" />
              Play Story
            </button>

            {hasSavedVault && (
              <button
                type="button"
                onClick={onWipeVault}
                title="Wipe all locally stored archives and cached artwork"
                className="p-2 rounded-full border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/25 text-rose-300 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-5 sm:px-8 py-6 space-y-6">
        {mergeNotice && (
          <div className="rounded-2xl bg-[#1ED760]/15 border border-[#1ED760]/40 px-4 py-3 font-mono-tabular text-xs font-bold text-[#1ED760]">
            {mergeNotice}
          </div>
        )}

        {/* KPI Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Hours', value: stats.totalHours.toLocaleString('en-US') },
            { label: 'Minutes', value: stats.totalMinutes.toLocaleString('en-US') },
            { label: 'Streams', value: stats.totalPlays.toLocaleString('en-US') },
            { label: 'Artists', value: stats.uniqueArtists.toLocaleString('en-US') },
            { label: 'Tracks', value: stats.uniqueTracks.toLocaleString('en-US') },
            { label: 'Active Days', value: stats.activeDays.toLocaleString('en-US') },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl bg-white/[0.04] ring-1 ring-white/10 px-4 py-3.5"
            >
              <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">
                {kpi.label}
              </div>
              <div className="font-bold text-2xl text-white mt-1 tabular-nums">{kpi.value}</div>
            </div>
          ))}
        </section>

        {/* Explorer Section Switcher with Sliding Spring Pill */}
        <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-white/[0.06] p-1 ring-1 ring-white/10">
          {[
            { id: 'overview' as const, label: 'Overview & Heatmap', icon: Sparkles },
            { id: 'history' as const, label: `Play History (${filteredHistory.length.toLocaleString('en-US')})`, icon: Clock },
            { id: 'discoveries' as const, label: 'First Discoveries', icon: Compass },
            { id: 'blend' as const, label: 'Friend Blend', icon: HeartHandshake },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`relative rounded-xl px-4 py-2 font-mono-tabular text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active ? 'text-[#0B120C]' : 'text-white/65 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="explorerTabPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-[#D2FF28]"
                  />
                )}
                <Icon className="relative z-10 w-3.5 h-3.5" />
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW & HEATMAP */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <ListeningHeatmap
              days={heatmap.days}
              targetYear={heatmap.targetYear}
              selectedDay={selectedDay}
              onSelectDay={(dk) => {
                setSelectedDay(dk);
                setPage(0);
                if (dk) setActiveTab('history');
              }}
            />

            {/* Top Artists & Top Tracks Side-by-Side (Click any artist for Deep-Dive!) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-3xl bg-white/[0.04] ring-1 ring-white/10 p-5">
                <div className="flex items-center justify-between mb-4">
                  <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-[#D2FF28]">
                    TOP ARTISTS · CLICK FOR DEEP-DIVE
                  </span>
                </div>
                <div className="space-y-2">
                  {stats.topArtists.map((a, idx) => (
                    <button
                      key={a.artist}
                      type="button"
                      onClick={() => setSelectedArtist(a.artist)}
                      className="w-full rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] px-3.5 py-2.5 flex items-center gap-3 text-left transition cursor-pointer"
                    >
                      <span className="font-mono-tabular font-bold text-xs text-white/45 w-5 text-center">
                        0{idx + 1}
                      </span>
                      <GenerativeAlbumCover
                        seed={a.artist}
                        imageUrl={stats.coverArtByKey?.[normalizeKey(a.artist)]}
                        size={42}
                        rounded="full"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm text-white truncate">{a.artist}</div>
                        <div className="text-xs text-white/50 truncate">Top: {a.topTrack}</div>
                      </div>
                      <div className="text-right font-mono-tabular shrink-0">
                        <div className="font-bold text-xs text-[#D2FF28]">{a.hours}h</div>
                        <div className="text-[10px] text-white/45">{a.sharePercent}%</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl bg-white/[0.04] ring-1 ring-white/10 p-5">
                <div className="flex items-center justify-between mb-4">
                  <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-[#1ED760]">
                    TOP TRACKS
                  </span>
                </div>
                <div className="space-y-2">
                  {stats.topTracks.map((t, idx) => (
                    <button
                      key={`${t.artist}-${t.track}`}
                      type="button"
                      onClick={() => setSelectedArtist(t.artist)}
                      className="w-full rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] px-3.5 py-2.5 flex items-center gap-3 text-left transition cursor-pointer"
                    >
                      <span className="font-mono-tabular font-bold text-xs text-white/45 w-5 text-center">
                        0{idx + 1}
                      </span>
                      <GenerativeAlbumCover
                        seed={`${t.artist}-${t.track}`}
                        imageUrl={
                          stats.coverArtByKey?.[`${normalizeKey(t.artist)}::${normalizeKey(t.track)}`] ??
                          stats.coverArtByKey?.[normalizeKey(t.artist)]
                        }
                        size={42}
                        rounded="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm text-white truncate">{t.track}</div>
                        <div className="text-xs text-white/50 truncate">{t.artist}</div>
                      </div>
                      <div className="text-right font-mono-tabular shrink-0">
                        <div className="font-bold text-xs text-white">{t.playCount}×</div>
                        <div className="text-[10px] text-white/45">{t.minutes}m</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SEARCHABLE & SORTABLE PLAY HISTORY TABLE */}
        {activeTab === 'history' && (
          <div className="rounded-3xl bg-white/[0.04] ring-1 ring-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Search tracks, artists, or albums…"
                  className="w-full rounded-full bg-black/40 border border-white/15 pl-10 pr-4 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#D2FF28]"
                />
              </div>

              {selectedDay && (
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#D2FF28]/15 border border-[#D2FF28]/40 px-3 py-1.5 font-mono-tabular text-xs font-bold text-[#D2FF28] cursor-pointer"
                >
                  Day: {formatReadableDate(selectedDay)}
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 font-mono-tabular text-[11px] uppercase tracking-wider text-white/45">
                    {[
                      { id: 'date' as const, label: 'Played At' },
                      { id: 'track' as const, label: 'Track' },
                      { id: 'artist' as const, label: 'Artist' },
                      { id: 'duration' as const, label: 'Duration' },
                    ].map((col) => (
                      <th key={col.id} className="py-2.5 pr-4 font-bold">
                        <button
                          type="button"
                          onClick={() => toggleSort(col.id)}
                          className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                        >
                          {col.label}
                          <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {pageRows.map(({ ev, dateKey }, idx) => (
                    <tr key={`${ev.ts}-${idx}`} className="hover:bg-white/[0.04] transition">
                      <td className="py-2.5 pr-4 font-mono-tabular text-xs text-white/55 whitespace-nowrap">
                        {dateKey}{' '}
                        <span className="text-white/35">
                          {new Date(ev.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 font-bold text-white max-w-[260px] truncate">
                        {ev.track}
                      </td>
                      <td className="py-2.5 pr-4 max-w-[200px] truncate">
                        <button
                          type="button"
                          onClick={() => setSelectedArtist(ev.artist)}
                          className="text-white/80 hover:text-[#D2FF28] transition cursor-pointer"
                        >
                          {ev.artist}
                        </button>
                      </td>
                      <td className="py-2.5 font-mono-tabular text-xs text-white/60 whitespace-nowrap">
                        {Math.floor(ev.msPlayed / 60_000)}:
                        {String(Math.floor((ev.msPlayed % 60_000) / 1000)).padStart(2, '0')}
                      </td>
                    </tr>
                  ))}
                  {pageRows.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-white/45 text-sm">
                        No plays match your current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between pt-2 border-t border-white/10 font-mono-tabular text-xs text-white/55">
              <span>
                Page {safePage + 1} of {totalPages} ({filteredHistory.length.toLocaleString('en-US')} rows)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: FIRST DISCOVERIES CHRONOLOGICAL TIMELINE */}
        {activeTab === 'discoveries' && (
          <div className="rounded-3xl bg-white/[0.04] ring-1 ring-white/10 p-5 sm:p-6">
            <div className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-[#D2FF28] mb-1">
              FIRST-DISCOVERY TIMELINE
            </div>
            <p className="text-xs text-white/55 mb-5">
              When your top artists first entered your headphones — click any artist for a deep-dive.
            </p>

            <div className="relative pl-6 border-l border-white/15 space-y-4">
              {discoveries.map((item) => (
                <button
                  key={item.artist}
                  type="button"
                  onClick={() => setSelectedArtist(item.artist)}
                  className="relative w-full text-left rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] p-4 flex flex-wrap items-center justify-between gap-3 transition cursor-pointer"
                >
                  <span className="absolute -left-[29px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#D2FF28] ring-4 ring-[#09090F]" />
                  <div className="flex items-center gap-3.5 min-w-0">
                    <GenerativeAlbumCover
                      seed={item.artist}
                      imageUrl={stats.coverArtByKey?.[normalizeKey(item.artist)]}
                      size={44}
                      rounded="full"
                    />
                    <div className="min-w-0">
                      <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#D2FF28]">
                        {item.formattedDate}
                      </div>
                      <div className="font-bold text-base text-white truncate">{item.artist}</div>
                      <div className="text-xs text-white/55 truncate">
                        Hooked by: <span className="text-white/85">{item.firstTrack}</span>
                      </div>
                    </div>
                  </div>
                  <div className="font-mono-tabular text-xs text-white/70 shrink-0">
                    {item.totalHours}h · {item.playCount} plays
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
        {/* TAB 4: ZERO-SERVER FRIEND BLEND */}
        {activeTab === 'blend' && (
          <BlendPanel
            stats={stats}
            allEvents={summary.events}
            defaultName={summary.spotifySnapshot?.displayName ?? 'You'}
            initialFriendCode={initialFriendBlendCode}
          />
        )}
      </main>

      {/* Artist Deep-Dive Slide-Over */}
      <AnimatePresence>
        {artistDeepDive && (
          <ArtistDeepDive
            data={artistDeepDive}
            coverUrl={stats.coverArtByKey?.[normalizeKey(artistDeepDive.artist)]}
            onClose={() => setSelectedArtist(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
