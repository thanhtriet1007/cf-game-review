import {
  MOVE_CLASSIFICATIONS,
  MOVE_META,
  type AntiHackItem,
  type CodeMoveReview,
  type GameReviewResult,
  type JourneyStep,
  type LlmReviewResponse,
  type MoveClassification,
  type PerformanceEstimate,
  type ProblemMetadata,
  type StaticFinding,
  type SubmissionSnapshot,
} from '@/types/review';
import type { Locale } from '@/types/settings';

export function countMoves(
  moves: CodeMoveReview[],
): Record<MoveClassification, number> {
  const counts = Object.fromEntries(
    MOVE_CLASSIFICATIONS.map((k) => [k, 0]),
  ) as Record<MoveClassification, number>;

  for (const m of moves) {
    counts[m.classification] = (counts[m.classification] ?? 0) + 1;
  }
  return counts;
}

/**
 * Deterministic Chess.com-style Accuracy (0.0 – 99.8%) calibrated from:
 * - Weighted move classifications
 * - Static Codeforces Anti-Hack penalties
 * - Runtime / Memory margin safety
 */
export function computeAccuracyScore(
  moves: CodeMoveReview[],
  staticFindings: StaticFinding[],
): number {
  if (moves.length === 0) return 75;

  let weightSum = 0;
  let brilliantCount = 0;
  for (const m of moves) {
    weightSum += MOVE_META[m.classification].weight;
    if (m.classification === 'brilliant') brilliantCount += 1;
  }

  let base = (weightSum / moves.length) * 95;

  // Grounded penalty for high-risk hackable patterns
  for (const sf of staticFindings) {
    if (sf.severity === 'blunder') base -= 9;
    else if (sf.severity === 'mistake' && sf.hackRisk) base -= 4.5;
    else if (sf.severity === 'inaccuracy') base -= 1.5;
  }

  // Slight sharpness bonus for brilliant insights
  base += Math.min(4, brilliantCount * 2);

  const clamped = Math.max(22, Math.min(99.6, base));
  return Math.round(clamped * 10) / 10;
}

export function getCodeforcesRank(rating: number): {
  title: string;
  color: string;
} {
  if (rating >= 3000) return { title: 'Legendary Grandmaster', color: '#ff3333' };
  if (rating >= 2600) return { title: 'International Grandmaster', color: '#ff3333' };
  if (rating >= 2400) return { title: 'Grandmaster', color: '#ff4d4d' };
  if (rating >= 2300) return { title: 'International Master', color: '#ff9800' };
  if (rating >= 2100) return { title: 'Master', color: '#ffaa00' };
  if (rating >= 1900) return { title: 'Candidate Master', color: '#d066ff' };
  if (rating >= 1600) return { title: 'Expert', color: '#5c9cff' };
  if (rating >= 1400) return { title: 'Specialist', color: '#03a89e' };
  if (rating >= 1200) return { title: 'Pupil', color: '#4caf50' };
  return { title: 'Newbie', color: '#a0a0a0' };
}

export function computePerformanceEstimate(
  problemRating: number | undefined,
  accuracy: number,
  journeyLength: number,
): PerformanceEstimate {
  const baseRating = problemRating && problemRating >= 800 ? problemRating : 1400;

  // Accuracy delta around 82% baseline
  const accDelta = (accuracy - 82) * 11;
  // Clean 1-shot AC bonus; slight penalty for many failed attempts
  const attemptDelta =
    journeyLength <= 1 ? 85 : -Math.min(180, (journeyLength - 1) * 35);

  const rawRating = baseRating + accDelta + attemptDelta;
  const rounded = Math.round(Math.max(800, Math.min(3400, rawRating)) / 50) * 50;
  const rank = getCodeforcesRank(rounded);

  return {
    rating: rounded,
    rankTitle: rank.title,
    rankColor: rank.color,
  };
}

function buildFixSuggestion(ruleId: string, locale: Locale): string {
  const isVi = locale === 'vi';
  switch (ruleId) {
    case 'CF_UNORDERED_MAP_NO_HASH':
      return isVi
        ? 'Thêm struct custom_hash dùng splitmix64 + chrono::steady_clock::now(), hoặc dùng std::map / gp_hash_table.'
        : 'Attach a splitmix64 + chrono::steady_clock custom_hash struct, or switch to std::map / gp_hash_table.';
    case 'CF_WEAK_RAND':
      return isVi
        ? 'Thay rand() bằng mt19937_64 rng(chrono::steady_clock::now().time_since_epoch().count()).'
        : 'Replace rand() with mt19937_64 rng(chrono::steady_clock::now().time_since_epoch().count()).';
    case 'CF_SLOW_IO':
      return isVi
        ? 'Thêm ios::sync_with_stdio(false); cin.tie(nullptr); ở đầu hàm main().'
        : 'Add ios::sync_with_stdio(false); cin.tie(nullptr); at the start of main().';
    case 'CF_ENDL_FLUSH':
      return isVi
        ? 'Đổi std::endl thành \'\\n\' để tránh flush bộ đệm mỗi dòng.'
        : 'Replace std::endl with \'\\n\' to avoid flushing stdout on every line.';
    case 'CF_SHIFT_32BIT_UB':
      return isVi
        ? 'Dùng 1LL << x (hoặc 1ULL << x) thay vì 1 << x.'
        : 'Use 1LL << x (or 1ULL << x) instead of 1 << x.';
    case 'CF_FLOAT_POW_INT':
      return isVi
        ? 'Viết hàm binary exponentiation (lũy thừa nhị phân) bằng số nguyên thay cho pow().'
        : 'Use an integer binary exponentiation loop instead of floating-point std::pow().';
    case 'CF_SINGLE_MOD_HASH':
      return isVi
        ? 'Dùng Double Hashing (2 modulo nguyên tố lớn) hoặc random base bằng mt19937_64.'
        : 'Use double hashing (two large prime moduli) or randomize the base using mt19937_64.';
    case 'CF_PY_RECURSION_LIMIT':
      return isVi
        ? 'Thêm sys.setrecursionlimit(300000) hoặc chuyển DFS sang stack lặp.'
        : 'Call sys.setrecursionlimit(300000) or rewrite DFS iteratively.';
    case 'CF_PY_SLOW_INPUT':
      return isVi
        ? 'Dùng input = sys.stdin.readline hoặc đọc toàn bộ bằng sys.stdin.buffer.read().split().'
        : 'Alias input = sys.stdin.readline or parse sys.stdin.buffer.read().split().';
    default:
      return isVi
        ? 'Xem phần Best Line để tối ưu thêm hằng số hoặc cấu trúc dữ liệu.'
        : 'Check the Best Line panel to tighten constant factors or data structures.';
  }
}

export function mapStaticFindingsToAntiHack(
  staticFindings: StaticFinding[],
  locale: Locale,
): AntiHackItem[] {
  return staticFindings.map((f) => ({
    ruleId: f.ruleId,
    riskLevel:
      f.severity === 'blunder'
        ? 'high'
        : f.severity === 'mistake'
          ? 'medium'
          : 'low',
    title: f.titleKey,
    explanation: f.message,
    fixSuggestion: buildFixSuggestion(f.ruleId, locale),
    startLine: f.startLine,
    endLine: f.endLine,
  }));
}

export function assembleGameReview(params: {
  id: string;
  locale: Locale;
  modelUsed: string;
  providerUsed: string;
  problem: ProblemMetadata;
  submission: SubmissionSnapshot;
  llmReview: LlmReviewResponse;
  staticFindings: StaticFinding[];
  journey: JourneyStep[];
  rawThinking?: string;
}): GameReviewResult {
  const {
    id,
    locale,
    modelUsed,
    providerUsed,
    problem,
    submission,
    llmReview,
    staticFindings,
    journey,
    rawThinking,
  } = params;

  const moves: CodeMoveReview[] = llmReview.moves.map((m, i) => ({
    id: `move-${i + 1}`,
    title: m.title,
    startLine: m.startLine,
    endLine: m.endLine,
    classification: m.classification,
    coachComment: m.coachComment,
    bestLineTitle: m.bestLineTitle,
    bestLineCode: m.bestLineCode,
    bestLineExplanation: m.bestLineExplanation,
  }));

  const moveCounts = countMoves(moves);
  const accuracy = computeAccuracyScore(moves, staticFindings);
  const performance = computePerformanceEstimate(
    problem.rating,
    accuracy,
    journey.length,
  );

  // Merge LLM journey notes into timeline steps
  const noteMap = new Map(
    (llmReview.journeyNotes ?? []).map((n) => [n.submissionId, n]),
  );
  const enrichedJourney: JourneyStep[] = journey.map((step) => {
    const note = noteMap.get(step.submissionId);
    return {
      ...step,
      classification: note?.classification ?? step.classification,
      coachNote: note?.coachNote ?? step.coachNote,
    };
  });

  const antiHackFindings = mapStaticFindingsToAntiHack(staticFindings, locale);

  return {
    id,
    createdAt: Date.now(),
    locale,
    modelUsed,
    providerUsed,
    problem,
    submission,
    accuracy,
    performance,
    headline: llmReview.headline,
    overallSummary: llmReview.overallSummary,
    yourTimeComplexity: llmReview.yourTimeComplexity,
    yourSpaceComplexity: llmReview.yourSpaceComplexity,
    optimalTimeComplexity: llmReview.optimalTimeComplexity,
    optimalSpaceComplexity: llmReview.optimalSpaceComplexity,
    moves,
    moveCounts,
    journey: enrichedJourney,
    journeySummary: llmReview.journeySummary,
    antiHackFindings,
    habitsDetected: llmReview.habitsDetected ?? [],
    rawThinking,
  };
}
