import { describe, expect, it } from 'vitest';
import {
  classifyCodeforcesUrl,
  parseProblemHtml,
} from '@/core/codeforces/dom';
import {
  buildCompactDiff,
  computeBaselineEvalScore,
  selectJourneyMilestones,
} from '@/core/codeforces/journey';
import type { SubmissionSnapshot } from '@/types/review';

describe('Codeforces URL Classification, DOM & Journey Builder', () => {
  it('recognizes submission and status pages while keeping problem statements strictly ignored', () => {
    expect(
      classifyCodeforcesUrl('https://codeforces.com/contest/1985/submission/265432100'),
    ).toEqual({
      kind: 'submission',
      contestId: 1985,
      submissionId: 265432100,
      isGym: false,
    });

    expect(
      classifyCodeforcesUrl('https://codeforces.com/problemset/submission/1985/265432100'),
    ).toEqual({
      kind: 'submission',
      contestId: 1985,
      submissionId: 265432100,
      isGym: false,
    });

    expect(
      classifyCodeforcesUrl('https://codeforces.com/gym/104500/submission/200123456'),
    ).toEqual({
      kind: 'submission',
      contestId: 104500,
      submissionId: 200123456,
      isGym: true,
    });

    expect(
      classifyCodeforcesUrl('https://codeforces.com/submissions/trie_cp'),
    ).toEqual({
      kind: 'status',
      handle: 'trie_cp',
    });

    // Zero-hint rule: problem statements must return 'other'
    expect(
      classifyCodeforcesUrl('https://codeforces.com/contest/1985/problem/D'),
    ).toEqual({ kind: 'other' });
    expect(
      classifyCodeforcesUrl('https://codeforces.com/problemset/problem/1985/D'),
    ).toEqual({ kind: 'other' });
  });

  it('parses problem statement time & memory limits from HTML', () => {
    const html = `
      <div class="problem-statement">
        <div class="header">
          <div class="title">D. Manhattan Circle</div>
          <div class="time-limit"><div class="property-title">time limit per test</div>2.5 seconds</div>
          <div class="memory-limit"><div class="property-title">memory limit per test</div>256 megabytes</div>
        </div>
        <div><p>Given an n by m grid find the center.</p></div>
        <div class="sample-tests">ignored sample</div>
      </div>
    `;
    const meta = parseProblemHtml(html, {
      contestId: 1985,
      index: 'D',
      name: '',
      tags: [],
    });
    expect(meta.name).toBe('Manhattan Circle');
    expect(meta.timeLimitMs).toBe(2500);
    expect(meta.memoryLimitMb).toBe(256);
    expect(meta.statementSummary).toContain('Given an n by m grid');
    expect(meta.statementSummary).not.toContain('ignored sample');
  });

  it('selects capped chronological milestones ending at target AC and builds compact diff', () => {
    const subs: SubmissionSnapshot[] = Array.from({ length: 10 }, (_, i) => ({
      submissionId: 100 + i,
      contestId: 1985,
      problemIndex: 'D',
      handle: 'trie',
      language: 'GNU C++20',
      verdict: i === 9 ? 'OK' : i === 4 ? 'TIME_LIMIT_EXCEEDED' : 'WRONG_ANSWER',
      rawVerdictText: i === 9 ? 'Accepted' : 'WA',
      passedTestCount: i * 3,
      timeConsumedMillis: 100,
      memoryConsumedBytes: 1024,
      creationTimeSeconds: 1000 + i * 60,
    }));

    const picked = selectJourneyMilestones(subs, 109, 5);
    expect(picked.length).toBe(5);
    expect(picked[0].submissionId).toBe(100); // first attempt
    expect(picked[picked.length - 1].submissionId).toBe(109); // final AC
    expect(picked[picked.length - 2].submissionId).toBe(108); // attempt before AC
    expect(picked.some((s) => s.submissionId === 104)).toBe(true); // TLE transition

    expect(computeBaselineEvalScore('OK', 50, 100, 2000)).toBeGreaterThan(80);
    expect(computeBaselineEvalScore('WRONG_ANSWER', 2, 100, 2000)).toBeLessThan(0);

    const diff = buildCompactDiff('int a = 1;\nreturn a;', 'long long a = 1;\nreturn a;', 'sub1', 'sub2');
    expect(diff).toContain('-int a = 1;');
    expect(diff).toContain('+long long a = 1;');
  });
});
