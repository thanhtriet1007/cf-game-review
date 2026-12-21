import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Sparkles,
  Filter,
  Copy,
  Check,
  WrapText,
} from 'lucide-react';
import { MOVE_META, type CodeMoveReview, type MoveClassification } from '@/types/review';
import type { I18nStrings } from '@/core/i18n';
import { highlightCodeLine } from '@/ui/utils/syntaxHighlight';
import { MoveBadge } from './MoveBadge';
import { CoachAvatar } from './CoachAvatar';

interface CodeReplayPaneProps {
  sourceCode: string;
  moves: CodeMoveReview[];
  strings: I18nStrings;
}

const EVAL_BAR_LEVEL: Record<MoveClassification, { pct: number; tag: string }> = {
  brilliant: { pct: 98, tag: '+M!!' },
  great: { pct: 90, tag: '+4.5' },
  best: { pct: 84, tag: '+3.2' },
  book: { pct: 76, tag: '+1.8' },
  good: { pct: 70, tag: '+1.0' },
  inaccuracy: { pct: 50, tag: '-0.6' },
  mistake: { pct: 34, tag: '-2.1' },
  miss: { pct: 28, tag: '-2.8' },
  blunder: { pct: 14, tag: '-6.5' },
};

export const CodeReplayPane: React.FC<CodeReplayPaneProps> = ({
  sourceCode,
  moves,
  strings,
}) => {
  const [keyMomentsOnly, setKeyMomentsOnly] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showBestLine, setShowBestLine] = useState(true);
  const [wrapLines, setWrapLines] = useState(false);
  const [copiedBest, setCopiedBest] = useState(false);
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
  const evalBar = activeMove
    ? EVAL_BAR_LEVEL[activeMove.classification]
    : { pct: 75, tag: '+1.5' };

  const handleCopyBestLine = async () => {
    if (!activeMove?.bestLineCode) return;
    try {
      await navigator.clipboard.writeText(activeMove.bestLineCode);
      setCopiedBest(true);
      setTimeout(() => setCopiedBest(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full min-h-[480px]">
      {/* LEFT PANE: Chess.com Vertical Eval Bar + Syntax-Highlighted AC Code */}
      <div className="lg:col-span-7 flex gap-2.5 min-h-[480px]">
        {/* Vertical Chess.com-style Eval Bar */}
        <div
          className="hidden sm:flex flex-col items-center w-7 shrink-0 rounded-xl bg-[#1a1816] border border-chess-border overflow-hidden select-none shadow-inner"
          title="Move Quality Eval Bar"
        >
          <div className="flex-1 w-full flex flex-col justify-end relative">
            {/* Top label when eval is low */}
            <span
              className="absolute top-1.5 inset-x-0 text-center text-[9px] font-extrabold tracking-tighter z-10"
              style={{
                color: evalBar.pct >= 50 ? '#7d7870' : '#ff9f9c',
              }}
            >
              {evalBar.pct < 50 ? evalBar.tag : ''}
            </span>

            {/* Animated Advantage Fill */}
            <div
              className="w-full transition-all duration-500 ease-out relative"
              style={{
                height: `${evalBar.pct}%`,
                background: activeMeta
                  ? `linear-gradient(180deg, ${activeMeta.color} 0%, ${activeMeta.color}cc 100%)`
                  : '#81b64c',
              }}
            >
              {evalBar.pct >= 50 && (
                <span className="absolute bottom-1.5 inset-x-0 text-center text-[9px] font-black text-[#1a1816] tracking-tighter">
                  {evalBar.tag}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Code Editor Card */}
        <div className="flex-1 flex flex-col bg-[#1b1917] border border-chess-border rounded-xl overflow-hidden shadow-inner min-w-0">
          {/* Code Toolbar */}
          <div className="flex items-center justify-between px-3.5 py-2 bg-chess-surface border-b border-chess-border text-xs">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ca3431]/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#f7c631]/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#96bc4b]/80" />
              </div>
              <span className="font-bold text-chess-text ml-1">
                AC Solution
              </span>
              <span className="text-[11px] font-mono text-chess-muted bg-chess-bg px-1.5 py-0.5 rounded">
                {lines.length} lines
              </span>
            </div>

            <div className="flex items-center gap-2">
              {activeMove && activeMeta && (
                <span
                  className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md"
                  style={{
                    color: activeMeta.color,
                    backgroundColor: activeMeta.bgColor,
                  }}
                >
                  {strings.overlay.linesLabel} {activeMove.startLine}–
                  {activeMove.endLine}
                </span>
              )}
              <button
                type="button"
                onClick={() => setWrapLines((w) => !w)}
                className={`p-1 rounded border text-[11px] transition cursor-pointer ${
                  wrapLines
                    ? 'bg-chess-accent/20 border-chess-accent text-chess-text'
                    : 'bg-chess-bg border-chess-border text-chess-muted hover:text-chess-text'
                }`}
                title="Toggle line wrap"
              >
                <WrapText className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Code Lines */}
          <div className="cfgr-scroll flex-1 max-h-[560px] overflow-auto py-2.5 font-mono text-[12.5px] leading-[1.6]">
            {lines.map((lineText, idx) => {
              const lineNum = idx + 1;
              const inActiveRange =
                activeMove &&
                lineNum >= activeMove.startLine &&
                lineNum <= activeMove.endLine;
              const startingMoves = movesByStartLine.get(lineNum) ?? [];
              const anyMoveOnLine = visibleMoves.some(
                (m) => lineNum >= m.startLine && lineNum <= m.endLine,
              );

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
                  className={`flex items-start px-2 transition-colors ${
                    anyMoveOnLine ? 'cursor-pointer' : ''
                  } ${inActiveRange ? '' : 'hover:bg-white/[0.03]'}`}
                  style={
                    inActiveRange && activeMeta
                      ? {
                          backgroundColor: activeMeta.bgColor,
                          borderLeft: `3px solid ${activeMeta.color}`,
                        }
                      : { borderLeft: '3px solid transparent' }
                  }
                >
                  {/* Gutter move badge */}
                  <div className="w-6 shrink-0 flex items-center justify-center pt-[2px]">
                    {startingMoves.length > 0 && (
                      <MoveBadge
                        classification={startingMoves[0].classification}
                        size="xs"
                        showLabel={false}
                      />
                    )}
                  </div>

                  {/* Line number */}
                  <span
                    className={`w-9 shrink-0 text-right pr-3 select-none ${
                      inActiveRange
                        ? 'text-chess-text font-semibold'
                        : 'text-chess-muted/50'
                    }`}
                  >
                    {lineNum}
                  </span>

                  {/* Syntax-highlighted code */}
                  <span
                    className={`flex-1 ${
                      wrapLines
                        ? 'whitespace-pre-wrap break-all'
                        : 'whitespace-pre'
                    }`}
                  >
                    {highlightCodeLine(lineText)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT PANE: AI Coach Card + Move Timeline + Best Line + Move List */}
      <div className="lg:col-span-5 flex flex-col gap-3">
        {/* Active Coach Card */}
        {activeMove && activeMeta && (
          <div className="bg-chess-surface border border-chess-border rounded-xl p-4 flex flex-col gap-3.5 shadow-md">
            {/* Header Row */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <MoveBadge
                    classification={activeMove.classification}
                    strings={strings}
                    size="md"
                  />
                  <span className="text-[11px] font-mono text-chess-muted">
                    Move {safeIdx + 1}/{visibleMoves.length}
                  </span>
                </div>
                <h3 className="text-[15px] font-extrabold text-chess-text leading-snug">
                  {activeMove.title}
                </h3>
              </div>
              <span className="text-xs font-mono font-bold text-chess-muted bg-chess-bg px-2 py-1 rounded-md border border-chess-border shrink-0">
                L{activeMove.startLine}–{activeMove.endLine}
              </span>
            </div>

            {/* Coach Avatar + Speech Bubble */}
            <div className="flex items-start gap-3">
              <CoachAvatar accentColor={activeMeta.color} size={42} />
              <div
                className="flex-1 bg-chess-bg rounded-xl rounded-tl-sm p-3.5 text-[13px] text-chess-text leading-relaxed border relative shadow-sm"
                style={{ borderColor: `${activeMeta.color}66` }}
              >
                <div
                  className="text-[10px] font-extrabold uppercase tracking-wider mb-1"
                  style={{ color: activeMeta.color }}
                >
                  {strings.overlay.coachTitle} ·{' '}
                  {strings.moves[activeMove.classification].shortDesc}
                </div>
                <p className="whitespace-pre-line">{activeMove.coachComment}</p>
              </div>
            </div>

            {/* Color-Coded Move Timeline Dots Strip */}
            {visibleMoves.length > 1 && (
              <div className="flex items-center gap-1.5 px-1">
                {visibleMoves.map((m, i) => {
                  const meta = MOVE_META[m.classification];
                  const isCurrent = i === safeIdx;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setActiveIndex(i)}
                      title={`${i + 1}. [${meta.symbol}] ${m.title}`}
                      className="flex-1 h-2 rounded-full transition-all cursor-pointer"
                      style={{
                        backgroundColor: meta.color,
                        opacity: isCurrent ? 1 : 0.35,
                        transform: isCurrent ? 'scaleY(1.45)' : 'scaleY(1)',
                      }}
                    />
                  );
                })}
              </div>
            )}

            {/* Show Best Line */}
            {(activeMove.bestLineCode || activeMove.bestLineExplanation) && (
              <div className="border border-chess-brilliant/40 bg-[#1b1917] rounded-xl overflow-hidden">
                <div className="flex items-center justify-between px-3.5 py-2 bg-chess-brilliant/10">
                  <button
                    type="button"
                    onClick={() => setShowBestLine((v) => !v)}
                    className="flex-1 flex items-center gap-1.5 text-xs font-extrabold text-chess-brilliant text-left cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {showBestLine
                        ? strings.overlay.hideBestLine
                        : strings.overlay.showBestLine}
                      {activeMove.bestLineTitle
                        ? ` — ${activeMove.bestLineTitle}`
                        : ''}
                    </span>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {showBestLine && activeMove.bestLineCode && (
                      <button
                        type="button"
                        onClick={handleCopyBestLine}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-chess-surface border border-chess-border text-[10px] font-bold text-chess-text hover:bg-chess-elevated cursor-pointer"
                        title="Copy Best Line"
                      >
                        {copiedBest ? (
                          <Check className="w-3 h-3 text-chess-best" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedBest ? 'Copied' : 'Copy'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowBestLine((v) => !v)}
                      className="text-chess-brilliant text-xs px-1 cursor-pointer"
                    >
                      {showBestLine ? '▾' : '▸'}
                    </button>
                  </div>
                </div>
                {showBestLine && (
                  <div className="px-3.5 pb-3 pt-2 flex flex-col gap-2 border-t border-chess-border/60">
                    {activeMove.bestLineExplanation && (
                      <p className="text-xs text-chess-muted leading-relaxed">
                        {activeMove.bestLineExplanation}
                      </p>
                    )}
                    {activeMove.bestLineCode && (
                      <pre className="cfgr-scroll overflow-x-auto bg-[#151311] border border-chess-border/70 rounded-lg p-2.5 text-[11.5px] font-mono leading-5">
                        {activeMove.bestLineCode
                          .replace(/\r\n/g, '\n')
                          .split('\n')
                          .map((ln, i) => (
                            <div key={i}>{highlightCodeLine(ln)}</div>
                          ))}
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
                  className="p-2 rounded-lg bg-chess-bg border border-chess-border text-chess-text hover:bg-chess-elevated disabled:opacity-40 transition cursor-pointer"
                  title="First move"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                  disabled={safeIdx === 0}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg bg-chess-bg border border-chess-border text-xs font-bold text-chess-text hover:bg-chess-elevated disabled:opacity-40 transition cursor-pointer"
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
                  className="flex items-center gap-1 px-3.5 py-2 rounded-lg bg-chess-accent text-xs font-extrabold text-white shadow hover:brightness-110 disabled:opacity-40 transition cursor-pointer"
                >
                  {strings.overlay.nextMove}
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex(visibleMoves.length - 1)}
                  disabled={safeIdx >= visibleMoves.length - 1}
                  className="p-2 rounded-lg bg-chess-bg border border-chess-border text-chess-text hover:bg-chess-elevated disabled:opacity-40 transition cursor-pointer"
                  title="Last move"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="text-[11px] text-chess-muted/80 text-center">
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
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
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

          <div className="cfgr-scroll max-h-52 overflow-y-auto flex flex-col gap-1">
            {visibleMoves.map((move, idx) => {
              const selected = idx === safeIdx;
              const meta = MOVE_META[move.classification];
              return (
                <button
                  key={move.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition border cursor-pointer ${
                    selected
                      ? 'bg-chess-elevated text-chess-text shadow-sm'
                      : 'bg-chess-bg/60 border-transparent text-chess-muted hover:bg-chess-bg hover:text-chess-text'
                  }`}
                  style={
                    selected ? { borderColor: `${meta.color}aa` } : undefined
                  }
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[10px] font-mono text-chess-muted w-4">
                      {idx + 1}.
                    </span>
                    <MoveBadge
                      classification={move.classification}
                      size="xs"
                      showLabel={false}
                    />
                    <span className="truncate font-semibold">{move.title}</span>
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
