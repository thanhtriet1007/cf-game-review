import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Sparkles,
  Filter,
} from 'lucide-react';
import { MOVE_META, type CodeMoveReview } from '@/types/review';
import type { I18nStrings } from '@/core/i18n';
import { MoveBadge } from './MoveBadge';

interface CodeReplayPaneProps {
  sourceCode: string;
  moves: CodeMoveReview[];
  strings: I18nStrings;
}

export const CodeReplayPane: React.FC<CodeReplayPaneProps> = ({
  sourceCode,
  moves,
  strings,
}) => {
  const [keyMomentsOnly, setKeyMomentsOnly] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showBestLine, setShowBestLine] = useState(true);
  const lineRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const visibleMoves = useMemo(() => {
    if (!keyMomentsOnly) return moves;
    const filtered = moves.filter((m) => MOVE_META[m.classification].isKeyMoment);
    return filtered.length > 0 ? filtered : moves;
  }, [moves, keyMomentsOnly]);

  const safeIdx = Math.min(activeIndex, Math.max(0, visibleMoves.length - 1));
  const activeMove = visibleMoves[safeIdx];

  const lines = useMemo(
    () => sourceCode.replace(/\r\n/g, '\n').split('\n'),
    [sourceCode],
  );

  // Map startLine -> moves starting on that line for inline gutter badges
  const movesByStartLine = useMemo(() => {
    const map = new Map<number, CodeMoveReview[]>();
    for (const m of visibleMoves) {
      const list = map.get(m.startLine) ?? [];
      list.push(m);
      map.set(m.startLine, list);
    }
    return map;
  }, [visibleMoves]);

  // Smooth scroll code pane to active move
  useEffect(() => {
    if (!activeMove) return;
    const el = lineRefs.current[activeMove.startLine];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeMove]);

  // Keyboard arrow stepping (← / →)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setActiveIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setActiveIndex((prev) =>
          Math.min(Math.max(0, visibleMoves.length - 1), prev + 1),
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visibleMoves.length]);

  const activeMeta = activeMove ? MOVE_META[activeMove.classification] : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full min-h-[460px]">
      {/* LEFT PANE: Annotated AC Source Code */}
      <div className="lg:col-span-7 flex flex-col bg-chess-bg border border-chess-border rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-3.5 py-2 bg-chess-surface border-b border-chess-border text-xs">
          <span className="font-semibold text-chess-text">
            AC Source Code ({lines.length} lines)
          </span>
          {activeMove && (
            <span className="text-chess-muted font-mono">
              {strings.overlay.linesLabel} {activeMove.startLine}–
              {activeMove.endLine}
            </span>
          )}
        </div>

        <div className="cfgr-scroll flex-1 max-h-[540px] overflow-auto py-2 font-mono text-xs leading-5">
          {lines.map((lineText, idx) => {
            const lineNum = idx + 1;
            const inActiveRange =
              activeMove &&
              lineNum >= activeMove.startLine &&
              lineNum <= activeMove.endLine;
            const startingMoves = movesByStartLine.get(lineNum) ?? [];

            return (
              <div
                key={lineNum}
                ref={(node) => {
                  lineRefs.current[lineNum] = node;
                }}
                onClick={() => {
                  const hitIdx = visibleMoves.findIndex(
                    (m) => lineNum >= m.startLine && lineNum <= m.endLine,
                  );
                  if (hitIdx >= 0) setActiveIndex(hitIdx);
                }}
                className={`flex items-start px-2 cursor-pointer transition-colors ${
                  inActiveRange ? '' : 'hover:bg-chess-surface/60'
                }`}
                style={
                  inActiveRange && activeMeta
                    ? {
                        backgroundColor: activeMeta.bgColor,
                        borderLeft: `3px solid ${activeMeta.color}`,
                      }
                    : { borderLeft: '3px solid transparent' }
                }
              >
                {/* Gutter move icon */}
                <div className="w-6 shrink-0 flex items-center justify-center pt-0.5">
                  {startingMoves.length > 0 && (
                    <MoveBadge
                      classification={startingMoves[0].classification}
                      size="xs"
                      showLabel={false}
                    />
                  )}
                </div>

                {/* Line number */}
                <span className="w-10 shrink-0 text-right pr-3 text-chess-muted/70 select-none">
                  {lineNum}
                </span>

                {/* Code content */}
                <span className="whitespace-pre text-chess-text flex-1">
                  {lineText || ' '}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* RIGHT PANE: AI Coach Card + Best Line + Move Navigation */}
      <div className="lg:col-span-5 flex flex-col gap-3">
        {/* Active Coach Card */}
        {activeMove && activeMeta && (
          <div className="bg-chess-surface border border-chess-border rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1.5">
                <MoveBadge
                  classification={activeMove.classification}
                  strings={strings}
                  size="md"
                />
                <h3 className="text-base font-bold text-chess-text leading-snug">
                  {activeMove.title}
                </h3>
              </div>
              <span className="text-xs font-mono text-chess-muted bg-chess-bg px-2 py-1 rounded border border-chess-border shrink-0">
                L{activeMove.startLine}–L{activeMove.endLine}
              </span>
            </div>

            {/* Coach bubble */}
            <div
              className="bg-chess-bg rounded-xl p-3.5 text-sm text-chess-text leading-relaxed border"
              style={{ borderColor: `${activeMeta.color}55` }}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider mb-1.5 text-chess-muted">
                <span>♟️ {strings.overlay.coachTitle}</span>
                <span>·</span>
                <span>
                  {safeIdx + 1} / {visibleMoves.length}
                </span>
              </div>
              <p className="whitespace-pre-line">{activeMove.coachComment}</p>
            </div>

            {/* Show Best Line */}
            {(activeMove.bestLineCode || activeMove.bestLineExplanation) && (
              <div className="border border-chess-brilliant/40 bg-chess-bg/80 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowBestLine((v) => !v)}
                  className="w-full flex items-center justify-between px-3.5 py-2 text-xs font-bold text-chess-brilliant hover:bg-chess-elevated/50 transition"
                >
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    {showBestLine
                      ? strings.overlay.hideBestLine
                      : strings.overlay.showBestLine}
                    {activeMove.bestLineTitle
                      ? ` — ${activeMove.bestLineTitle}`
                      : ''}
                  </span>
                  <span>{showBestLine ? '▾' : '▸'}</span>
                </button>
                {showBestLine && (
                  <div className="px-3.5 pb-3 pt-1 flex flex-col gap-2 border-t border-chess-border/60">
                    {activeMove.bestLineExplanation && (
                      <p className="text-xs text-chess-muted leading-relaxed">
                        {activeMove.bestLineExplanation}
                      </p>
                    )}
                    {activeMove.bestLineCode && (
                      <pre className="cfgr-scroll overflow-x-auto bg-[#1c1a18] border border-chess-border/70 rounded-lg p-2.5 text-[11px] font-mono text-[#c9e6a8] leading-5">
                        {activeMove.bestLineCode}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Stepping Controls */}
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveIndex(0)}
                  disabled={safeIdx === 0}
                  className="p-2 rounded-lg bg-chess-bg border border-chess-border text-chess-text hover:bg-chess-elevated disabled:opacity-40 transition"
                  title="First move"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                  disabled={safeIdx === 0}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg bg-chess-bg border border-chess-border text-xs font-semibold text-chess-text hover:bg-chess-elevated disabled:opacity-40 transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                  {strings.overlay.prevMove}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex((i) =>
                      Math.min(visibleMoves.length - 1, i + 1),
                    )
                  }
                  disabled={safeIdx >= visibleMoves.length - 1}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg bg-chess-accent text-xs font-bold text-white hover:brightness-110 disabled:opacity-40 transition"
                >
                  {strings.overlay.nextMove}
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex(visibleMoves.length - 1)}
                  disabled={safeIdx >= visibleMoves.length - 1}
                  className="p-2 rounded-lg bg-chess-bg border border-chess-border text-chess-text hover:bg-chess-elevated disabled:opacity-40 transition"
                  title="Last move"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="text-[11px] text-chess-muted text-center">
              {strings.overlay.keyboardHint}
            </div>
          </div>
        )}

        {/* Move List */}
        <div className="bg-chess-surface border border-chess-border rounded-xl p-3 flex flex-col gap-2 flex-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-chess-muted">
              Move List ({visibleMoves.length})
            </span>
            <button
              type="button"
              onClick={() => {
                setKeyMomentsOnly((v) => !v);
                setActiveIndex(0);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition ${
                keyMomentsOnly
                  ? 'bg-chess-brilliant/20 border-chess-brilliant text-chess-brilliant'
                  : 'bg-chess-bg border-chess-border text-chess-muted hover:text-chess-text'
              }`}
            >
              <Filter className="w-3 h-3" />
              {keyMomentsOnly
                ? strings.overlay.keyMomentsOnly
                : strings.overlay.allMoves}
            </button>
          </div>

          <div className="cfgr-scroll max-h-56 overflow-y-auto flex flex-col gap-1">
            {visibleMoves.map((move, idx) => {
              const selected = idx === safeIdx;
              return (
                <button
                  key={move.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition border ${
                    selected
                      ? 'bg-chess-elevated border-chess-accent text-chess-text'
                      : 'bg-chess-bg/60 border-transparent text-chess-muted hover:bg-chess-bg hover:text-chess-text'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MoveBadge
                      classification={move.classification}
                      size="xs"
                      showLabel={false}
                    />
                    <span className="truncate font-medium">{move.title}</span>
                  </div>
                  <span className="font-mono text-[10px] opacity-75 shrink-0">
                    L{move.startLine}–{move.endLine}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
