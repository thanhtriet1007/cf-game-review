import React from 'react';
import { Lock, Play, RefreshCw, Settings, AlertTriangle } from 'lucide-react';
import type {
  FairPlayVerdict,
  GameReviewResult,
  ReviewProgressEvent,
} from '@/types/review';
import type { I18nStrings } from '@/core/i18n';

interface TriggerBarProps {
  fairPlay: FairPlayVerdict;
  cachedReview: GameReviewResult | null;
  progress: ReviewProgressEvent | null;
  errorMessage: string | null;
  strings: I18nStrings;
  onStartReview: (forceRefresh: boolean) => void;
  onOpenOverlay: () => void;
  onOpenSettings: () => void;
}

export const TriggerBar: React.FC<TriggerBarProps> = ({
  fairPlay,
  cachedReview,
  progress,
  errorMessage,
  strings,
  onStartReview,
  onOpenOverlay,
  onOpenSettings,
}) => {
  // Strictly silent on non-AC submissions or not logged in (zero distractions / zero hints)
  if (
    !fairPlay.allowed &&
    fairPlay.reasonCode !== 'ACTIVE_CONTEST' &&
    fairPlay.reasonCode !== 'PRETESTS_ONLY'
  ) {
    return null;
  }

  // Respectful lock indicator only during active contest / pretests passed
  if (!fairPlay.allowed) {
    const lockText =
      fairPlay.reasonCode === 'ACTIVE_CONTEST'
        ? strings.fairPlay.lockedActiveContest
        : strings.fairPlay.lockedPretestsOnly;

    return (
      <div className="my-2.5 px-3.5 py-2 rounded-xl bg-chess-surface border border-chess-border text-chess-muted text-xs flex items-center justify-between gap-2 shadow-sm">
        <span className="flex items-center gap-2 font-medium">
          <Lock className="w-3.5 h-3.5 text-chess-inaccuracy shrink-0" />
          {lockText}
        </span>
        <span className="text-[10px] uppercase tracking-wider font-bold text-chess-muted/80">
          {strings.fairPlay.zeroHintsBadge}
        </span>
      </div>
    );
  }

  const isRunning =
    progress !== null &&
    progress.stage !== 'idle' &&
    progress.stage !== 'done' &&
    progress.stage !== 'error';

  return (
    <div className="my-3 rounded-xl bg-chess-surface border border-chess-border shadow-md overflow-hidden">
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-chess-accent/20 border border-chess-accent/40 flex items-center justify-center text-lg">
            ♟️
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-chess-text">
                {strings.appName}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-chess-bg border border-chess-border text-chess-muted">
                {strings.fairPlay.zeroHintsBadge}
              </span>
            </div>
            <span className="text-xs text-chess-muted">
              {cachedReview
                ? `${strings.overlay.accuracy}: ${cachedReview.accuracy.toFixed(1)}% · ${cachedReview.performance.rating} (${cachedReview.performance.rankTitle}) · ${cachedReview.modelUsed}`
                : strings.tagline}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {cachedReview && !isRunning ? (
            <>
              <button
                type="button"
                onClick={onOpenOverlay}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-chess-accent hover:brightness-110 text-white text-xs font-extrabold shadow transition cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {strings.trigger.openCachedLabel} ({cachedReview.accuracy.toFixed(0)}%)
              </button>
              <button
                type="button"
                onClick={() => onStartReview(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-chess-bg border border-chess-border hover:bg-chess-elevated text-chess-text text-xs font-semibold transition cursor-pointer"
                title={strings.trigger.reReviewLabel}
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={isRunning}
              onClick={() => onStartReview(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-chess-accent hover:brightness-110 disabled:opacity-60 text-white text-xs font-extrabold shadow transition cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {isRunning
                ? strings.trigger.analyzingLabel
                : strings.trigger.buttonLabel}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            className="p-2 rounded-lg bg-chess-bg border border-chess-border hover:bg-chess-elevated text-chess-muted hover:text-chess-text transition cursor-pointer"
            title={strings.overlay.openSettings}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Progress Bar ("Local Stockfish Thinking...") */}
      {isRunning && progress && (
        <div className="px-4 pb-3 pt-1 bg-chess-bg/60 border-t border-chess-border/70">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-chess-brilliant font-semibold">
              {progress.detail || strings.stages[progress.stage]}
            </span>
            <span className="font-mono text-chess-muted">{progress.progress}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-chess-elevated overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-chess-accent to-chess-brilliant transition-all duration-300"
              style={{ width: `${Math.max(6, progress.progress)}%` }}
            />
          </div>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && !isRunning && (
        <div className="px-4 py-2.5 bg-chess-blunder/15 border-t border-chess-blunder/40 flex items-center justify-between gap-3 text-xs text-[#ffb4b2]">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-chess-blunder" />
            <span>{errorMessage}</span>
          </span>
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-2.5 py-1 rounded bg-chess-bg border border-chess-border text-chess-text font-semibold hover:bg-chess-elevated shrink-0 cursor-pointer"
          >
            {strings.overlay.openSettings}
          </button>
        </div>
      )}
    </div>
  );
};
