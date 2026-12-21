import React from 'react';
import type { PerformanceEstimate } from '@/types/review';
import type { I18nStrings } from '@/core/i18n';

interface AccuracyGaugeProps {
  accuracy: number;
  performance: PerformanceEstimate;
  strings: I18nStrings;
}

function getAccuracyStrokeColor(acc: number): string {
  if (acc >= 92) return '#1baca6';
  if (acc >= 80) return '#96bc4b';
  if (acc >= 65) return '#f7c631';
  if (acc >= 50) return '#e6912c';
  return '#ca3431';
}

export const AccuracyGauge: React.FC<AccuracyGaugeProps> = ({
  accuracy,
  performance,
  strings,
}) => {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, accuracy));
  const offset = circumference - (clamped / 100) * circumference;
  const stroke = getAccuracyStrokeColor(clamped);

  return (
    <div className="flex items-center gap-4">
      {/* Circular Accuracy Ring */}
      <div className="flex items-center gap-2.5 bg-chess-bg/80 border border-chess-border rounded-xl px-3 py-1.5">
        <div className="relative w-14 h-14 flex items-center justify-center">
          <svg className="w-14 h-14 -rotate-90" viewBox="0 0 64 64">
            <circle
              cx="32"
              cy="32"
              r={radius}
              stroke="#47433e"
              strokeWidth="5"
              fill="none"
            />
            <circle
              cx="32"
              cy="32"
              r={radius}
              stroke={stroke}
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
            />
          </svg>
          <span className="absolute text-xs font-extrabold text-chess-text">
            {accuracy.toFixed(1)}%
          </span>
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] uppercase tracking-wider text-chess-muted font-semibold">
            {strings.overlay.accuracy}
          </span>
          <span className="text-sm font-bold" style={{ color: stroke }}>
            {accuracy >= 92
              ? 'Masterclass'
              : accuracy >= 82
                ? 'Sharp AC'
                : accuracy >= 68
                  ? 'Solid AC'
                  : 'Scrappy AC'}
          </span>
        </div>
      </div>

      {/* Estimated Performance Rating */}
      <div className="flex flex-col bg-chess-bg/80 border border-chess-border rounded-xl px-3.5 py-2">
        <span className="text-[10px] uppercase tracking-wider text-chess-muted font-semibold">
          {strings.overlay.estimatedRating}
        </span>
        <div className="flex items-baseline gap-2">
          <span
            className="text-xl font-black tracking-tight"
            style={{ color: performance.rankColor }}
          >
            {performance.rating}
          </span>
          <span
            className="text-xs font-semibold"
            style={{ color: performance.rankColor }}
          >
            {performance.rankTitle}
          </span>
        </div>
      </div>
    </div>
  );
};
