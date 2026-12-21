import { describe, expect, it } from 'vitest';
import { computeInsights } from '@/core/storage/reviewsDb';
import { assembleGameReview } from '@/core/scoring/calibrator';
import type { GameReviewResult } from '@/types/review';

function buildMockReview(
  id: string,
  rating: number,
  tags: string[],
  attempts: number,
  withHackRisk: boolean,
  createdAt: number,
): GameReviewResult {
  const review = assembleGameReview({
    id,
    locale: 'vi',
    modelUsed: 'qwen2.5-coder:7b',
    providerUsed: 'ollama',
    problem: {
      contestId: 2010,
      index: 'C',
      name: `Problem ${id}`,
      rating,
      tags,
    },
    submission: {
      submissionId: Number(id.replace(/\D/g, '')) || 1,
      contestId: 2010,
      problemIndex: 'C',
      handle: 'trie',
      language: 'GNU C++20',
      verdict: 'OK',
      rawVerdictText: 'Accepted',
      passedTestCount: 40,
      timeConsumedMillis: 90,
      memoryConsumedBytes: 6 * 1024 * 1024,
      creationTimeSeconds: Math.floor(createdAt / 1000),
      sourceCode: 'int main(){}',
    },
    llmReview: {
      headline: 'Solid solve',
      overallSummary: 'Nice work.',
      yourTimeComplexity: 'O(N)',
      yourSpaceComplexity: 'O(N)',
      optimalTimeComplexity: 'O(N)',
      optimalSpaceComplexity: 'O(N)',
      moves: [
        {
          title: 'Core logic',
          startLine: 1,
          endLine: 1,
          classification: withHackRisk ? 'blunder' : 'best',
          coachComment: 'Evaluated.',
        },
      ],
      habitsDetected: ['Fast I/O discipline'],
    },
    staticFindings: withHackRisk
      ? [
          {
            ruleId: 'CF_UNORDERED_MAP_NO_HASH',
            severity: 'blunder',
            titleKey: 'unordered_map without custom hash',
            message: 'Hackable.',
            startLine: 1,
            endLine: 1,
            snippet: 'unordered_map<int,int> m;',
            hackRisk: true,
          },
        ]
      : [],
    journey: Array.from({ length: attempts }, (_, idx) => ({
      submissionId: idx + 1,
      attemptNumber: idx + 1,
      verdict: idx === attempts - 1 ? 'OK' : 'WRONG_ANSWER',
      passedTestCount: 10,
      timeConsumedMillis: 90,
      memoryConsumedBytes: 1024,
      creationTimeSeconds: Math.floor(createdAt / 1000) + idx,
      evalScore: idx === attempts - 1 ? 96 : -30,
    })),
  });
  return { ...review, createdAt };
}

describe('Personal Insights Aggregation', () => {
  it('computes KPIs, move distribution, habits, anti-hack tracking, and tag stats', () => {
    const r1 = buildMockReview('1', 1600, ['dp', 'greedy'], 1, false, 1000);
    const r2 = buildMockReview('2', 1800, ['dp', 'graphs'], 3, true, 2000);

    const summary = computeInsights([r1, r2]);
    expect(summary.totalReviewed).toBe(2);
    expect(summary.cleanAcRate).toBe(50);
    expect(summary.moveDistribution.best).toBe(1);
    expect(summary.moveDistribution.blunder).toBe(1);
    expect(summary.topHabits.some((h) => h.habit === 'Fast I/O discipline' && h.count === 2)).toBe(true);
    expect(
      summary.topHabits.some((h) => h.habit.includes('unordered_map without custom hash')),
    ).toBe(true);

    const dpStat = summary.tagStats.find((t) => t.tag === 'dp');
    expect(dpStat?.count).toBe(2);
    expect(summary.accuracyTrend).toHaveLength(2);
    expect(summary.accuracyTrend[0].id).toBe('1');
  });
});
