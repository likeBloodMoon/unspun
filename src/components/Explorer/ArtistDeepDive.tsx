import { motion } from 'motion/react';
import { Calendar, Flame, Music2, X } from 'lucide-react';
import type { ArtistDeepDiveData } from '../../engine/explorer';
import { GenerativeAlbumCover } from '../StoryPlayer/GraphicMotifs';
import { EDITORIAL_EASE } from '../StoryPlayer/MotionPrimitives';

interface ArtistDeepDiveProps {
  data: ArtistDeepDiveData;
  coverUrl?: string;
  onClose: () => void;
}

export function ArtistDeepDive({ data, coverUrl, onClose }: ArtistDeepDiveProps) {
  const maxMonthMin = Math.max(...data.monthlyMinutes.map((m) => m.minutes), 1);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.aside
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ duration: 0.34, ease: EDITORIAL_EASE }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-[#0E0E15] border-l border-white/12 text-white overflow-y-auto p-6 space-y-6 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <GenerativeAlbumCover
              seed={data.artist}
              imageUrl={coverUrl}
              size={72}
              rounded="xl"
              className="shadow-lg ring-1 ring-white/15"
            />
            <div className="min-w-0">
              <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.2em] text-[#D2FF28]">
                ARTIST DEEP-DIVE
              </div>
              <h2 className="font-bold tracking-[-0.03em] text-2xl sm:text-3xl leading-tight truncate mt-0.5">
                {data.artist}
              </h2>
              <div className="font-mono-tabular text-xs text-white/60 mt-1">
                {data.totalHours} hrs · {data.playCount.toLocaleString('en-US')} plays · {data.sharePercent}% share
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close artist deep-dive"
            className="p-2 rounded-full bg-white/8 hover:bg-white/15 text-white transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* First Discovery + Streak Highlights */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/[0.05] ring-1 ring-white/10 p-4">
            <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em] text-[#D2FF28]">
              <Calendar className="w-3.5 h-3.5" />
              First Discovered
            </div>
            <div className="font-bold text-base mt-1.5">{data.firstHeardDate}</div>
            <div className="text-xs text-white/55 truncate mt-0.5" title={data.firstTrack}>
              First track: {data.firstTrack}
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.05] ring-1 ring-white/10 p-4">
            <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF6B4A]">
              <Flame className="w-3.5 h-3.5" />
              Longest Streak
            </div>
            <div className="font-bold text-2xl mt-1 leading-none">
              {data.longestStreakDays} <span className="text-sm font-normal text-white/60">days</span>
            </div>
            <div className="text-xs text-white/55 mt-1">{data.totalMinutes.toLocaleString('en-US')} min total</div>
          </div>
        </div>

        {/* Monthly Listening Sparkline */}
        {data.monthlyMinutes.length > 0 && (
          <div className="rounded-2xl bg-white/[0.04] ring-1 ring-white/10 p-4">
            <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.18em] text-white/55 mb-3">
              MONTHLY ROTATION (MINUTES)
            </div>
            <div className="flex items-end gap-1.5 h-24">
              {data.monthlyMinutes.map((m) => {
                const hPct = Math.max(12, Math.round((m.minutes / maxMonthMin) * 100));
                return (
                  <div key={m.month} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <div
                      title={`${m.month}: ${m.minutes} min`}
                      style={{ height: `${hPct}%` }}
                      className="w-full rounded-t-md bg-gradient-to-t from-[#6D28D9] to-[#D2FF28] min-h-[6px]"
                    />
                    <span className="font-mono-tabular text-[9px] text-white/45">
                      {m.month.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Artist's Top 10 Tracks */}
        <div>
          <div className="flex items-center gap-2 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-white/60 mb-3">
            <Music2 className="w-3.5 h-3.5 text-[#D2FF28]" />
            Top Tracks by {data.artist}
          </div>
          <div className="space-y-1.5">
            {data.topTracks.map((t, idx) => (
              <div
                key={t.track}
                className="rounded-xl bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-tabular text-xs font-bold text-white/40 w-5 text-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-white truncate">{t.track}</div>
                    {t.album && <div className="text-[11px] text-white/45 truncate">{t.album}</div>}
                  </div>
                </div>
                <div className="shrink-0 text-right font-mono-tabular">
                  <div className="font-bold text-xs text-[#D2FF28]">{t.plays}×</div>
                  <div className="text-[10px] text-white/45">{t.minutes}m</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </motion.aside>
    </div>
  );
}
