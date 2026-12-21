import { describe, expect, it } from 'vitest';
import {
  extractThinkingBlocks,
  parseAndRepairLlmReview,
} from '@/core/llm/parser';
import {
  assembleGameReview,
  computeAccuracyScore,
  computePerformanceEstimate,
} from '@/core/scoring/calibrator';
import { exportReviewToMarkdown } from '@/core/export/markdown';
import type { ProblemMetadata, StaticFinding, SubmissionSnapshot } from '@/types/review';

const problem: ProblemMetadata = {
  contestId: 2000,
  index: 'E',
  name: 'Photoshoot for Gorillas',
  rating: 1400,
  tags: ['greedy', 'sortings'],
  timeLimitMs: 2000,
  memoryLimitMb: 256,
};

const submission: SubmissionSnapshot = {
  submissionId: 999001,
  contestId: 2000,
  problemIndex: 'E',
  handle: 'trie',
  language: 'GNU C++20 (64)',
  verdict: 'OK',
  rawVerdictText: 'Accepted',
  passedTestCount: 30,
  timeConsumedMillis: 150,
  memoryConsumedBytes: 12 * 1024 * 1024,
  creationTimeSeconds: 1720000000,
  sourceCode: Array.from({ length: 30 }, (_, i) => `// line ${i + 1}`).join('\n'),
};

describe('LLM Parser & Chess.com Calibration Engine', () => {
  it('strips <think> reasoning tags, parses fenced JSON, clamps lines, and injects missed anti-hack blunders', () => {
    const raw = `<think>
Let me check complexity: O(NM log(NM)) is optimal.
</think>
\`\`\`json
{
  "headline": "Sharp greedy sorting finish",
  "overallSummary": "Clean contribution counting with greedy matching.",
  "yourTimeComplexity": "O(NM log(NM))",
  "yourSpaceComplexity": "O(NM)",
  "optimalTimeComplexity": "O(NM log(NM))",
  "optimalSpaceComplexity": "O(NM)",
  "moves": [
    {
      "title": "Contribution formula",
      "startLine": 5,
      "endLine": 999,
      "classification": "Brilliant",
      "coachComment": "Great O(1) cell contribution counting."
    }
  ]
}
\`\`\``;

    const staticFindings: StaticFinding[] = [
      {
        ruleId: 'CF_UNORDERED_MAP_NO_HASH',
        severity: 'blunder',
        titleKey: 'unordered_map without custom hash',
        message: 'Hackable unordered_map detected.',
        startLine: 12,
        endLine: 12,
        snippet: 'unordered_map<int,int> mp;',
        hackRisk: true,
      },
    ];

    const { cleaned, thinking } = extractThinkingBlocks(raw);
    expect(thinking).toContain('O(NM log(NM))');
    expect(cleaned).not.toContain('<think>');

    const parsed = parseAndRepairLlmReview(raw, 30, staticFindings, []);
    expect(parsed.rawThinking).toContain('O(NM log(NM))');
    expect(parsed.review.moves.length).toBe(2);
    expect(parsed.review.moves[0].endLine).toBe(30); // clamped from 999
    expect(parsed.review.moves[0].classification).toBe('brilliant');
    expect(parsed.review.moves[1].classification).toBe('blunder');
  });

  it('calibrates accuracy, performance rating, and exports valid Markdown', () => {
    const review = assembleGameReview({
      id: '2000-E-999001',
      locale: 'en',
      modelUsed: 'qwen2.5-coder:7b',
      providerUsed: 'ollama',
      problem,
      submission,
      llmReview: {
        headline: 'Crisp greedy execution',
        overallSummary: 'Optimal complexity with clean code.',
        yourTimeComplexity: 'O(NM log(NM))',
        yourSpaceComplexity: 'O(NM)',
        optimalTimeComplexity: 'O(NM log(NM))',
        optimalSpaceComplexity: 'O(NM)',
        moves: [
          {
            title: 'Fast I/O',
            startLine: 1,
            endLine: 5,
            classification: 'book',
            coachComment: 'Standard CP setup.',
          },
          {
            title: 'Cell contribution count',
            startLine: 6,
            endLine: 18,
            classification: 'brilliant',
            coachComment: 'Clean closed-form window overlap count.',
          },
          {
            title: 'Greedy pairing',
            startLine: 19,
            endLine: 30,
            classification: 'best',
            coachComment: 'Sorting both arrays descending maximizes sum.',
          },
        ],
        habitsDetected: ['Clean greedy modeling'],
      },
      staticFindings: [],
      journey: [
        {
          submissionId: 999001,
          attemptNumber: 1,
          verdict: 'OK',
          passedTestCount: 30,
          timeConsumedMillis: 150,
          memoryConsumedBytes: 12 * 1024 * 1024,
          creationTimeSeconds: 1720000000,
          evalScore: 96,
        },
      ],
    });

    expect(review.accuracy).toBeGreaterThan(90);
    expect(review.performance.rating).toBeGreaterThanOrEqual(1500);
    expect(review.moveCounts.brilliant).toBe(1);
    expect(review.moveCounts.best).toBe(1);

    const accClean = computeAccuracyScore(review.moves, []);
    const accHacked = computeAccuracyScore(review.moves, [
      {
        ruleId: 'CF_UNORDERED_MAP_NO_HASH',
        severity: 'blunder',
        titleKey: 'umap',
        message: 'hackable',
        startLine: 10,
        endLine: 10,
        snippet: '',
        hackRisk: true,
      },
    ]);
    expect(accHacked).toBeLessThan(accClean);

    const perf1Shot = computePerformanceEstimate(1600, 92, 1);
    const perfMulti = computePerformanceEstimate(1600, 92, 5);
    expect(perf1Shot.rating).toBeGreaterThan(perfMulti.rating);

    const md = exportReviewToMarkdown(review);
    expect(md).toContain('2000E. Photoshoot for Gorillas');
    expect(md).toContain('BRILLIANT');
  });
});
