import type { DailyBucket } from '../../services/analytics';
import { formatCompactRupiah, formatRupiah } from '../../utils/format';
import { m } from 'motion/react';
import { useState } from 'react';

interface DailySpendChartProps {
  title: string;
  buckets: DailyBucket[];
}

export function DailySpendChart({ title, buckets }: DailySpendChartProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const maxVal = Math.max(0, ...buckets.map((b) => b.total));
  const hasData = buckets.some((b) => b.total > 0);

  if (!hasData) {
    return (
      <div className="brutal-card p-4 bg-surface">
        <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">{title}</p>
        <p className="mt-2 text-sm text-ink-muted">
          Belum cukup data pengeluaran untuk membentuk grafik di periode ini.
        </p>
      </div>
    );
  }

  const chartHeight = 148;
  const chartWidth = Math.max(280, buckets.length * 16);
  const slot = chartWidth / buckets.length;
  const barW = Math.max(6, Math.min(26, slot * 0.66));
  const selected = selectedIdx !== null ? buckets[selectedIdx] : null;

  return (
    <div className="brutal-card p-4 bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">{title}</h3>
        <span className="text-xs font-bold text-ink tabular-nums">
          {selected
            ? `${selected.label}: ${formatRupiah(selected.total)}`
            : `Puncak: ${formatCompactRupiah(maxVal)}`}
        </span>
      </div>

      <div className="w-full overflow-x-auto pb-1">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight + 24}`}
          className="w-full h-44 min-w-[260px]"
          role="img"
          aria-label={title}
        >
          <line
            x1={0}
            y1={chartHeight}
            x2={chartWidth}
            y2={chartHeight}
            stroke="#121013"
            strokeWidth={2.5}
          />
          {buckets.map((b, idx) => {
            const ratio = maxVal > 0 ? b.total / maxVal : 0;
            const barH = b.total > 0 ? Math.max(8, Math.round(ratio * (chartHeight - 14))) : 0;
            const x = idx * slot + (slot - barW) / 2;
            const y = chartHeight - barH;
            const isPeak = b.total > 0 && b.total === maxVal;
            const isSelected = selectedIdx === idx;
            const showLabel =
              buckets.length <= 10 ||
              idx === 0 ||
              idx === buckets.length - 1 ||
              idx % 5 === 0;

            return (
              <g
                key={b.dayKey}
                onClick={() => setSelectedIdx(isSelected ? null : idx)}
                className="cursor-pointer"
              >
                <rect
                  x={idx * slot}
                  y={0}
                  width={slot}
                  height={chartHeight}
                  fill="transparent"
                />
                {barH > 0 && (
                  <m.rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={3}
                    fill={isSelected || isPeak ? '#FC5501' : '#121013'}
                    stroke="#121013"
                    strokeWidth={1.5}
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{
                      duration: 0.35,
                      delay: Math.min(idx * 0.015, 0.25),
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{ transformOrigin: `${x + barW / 2}px ${chartHeight}px` }}
                  />
                )}
                {showLabel && (
                  <text
                    x={x + barW / 2}
                    y={chartHeight + 17}
                    textAnchor="middle"
                    fill="#524C48"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="Space Grotesk, sans-serif"
                  >
                    {b.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
