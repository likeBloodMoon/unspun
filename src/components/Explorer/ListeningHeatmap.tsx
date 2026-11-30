import { useMemo, useState } from 'react';
import type { HeatmapDay } from '../../engine/explorer';

interface ListeningHeatmapProps {
  days: Map<string, HeatmapDay>;
  targetYear: number;
  selectedDay: string | null;
  onSelectDay: (dateKey: string | null) => void;
}

const LEVEL_COLORS = [
  'bg-white/[0.06]',
  'bg-[#3b5212]',
  'bg-[#6c9c16]',
  'bg-[#a2d91f]',
  'bg-[#D2FF28]',
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function ListeningHeatmap({
  days,
  targetYear,
  selectedDay,
  onSelectDay,
}: ListeningHeatmapProps) {
  const [hovered, setHovered] = useState<HeatmapDay | null>(null);

  const { weeks, monthLabels } = useMemo(() => {
    const start = new Date(Date.UTC(targetYear, 0, 1));
    const end = new Date(Date.UTC(targetYear, 11, 31));
    const startOffset = start.getUTCDay(); // 0 = Sun

    const grid: (string | null)[][] = [];
    let currentWeek: (string | null)[] = new Array(startOffset).fill(null);
    const labels: { weekIndex: number; label: string }[] = [];
    let lastMonth = -1;

    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const m = d.getUTCMonth();
      const day = d.getUTCDate();
      const key = `${targetYear}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

      if (m !== lastMonth) {
        labels.push({ weekIndex: grid.length, label: MONTHS[m] });
        lastMonth = m;
      }

      currentWeek.push(key);
      if (currentWeek.length === 7) {
        grid.push(currentWeek);
        currentWeek = [];
      }
    }
    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) currentWeek.push(null);
      grid.push(currentWeek);
    }

    return { weeks: grid, monthLabels: labels };
  }, [targetYear]);

  return (
    <div className="rounded-3xl bg-white/[0.04] ring-1 ring-white/10 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <div className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-[#D2FF28]">
            DAILY LISTENING HEATMAP · {targetYear}
          </div>
          <p className="text-xs text-white/55 mt-0.5">
            {hovered ? (
              <span className="text-white">
                <strong>{hovered.formattedDate}</strong> — {hovered.hours}h ({hovered.playCount}{' '}
                plays) · Top: <strong className="text-[#D2FF28]">{hovered.topArtist}</strong>
              </span>
            ) : selectedDay ? (
              <span className="text-white">
                Filtering Play History to <strong>{selectedDay}</strong>{' '}
                <button
                  type="button"
                  onClick={() => onSelectDay(null)}
                  className="ml-2 underline text-[#D2FF28] cursor-pointer"
                >
                  Clear filter
                </button>
              </span>
            ) : (
              'Hover any square for daily stats · Click a day to filter Play History'
            )}
          </p>
        </div>

        {/* Intensity Legend */}
        <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] text-white/50">
          <span>Less</span>
          {LEVEL_COLORS.map((cls, idx) => (
            <span key={idx} className={`w-3 h-3 rounded-[3px] ${cls}`} />
          ))}
          <span>More</span>
        </div>
      </div>

      {/* Scrollable Heatmap Grid */}
      <div className="overflow-x-auto pb-2">
        <div className="inline-block min-w-full">
          {/* Month axis */}
          <div className="relative h-4 mb-1.5 font-mono-tabular text-[10px] text-white/45">
            {monthLabels.map((ml) => (
              <span
                key={`${ml.label}-${ml.weekIndex}`}
                style={{ left: `${ml.weekIndex * 15}px` }}
                className="absolute top-0"
              >
                {ml.label}
              </span>
            ))}
          </div>

          {/* 53-week x 7-day cells */}
          <div className="flex gap-[3px]">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-[3px]">
                {week.map((dateKey, dIdx) => {
                  if (!dateKey) {
                    return <div key={dIdx} className="w-3 h-3" />;
                  }
                  const info = days.get(dateKey);
                  const level = info?.level ?? 0;
                  const isSelected = selectedDay === dateKey;

                  return (
                    <button
                      key={dateKey}
                      type="button"
                      onMouseEnter={() =>
                        setHovered(
                          info ?? {
                            dateKey,
                            formattedDate: dateKey,
                            totalMinutes: 0,
                            hours: 0,
                            playCount: 0,
                            topArtist: 'No plays',
                            level: 0,
                          }
                        )
                      }
                      onMouseLeave={() => setHovered(null)}
                      onClick={() => onSelectDay(isSelected ? null : dateKey)}
                      aria-label={`${dateKey}: ${info?.playCount ?? 0} plays`}
                      className={`w-3 h-3 rounded-[3px] transition-transform hover:scale-125 cursor-pointer ${
                        LEVEL_COLORS[level]
                      } ${isSelected ? 'ring-2 ring-white scale-125' : ''}`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
