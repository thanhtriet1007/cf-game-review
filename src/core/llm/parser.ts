import {
  LlmReviewResponseSchema,
  MOVE_CLASSIFICATIONS,
  type CodeBlockSegment,
  type LlmReviewResponse,
  type MoveClassification,
  type StaticFinding,
} from '@/types/review';

export interface ParsedLlmOutput {
  review: LlmReviewResponse;
  rawThinking?: string;
}

export function extractThinkingBlocks(raw: string): {
  cleaned: string;
  thinking?: string;
} {
  const thoughts: string[] = [];
  const cleaned = raw
    .replace(/<think>([\s\S]*?)<\/think>/gi, (_, inner: string) => {
      if (inner.trim()) thoughts.push(inner.trim());
      return '';
    })
    .trim();

  return {
    cleaned,
    thinking: thoughts.length > 0 ? thoughts.join('\n\n') : undefined,
  };
}

function extractJsonObjectString(text: string): string {
  // Prefer fenced ```json ... ```
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text.trim();

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return candidate;
}

function normalizeClassification(raw: unknown): MoveClassification {
  if (typeof raw !== 'string') return 'good';
  const lowered = raw.trim().toLowerCase().replace(/[^a-z]/g, '');
  if ((MOVE_CLASSIFICATIONS as readonly string[]).includes(lowered)) {
    return lowered as MoveClassification;
  }
  if (lowered.includes('brilliant')) return 'brilliant';
  if (lowered.includes('great')) return 'great';
  if (lowered.includes('best') || lowered.includes('optimal')) return 'best';
  if (lowered.includes('book') || lowered.includes('standard')) return 'book';
  if (lowered.includes('blunder') || lowered.includes('hack')) return 'blunder';
  if (lowered.includes('miss')) return 'miss';
  if (lowered.includes('mistake')) return 'mistake';
  if (
    lowered.includes('inaccur') ||
    lowered.includes('optim') ||
    lowered.includes('improv')
  ) {
    return 'inaccuracy';
  }
  return 'good';
}

function clampLine(val: unknown, totalLines: number, fallback: number): number {
  const num = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
  return Math.max(1, Math.min(Math.max(1, totalLines), num));
}

export function parseAndRepairLlmReview(
  rawText: string,
  totalLines: number,
  staticFindings: StaticFinding[],
  fallbackSegments: CodeBlockSegment[],
): ParsedLlmOutput {
  const { cleaned, thinking } = extractThinkingBlocks(rawText);
  const jsonSlice = extractJsonObjectString(cleaned);

  let rawObj: Record<string, unknown>;
  try {
    rawObj = JSON.parse(jsonSlice) as Record<string, unknown>;
  } catch (err) {
    throw new Error(
      `Local model returned invalid JSON. Try switching to qwen2.5-coder:7b or re-running. (${err instanceof Error ? err.message : String(err)})`,
    );
  }

  const rawMoves = Array.isArray(rawObj.moves) ? rawObj.moves : [];
  const normalizedMoves = rawMoves
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
    .map((m, idx) => {
      const s = clampLine(m.startLine, totalLines, 1);
      const e = clampLine(m.endLine, totalLines, s);
      const startLine = Math.min(s, e);
      const endLine = Math.max(s, e);
      return {
        title:
          typeof m.title === 'string' && m.title.trim()
            ? m.title.trim()
            : `Move ${idx + 1} (L${startLine}-L${endLine})`,
        startLine,
        endLine,
        classification: normalizeClassification(m.classification),
        coachComment:
          typeof m.coachComment === 'string' && m.coachComment.trim()
            ? m.coachComment.trim()
            : 'Code block evaluated.',
        bestLineTitle:
          typeof m.bestLineTitle === 'string' && m.bestLineTitle.trim()
            ? m.bestLineTitle.trim()
            : undefined,
        bestLineCode:
          typeof m.bestLineCode === 'string' && m.bestLineCode.trim()
            ? m.bestLineCode.trim()
            : undefined,
        bestLineExplanation:
          typeof m.bestLineExplanation === 'string' && m.bestLineExplanation.trim()
            ? m.bestLineExplanation.trim()
            : undefined,
      };
    });

  // Ensure at least 1 move using static segments fallback if model emitted empty array
  if (normalizedMoves.length === 0) {
    for (const seg of fallbackSegments.slice(0, 4)) {
      normalizedMoves.push({
        title: seg.label,
        startLine: seg.startLine,
        endLine: seg.endLine,
        classification: 'good',
        coachComment: 'Accepted implementation block.',
        bestLineTitle: undefined,
        bestLineCode: undefined,
        bestLineExplanation: undefined,
      });
    }
  }

  // Inject any high-severity static anti-hack finding if LLM didn't cover that line with blunder/mistake
  for (const sf of staticFindings) {
    if (!sf.hackRisk) continue;
    const alreadyCovered = normalizedMoves.some(
      (m) =>
        m.startLine <= sf.endLine &&
        m.endLine >= sf.startLine &&
        (m.classification === 'blunder' || m.classification === 'mistake'),
    );
    if (!alreadyCovered) {
      normalizedMoves.push({
        title: `Anti-Hack: ${sf.titleKey}`,
        startLine: clampLine(sf.startLine, totalLines, 1),
        endLine: clampLine(sf.endLine, totalLines, 1),
        classification: sf.severity,
        coachComment: sf.message,
        bestLineTitle: undefined,
        bestLineCode: undefined,
        bestLineExplanation: undefined,
      });
    }
  }

  // Sort moves chronologically by startLine
  normalizedMoves.sort((a, b) => a.startLine - b.startLine || a.endLine - b.endLine);

  const rawJourneyNotes = Array.isArray(rawObj.journeyNotes)
    ? rawObj.journeyNotes
        .filter((j): j is Record<string, unknown> => Boolean(j && typeof j === 'object'))
        .filter((j) => typeof j.submissionId === 'number' && typeof j.coachNote === 'string')
        .map((j) => ({
          submissionId: Math.round(j.submissionId as number),
          classification: j.classification
            ? normalizeClassification(j.classification)
            : undefined,
          coachNote: (j.coachNote as string).trim(),
        }))
    : undefined;

  const candidate = {
    headline:
      typeof rawObj.headline === 'string' && rawObj.headline.trim()
        ? rawObj.headline.trim()
        : 'Accepted Solution Game Review',
    overallSummary:
      typeof rawObj.overallSummary === 'string' && rawObj.overallSummary.trim()
        ? rawObj.overallSummary.trim()
        : 'Your solution passed all tests. Inspect each move block below for optimization ideas.',
    yourTimeComplexity:
      typeof rawObj.yourTimeComplexity === 'string' && rawObj.yourTimeComplexity.trim()
        ? rawObj.yourTimeComplexity.trim()
        : 'Unknown',
    yourSpaceComplexity:
      typeof rawObj.yourSpaceComplexity === 'string' && rawObj.yourSpaceComplexity.trim()
        ? rawObj.yourSpaceComplexity.trim()
        : 'Unknown',
    optimalTimeComplexity:
      typeof rawObj.optimalTimeComplexity === 'string' && rawObj.optimalTimeComplexity.trim()
        ? rawObj.optimalTimeComplexity.trim()
        : 'Unknown',
    optimalSpaceComplexity:
      typeof rawObj.optimalSpaceComplexity === 'string' && rawObj.optimalSpaceComplexity.trim()
        ? rawObj.optimalSpaceComplexity.trim()
        : 'Unknown',
    moves: normalizedMoves,
    journeySummary:
      typeof rawObj.journeySummary === 'string' && rawObj.journeySummary.trim()
        ? rawObj.journeySummary.trim()
        : undefined,
    journeyNotes: rawJourneyNotes,
    habitsDetected: Array.isArray(rawObj.habitsDetected)
      ? rawObj.habitsDetected
          .filter((h): h is string => typeof h === 'string' && h.trim().length > 0)
          .map((h) => h.trim())
          .slice(0, 6)
      : [],
  };

  const validated = LlmReviewResponseSchema.parse(candidate);
  return {
    review: validated,
    rawThinking: thinking,
  };
}
