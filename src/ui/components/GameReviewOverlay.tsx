import React, { useEffect, useState } from 'react';
import {
  X,
  RefreshCw,
  Copy,
  Check,
  ShieldAlert,
  ShieldCheck,
  Settings,
  Brain,
  Globe,
} from 'lucide-react';
import {
  MOVE_CLASSIFICATIONS,
  MOVE_META,
  type GameReviewResult,
} from '@/types/review';
import type { Locale } from '@/types/settings';
import { getStrings } from '@/core/i18n';
import { exportReviewToMarkdown } from '@/core/export/markdown';
import { AccuracyGauge } from './AccuracyGauge';
import { MoveBadge } from './MoveBadge';
import { CodeReplayPane } from './CodeReplayPane';
import { EvalGraph } from './EvalGraph';

interface GameReviewOverlayProps {
  review: GameReviewResult;
  locale: Locale;
  onChangeLocale: (next: Locale) => void;
  onClose: () => void;
  onReAnalyze: () => void;
  onOpenSettings: () => void;
}

type OverlayTab = 'replay' | 'journey' | 'summary';

export const GameReviewOverlay: React.FC<GameReviewOverlayProps> = ({
  review,
  locale,
  onChangeLocale,
  onClose,
  onReAnalyze,
  onOpenSettings,
}) => {
  const strings = getStrings(locale);
  const [tab, setTab] = useState<OverlayTab>('replay');
  const [copied, setCopied] = useState(false);
  const [showThinking, setShowThinking] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleCopyMarkdown = async () => {
    const md = exportReviewToMarkdown(review);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2147483640] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[1280px] max-h-[92vh] bg-chess-bg text-chess-text border border-chess-border rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* TOP HEADER */}
        <div className="bg-chess-surface border-b border-chess-border px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-lg">♟️</span>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-chess-text truncate">
                {review.problem.contestId}
                {review.problem.index}. {review.problem.name}
              </h2>
              {review.problem.rating && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-chess-bg border border-chess-border text-chess-muted">
                  *{review.problem.rating}
                </span>
              )}
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-chess-bg text-chess-muted">
                {review.modelUsed}
              </span>
            </div>
            <p className="text-xs text-chess-muted truncate">
              {review.headline}
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <AccuracyGauge
              accuracy={review.accuracy}
              performance={review.performance}
              strings={strings}
            />

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeLocale(locale === 'vi' ? 'en' : 'vi')}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-chess-bg border border-chess-border text-xs font-bold text-chess-text hover:bg-chess-elevated transition"
                title="Toggle VI / EN"
              >
                <Globe className="w-3.5 h-3.5" />
                {locale.toUpperCase()}
              </button>

              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-chess-bg border border-chess-border text-xs font-semibold text-chess-text hover:bg-chess-elevated transition"
                title={strings.overlay.exportMarkdown}
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-chess-best" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">
                  {copied
                    ? strings.overlay.copiedMarkdown
                    : strings.overlay.exportMarkdown}
                </span>
              </button>

              <button
                type="button"
                onClick={onReAnalyze}
                className="p-2 rounded-lg bg-chess-bg border border-chess-border text-chess-muted hover:text-chess-text hover:bg-chess-elevated transition"
                title={strings.overlay.reAnalyze}
              >
                <RefreshCw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="p-2 rounded-lg bg-chess-bg border border-chess-border text-chess-muted hover:text-chess-text hover:bg-chess-elevated transition"
                title={strings.overlay.openSettings}
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg bg-chess-bg border border-chess-border text-chess-muted hover:text-white hover:bg-chess-blunder/80 transition"
                title={strings.overlay.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* MOVE COUNTS STRIP + TABS */}
        <div className="bg-chess-bg border-b border-chess-border px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Tabs */}
          <div className="flex items-center gap-1.5 bg-chess-surface p-1 rounded-xl border border-chess-border">
            {(
              [
                ['replay', strings.overlay.replayTab],
                ['journey', `${strings.overlay.journeyTab} (${review.journey.length})`],
                ['summary', strings.overlay.summaryTab],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  tab === id
                    ? 'bg-chess-accent text-white shadow'
                    : 'text-chess-muted hover:text-chess-text'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Move Breakdown Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {MOVE_CLASSIFICATIONS.filter((k) => (review.moveCounts[k] ?? 0) > 0).map(
              (k) => (
                <div
                  key={k}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-chess-surface border border-chess-border text-xs font-bold"
                >
                  <MoveBadge classification={k} size="xs" showLabel={false} />
                  <span style={{ color: MOVE_META[k].color }}>
                    {review.moveCounts[k]}
                  </span>
                </div>
              ),
            )}
          </div>
        </div>

        {/* MAIN BODY */}
        <div className="cfgr-scroll flex-1 overflow-y-auto p-5">
          {tab === 'replay' && (
            <CodeReplayPane
              sourceCode={review.submission.sourceCode ?? ''}
              moves={review.moves}
              strings={strings}
            />
          )}

          {tab === 'journey' && (
            <EvalGraph
              journey={review.journey}
              journeySummary={review.journeySummary}
              strings={strings}
            />
          )}

          {tab === 'summary' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Summary + Complexity */}
              <div className="lg:col-span-7 flex flex-col gap-4">
                <div className="bg-chess-surface border border-chess-border rounded-xl p-4">
                  <h3 className="text-base font-extrabold text-chess-text mb-2">
                    {review.headline}
                  </h3>
                  <p className="text-sm text-chess-muted leading-relaxed whitespace-pre-line">
                    {review.overallSummary}
                  </p>
                </div>

                {/* Complexity Comparison */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-chess-surface border border-chess-border rounded-xl p-4">
                    <div className="text-[11px] uppercase tracking-wider font-bold text-chess-muted mb-1">
                      {strings.overlay.yourComplexity}
                    </div>
                    <div className="text-base font-mono font-bold text-chess-text">
                      Time: {review.yourTimeComplexity}
                    </div>
                    <div className="text-xs font-mono text-chess-muted mt-0.5">
                      Space: {review.yourSpaceComplexity}
                    </div>
                    <div className="text-[11px] text-chess-muted mt-2">
                      {review.submission.timeConsumedMillis}ms ·{' '}
                      {(
                        review.submission.memoryConsumedBytes /
                        (1024 * 1024)
                      ).toFixed(2)}
                      MB
                    </div>
                  </div>

                  <div className="bg-chess-surface border border-chess-brilliant/40 rounded-xl p-4">
                    <div className="text-[11px] uppercase tracking-wider font-bold text-chess-brilliant mb-1">
                      {strings.overlay.optimalComplexity}
                    </div>
                    <div className="text-base font-mono font-bold text-chess-text">
                      Time: {review.optimalTimeComplexity}
                    </div>
                    <div className="text-xs font-mono text-chess-muted mt-0.5">
                      Space: {review.optimalSpaceComplexity}
                    </div>
                    <div className="text-[11px] text-chess-muted mt-2">
                      {review.problem.tags.join(' · ') || 'Codeforces'}
                    </div>
                  </div>
                </div>

                {/* Habits */}
                {review.habitsDetected.length > 0 && (
                  <div className="bg-chess-surface border border-chess-border rounded-xl p-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-chess-muted mb-2.5">
                      {strings.overlay.habitsTitle}
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {review.habitsDetected.map((h, i) => (
                        <span
                          key={i}
                          className="text-xs px-3 py-1 rounded-full bg-chess-bg border border-chess-border text-chess-text"
                        >
                          {h}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Optional <think> reasoning block */}
                {review.rawThinking && (
                  <div className="bg-chess-surface border border-chess-border rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowThinking((v) => !v)}
                      className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-bold text-chess-muted hover:text-chess-text"
                    >
                      <span className="flex items-center gap-1.5">
                        <Brain className="w-4 h-4" />
                        {strings.overlay.thinkingTrace}
                      </span>
                      <span>{showThinking ? '▾' : '▸'}</span>
                    </button>
                    {showThinking && (
                      <pre className="cfgr-scroll max-h-60 overflow-auto bg-chess-bg p-3.5 text-[11px] font-mono text-chess-muted whitespace-pre-wrap border-t border-chess-border">
                        {review.rawThinking}
                      </pre>
                    )}
                  </div>
                )}
              </div>

              {/* Anti-Hack Radar */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                <div className="bg-chess-surface border border-chess-border rounded-xl p-4 flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    {review.antiHackFindings.length > 0 ? (
                      <ShieldAlert className="w-4 h-4 text-chess-blunder" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-chess-best" />
                    )}
                    <h3 className="text-sm font-bold text-chess-text">
                      {strings.overlay.antiHackTitle}
                    </h3>
                  </div>

                  {review.antiHackFindings.length === 0 ? (
                    <div className="text-xs text-chess-best bg-chess-best/10 border border-chess-best/30 rounded-lg p-3">
                      ✓ {strings.overlay.antiHackClean}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {review.antiHackFindings.map((item, idx) => {
                        const riskColor =
                          item.riskLevel === 'high'
                            ? '#ca3431'
                            : item.riskLevel === 'medium'
                              ? '#e6912c'
                              : '#f7c631';
                        return (
                          <div
                            key={`${item.ruleId}-${idx}`}
                            className="bg-chess-bg rounded-lg p-3 border-l-4 flex flex-col gap-1.5"
                            style={{ borderLeftColor: riskColor }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-chess-text">
                                {item.title}
                              </span>
                              <span
                                className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded"
                                style={{
                                  color: riskColor,
                                  backgroundColor: `${riskColor}22`,
                                }}
                              >
                                {item.riskLevel} · L{item.startLine}
                              </span>
                            </div>
                            <p className="text-xs text-chess-muted leading-relaxed">
                              {item.explanation}
                            </p>
                            <p className="text-xs text-chess-brilliant leading-relaxed">
                              → {item.fixSuggestion}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
