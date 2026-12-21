import type {
  JourneyStep,
  ProblemMetadata,
  StaticFinding,
  SubmissionSnapshot,
} from '@/types/review';
import type { Locale } from '@/types/settings';

export interface PromptBuildInput {
  locale: Locale;
  problem: ProblemMetadata;
  submission: SubmissionSnapshot;
  numberedCode: string;
  strippedBoilerplateNotice?: string;
  staticFindings: StaticFinding[];
  journey: JourneyStep[];
}

export function buildGameReviewPrompts(input: PromptBuildInput): {
  systemPrompt: string;
  userPrompt: string;
} {
  const {
    locale,
    problem,
    submission,
    numberedCode,
    strippedBoilerplateNotice,
    staticFindings,
    journey,
  } = input;

  const langInstruction =
    locale === 'vi'
      ? 'Write ALL narrative fields (headline, overallSummary, move titles, coachComment, bestLineTitle, bestLineExplanation, journeySummary, coachNote, habitsDetected) in natural, sharp Vietnamese for a competitive programmer, while keeping canonical terms (Brilliant, Great, Best, Book, Inaccuracy, Mistake, Miss, Blunder, AC, TLE, WA, O(N log N)) intact.'
      : 'Write ALL narrative fields in sharp, concise English like the Chess.com Game Review Coach tailored for competitive programmers.';

  const systemPrompt = `You are "CF Stockfish Coach" — an International Grandmaster competitive programmer acting as a Chess.com-style post-AC Game Review Engine for Codeforces.
The user has ALREADY solved this problem (Accepted / OK). Your ONLY job is post-match review: evaluate algorithmic sharpness, code blocks, hack resistance, and cleaner/optimal alternatives.

Move Classification Rubric (choose strictly from these 9 lowercase strings):
- "brilliant": Unexpectedly clever observation, math/invariant reduction, bitset/XOR trick, or complexity breakthrough. Use sparingly (0-2 per match).
- "great": Crucial turning point / key DP transition / tight invariant solving the core bottleneck.
- "best": Optimal complexity, clean idiomatic CP implementation.
- "book": Standard textbook CP template/pattern (Fast I/O, DSU, Fenwick/BIT, Dijkstra, binary search on answer, sieve).
- "good": Solid and readable, minor polish possible.
- "inaccuracy": Suboptimal constant factor, extra log factor, unnecessary container overhead, or mild messiness.
- "mistake": Over-engineered data structure, fragile edge case, or dangerously tight TL/ML margin.
- "miss": Missed a much simpler/shorter mathematical or greedy formulation.
- "blunder": Serious latent bug or Codeforces hack vector (e.g., unordered_map without custom hash, UB, worst-case O(N^2)) that got lucky against weak tests.

Rules:
1. ${langInstruction}
2. Break the AC solution into 4 to 7 meaningful logical "moves" (code blocks) in chronological execution order.
3. Every move MUST use EXACT 1-based startLine and endLine numbers taken directly from the numbered code listing. Never invent line numbers outside the file.
4. For any "inaccuracy", "mistake", "miss", or "blunder" move, provide bestLineTitle, bestLineCode (short idiomatic snippet), and bestLineExplanation.
5. Respect all Static Anti-Hack Analyzer findings provided below — incorporate them into relevant moves rather than ignoring them.
6. Return ONLY valid JSON matching the exact schema below. Do NOT wrap in markdown explanations outside JSON.

JSON Schema:
{
  "headline": "Short punchy match verdict (max 12 words)",
  "overallSummary": "2-4 sentences summarizing approach quality, complexity optimality, and key takeaway",
  "yourTimeComplexity": "e.g. O(N log N)",
  "yourSpaceComplexity": "e.g. O(N)",
  "optimalTimeComplexity": "e.g. O(N)",
  "optimalSpaceComplexity": "e.g. O(1)",
  "moves": [
    {
      "title": "Short block name (3-7 words)",
      "startLine": 10,
      "endLine": 22,
      "classification": "best",
      "coachComment": "Concise 1-3 sentence Coach insight on WHY this move earned this badge.",
      "bestLineTitle": "Optional cleaner/faster alternative title",
      "bestLineCode": "Optional short snippet",
      "bestLineExplanation": "Optional 1-2 sentence explanation of why Best Line is better"
    }
  ],
  "journeySummary": "Optional 1-2 sentences reviewing the user's progression from earlier WA/TLE attempts to AC",
  "journeyNotes": [
    {
      "submissionId": 123456,
      "classification": "great",
      "coachNote": "1-2 sentence analysis of what changed in this attempt"
    }
  ],
  "habitsDetected": ["Short recurring pattern or habit observed, e.g. 'Good fast I/O discipline' or 'Overused std::map instead of sorting'"]
}`;

  const staticSection =
    staticFindings.length > 0
      ? staticFindings
          .map(
            (f) =>
              `- [${f.severity.toUpperCase()} | ${f.ruleId} | L${f.startLine}-L${f.endLine}${f.hackRisk ? ' | HACK RISK' : ''}]: ${f.message}`,
          )
          .join('\n')
      : '- None detected.';

  const journeySection =
    journey.length > 1
      ? journey
          .map((step) => {
            const header = `Attempt #${step.attemptNumber} (subId=${step.submissionId}): ${step.verdict}, passedTests=${step.passedTestCount}, time=${step.timeConsumedMillis}ms`;
            return step.diffFromPrevious
              ? `${header}\nDiff from previous:\n${step.diffFromPrevious}`
              : header;
          })
          .join('\n\n')
      : 'Single-shot AC on first attempt.';

  const userPrompt = `=== PROBLEM ===
ID: ${problem.contestId}${problem.index} — ${problem.name}
Rating: ${problem.rating ?? 'Unrated'}
Tags: ${problem.tags.length > 0 ? problem.tags.join(', ') : 'Unknown'}
Limits: TL=${problem.timeLimitMs ? `${problem.timeLimitMs}ms` : 'Unknown'}, ML=${problem.memoryLimitMb ? `${problem.memoryLimitMb}MB` : 'Unknown'}
${problem.statementSummary ? `Statement Summary: ${problem.statementSummary}` : ''}

=== FINAL AC SUBMISSION ===
Submission ID: ${submission.submissionId}
Language: ${submission.language}
Runtime: ${submission.timeConsumedMillis}ms | Memory: ${(submission.memoryConsumedBytes / (1024 * 1024)).toFixed(2)}MB
${strippedBoilerplateNotice ? `Note: ${strippedBoilerplateNotice}` : ''}

=== NUMBERED SOURCE CODE ===
${numberedCode}

=== STATIC ANTI-HACK ANALYZER FINDINGS ===
${staticSection}

=== SUBMISSION JOURNEY ===
${journeySection}

${
  locale === 'vi'
    ? 'QUAN TRỌNG: Trả về duy nhất 1 JSON hợp lệ. Viết toàn bộ headline, overallSummary, title, coachComment, bestLineExplanation, journeySummary và habitsDetected bằng Tiếng Việt tự nhiên (giữ nguyên thuật ngữ CP/cờ vua như Brilliant, Blunder, AC, TLE, WA, O(N log N)).'
    : 'IMPORTANT: Return ONLY a single valid JSON Game Review object in concise English.'
}`;

  return { systemPrompt, userPrompt };
}
