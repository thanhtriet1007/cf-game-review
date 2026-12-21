import React, { useState } from 'react';
import type { CodeforcesVerdict, JourneyStep } from '@/types/review';
import type { I18nStrings } from '@/core/i18n';
import { MoveBadge } from './MoveBadge';

interface EvalGraphProps {
  journey: JourneyStep[];
  journeySummary?: string;
  strings: I18nStrings;
}

function verdictBadgeStyle(verdict: CodeforcesVerdict): {
  label: string;
  color: string;
  bg: string;
} {
  switch (verdict) {
    case 'OK':
      return { label: 'AC', color: '#96bc4b', bg: 'rgba(150,188,75,0.18)' };
    case 'WRONG_ANSWER':
      return { label: 'WA', color: '#ca3431', bg: 'rgba(202,52,49,0.18)' };
    case 'TIME_LIMIT_EXCEEDED':
      return { label: 'TLE', color: '#f7c631', bg: 'rgba(247,198,49,0.18)' };
    case 'MEMORY_LIMIT_EXCEEDED':
      return { label: 'MLE', color: '#e6912c', bg: 'rgba(230,145,44,0.18)' };
    case 'RUNTIME_ERROR':
      return { label: 'RE', color: '#c084fc', bg: 'rgba(192,132,252,0.18)' };
    case 'COMPILATION_ERROR':
      return { label: 'CE', color: '#9ca3af', bg: 'rgba(156,163,175,0.18)' };
    default:
      return { label: verdict, color: '#b0aba4', bg: 'rgba(176,171,164,0.15)' };
  }
}

export const EvalGraph: React.FC<EvalGraphProps> = ({
  journey,
  journeySummary,
  strings,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(Math.max(0, journey.length - 1));
  const activeStep = journey[selectedIdx] ?? journey[journey.length - 1];

  const width = 640;
  const height = 160;
  const padX = 36;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const midY = padY + innerH / 2;

  const points = journey.map((step, idx) => {
    const x =
      journey.length === 1
        ? width / 2
        : padX + (idx / (journey.length - 1)) * innerW;
    const clampedEval = Math.max(-100, Math.min(100, step.evalScore));
    const y = midY - (clampedEval / 100) * (innerH / 2);
    return { x, y, step, idx };
  });

  const polylinePath = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPath =
    points.length > 1
      ? `M ${points[0].x},${midY} ` +
        points.map((p) => `L ${p.x},${p.y}`).join(' ') +
        ` L ${points[points.length - 1].x},${midY} Z`
      : '';

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-chess-surface border border-chess-border rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-bold text-chess-text">
            {strings.overlay.journeyTitle}
          </h3>
          <span className="text-xs text-chess-muted">
            {journey.length <= 1
              ? strings.overlay.journeySingleShot
              : `${journey.length} key submissions`}
          </span>
        </div>

        {journeySummary && (
          <p className="text-xs text-chess-muted mb-3 leading-relaxed">
            {journeySummary}
          </p>
        )}

        {/* SVG Eval Graph */}
        <div className="w-full overflow-x-auto bg-chess-bg rounded-lg border border-chess-border/70 p-2">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-40 select-none"
          >
            {/* Background zones */}
            <rect
              x={padX}
              y={padY}
              width={innerW}
              height={innerH / 2}
              fill="rgba(150, 188, 75, 0.05)"
            />
            <rect
              x={padX}
              y={midY}
              width={innerW}
              height={innerH / 2}
              fill="rgba(202, 52, 49, 0.05)"
            />

            {/* Zero Eval Line */}
            <line
              x1={padX}
              y1={midY}
              x2={width - padX}
              y2={midY}
              stroke="#5c5750"
              strokeDasharray="4 4"
              strokeWidth="1"
            />

            {/* Labels */}
            <text x="6" y={padY + 6} fill="#96bc4b" fontSize="10" fontWeight="700">
              +AC
            </text>
            <text x="8" y={midY + 4} fill="#8c867e" fontSize="9">
              0
            </text>
            <text x="6" y={height - padY} fill="#ca3431" fontSize="10" fontWeight="700">
              -WA
            </text>

            {/* Area fill */}
            {areaPath && (
              <path d={areaPath} fill="rgba(129, 182, 76, 0.14)" />
            )}

            {/* Connecting line */}
            {points.length > 1 && (
              <polyline
                fill="none"
                stroke="#d6d3cd"
                strokeWidth="2.5"
                strokeLinejoin="round"
                points={polylinePath}
              />
            )}

            {/* Clickable Nodes */}
            {points.map(({ x, y, step, idx }) => {
              const vStyle = verdictBadgeStyle(step.verdict);
              const isSelected = idx === selectedIdx;
              return (
                <g
                  key={step.submissionId}
                  onClick={() => setSelectedIdx(idx)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <circle
                      cx={x}
                      cy={y}
                      r={12}
                      fill="none"
                      stroke={vStyle.color}
                      strokeWidth="2"
                      opacity="0.7"
                    />
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={isSelected ? 7 : 5.5}
                    fill={vStyle.color}
                    stroke="#262421"
                    strokeWidth="2"
                  />
                  <text
                    x={x}
                    y={height - 4}
                    textAnchor="middle"
                    fill={isSelected ? '#f1f0ee' : '#9c968e'}
                    fontSize="10"
                    fontWeight={isSelected ? '700' : '500'}
                  >
                    #{step.attemptNumber} ({vStyle.label})
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Attempt selector pills */}
        <div className="flex flex-wrap gap-2 mt-3">
          {journey.map((step, idx) => {
            const vStyle = verdictBadgeStyle(step.verdict);
            const active = idx === selectedIdx;
            return (
              <button
                key={step.submissionId}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                  active
                    ? 'bg-chess-elevated border-chess-accent text-chess-text'
                    : 'bg-chess-bg border-chess-border text-chess-muted hover:text-chess-text'
                }`}
              >
                <span className="font-bold">
                  {strings.overlay.attemptLabel} #{step.attemptNumber}
                </span>
                <span
                  className="px-1.5 py-0.5 rounded font-bold text-[10px]"
                  style={{ color: vStyle.color, backgroundColor: vStyle.bg }}
                >
                  {vStyle.label}
                  {step.verdict !== 'OK' && step.passedTestCount > 0
                    ? ` #${step.passedTestCount + 1}`
                    : ''}
                </span>
                <span className="text-[11px] opacity-75">
                  {step.timeConsumedMillis}ms
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Attempt Details & Diff */}
      {activeStep && (
        <div className="bg-chess-surface border border-chess-border rounded-xl p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-bold text-chess-text">
                {strings.overlay.attemptLabel} #{activeStep.attemptNumber} — #
                {activeStep.submissionId}
              </span>
              {activeStep.classification && (
                <MoveBadge
                  classification={activeStep.classification}
                  strings={strings}
                  size="xs"
                />
              )}
            </div>
            <span className="text-xs text-chess-muted">
              {activeStep.timeConsumedMillis}ms ·{' '}
              {(activeStep.memoryConsumedBytes / (1024 * 1024)).toFixed(1)}MB ·
              Eval {activeStep.evalScore >= 0 ? '+' : ''}
              {activeStep.evalScore}
            </span>
          </div>

          {activeStep.coachNote && (
            <div className="bg-chess-bg border-l-4 border-chess-accent rounded-r-lg px-3.5 py-2.5 text-xs text-chess-text leading-relaxed">
              <span className="font-bold text-chess-accent mr-1.5">
                {strings.overlay.coachTitle}:
              </span>
              {activeStep.coachNote}
            </div>
          )}

          <div>
            <div className="text-xs font-semibold text-chess-muted mb-1.5">
              {strings.overlay.diffTitle}
            </div>
            {activeStep.diffFromPrevious ? (
              <pre className="cfgr-scroll max-h-64 overflow-auto bg-chess-bg border border-chess-border rounded-lg p-3 text-[11px] font-mono leading-5">
                {activeStep.diffFromPrevious.split('\n').map((line, i) => {
                  let cls = 'text-chess-muted';
                  if (line.startsWith('+') && !line.startsWith('+++')) {
                    cls = 'text-[#96bc4b] bg-[#96bc4b]/10 block';
                  } else if (line.startsWith('-') && !line.startsWith('---')) {
                    cls = 'text-[#ff7769] bg-[#ca3431]/15 block';
                  } else if (line.startsWith('@@')) {
                    cls = 'text-[#5c8bb0] font-semibold block';
                  }
                  return (
                    <span key={i} className={cls}>
                      {line}
                      {'\n'}
                    </span>
                  );
                })}
              </pre>
            ) : (
              <div className="text-xs text-chess-muted italic bg-chess-bg rounded-lg px-3 py-2 border border-chess-border/60">
                {strings.overlay.noDiffAvailable}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
