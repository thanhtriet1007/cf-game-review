import { describe, expect, it } from 'vitest';
import { evaluateFairPlay, normalizeVerdict } from '@/core/fairplay/guard';
import type { SubmissionSnapshot } from '@/types/review';

function makeSubmission(
  overrides: Partial<SubmissionSnapshot> = {},
): SubmissionSnapshot {
  return {
    submissionId: 123456789,
    contestId: 1950,
    problemIndex: 'C',
    handle: 'trie_cp',
    language: 'GNU C++20 (64)',
    verdict: 'OK',
    rawVerdictText: 'Accepted',
    passedTestCount: 42,
    timeConsumedMillis: 78,
    memoryConsumedBytes: 4 * 1024 * 1024,
    creationTimeSeconds: 1710000000,
    sourceCode: '#include <bits/stdc++.h>\nint main(){return 0;}',
    ...overrides,
  };
}

describe('Fair-Play Guard (Zero-Hint & Post-AC Only)', () => {
  it('normalizes Accepted and Happy New Year! as OK', () => {
    expect(normalizeVerdict('Accepted')).toBe('OK');
    expect(normalizeVerdict('OK')).toBe('OK');
    expect(normalizeVerdict('Happy New Year!')).toBe('OK');
    expect(normalizeVerdict('Pretests passed')).toBe('PRETESTS_PASSED');
    expect(normalizeVerdict('Wrong answer on test 7')).toBe('WRONG_ANSWER');
    expect(normalizeVerdict('Hacked')).toBe('CHALLENGED');
  });

  it('allows own Accepted submission in a finished contest', () => {
    const res = evaluateFairPlay({
      submission: makeSubmission(),
      loggedInHandle: 'trie_cp',
      contestPhase: 'FINISHED',
    });
    expect(res.allowed).toBe(true);
    expect(res.reasonCode).toBe('ALLOWED');
  });

  it('hard-locks review during active CODING / SYSTEM_TEST contest phases', () => {
    for (const phase of ['CODING', 'PENDING_SYSTEM_TEST', 'SYSTEM_TEST'] as const) {
      const res = evaluateFairPlay({
        submission: makeSubmission(),
        loggedInHandle: 'trie_cp',
        contestPhase: phase,
      });
      expect(res.allowed).toBe(false);
      expect(res.reasonCode).toBe('ACTIVE_CONTEST');
    }
  });

  it('blocks Pretests Passed submissions', () => {
    const res = evaluateFairPlay({
      submission: makeSubmission({
        verdict: 'PRETESTS_PASSED',
        rawVerdictText: 'Pretests passed',
      }),
      loggedInHandle: 'trie_cp',
      contestPhase: 'FINISHED',
    });
    expect(res.allowed).toBe(false);
    expect(res.reasonCode).toBe('PRETESTS_ONLY');
  });

  it('blocks WA / TLE / RE / Hacked submissions (never gives hints)', () => {
    for (const verdict of [
      'WRONG_ANSWER',
      'TIME_LIMIT_EXCEEDED',
      'RUNTIME_ERROR',
      'CHALLENGED',
    ] as const) {
      const res = evaluateFairPlay({
        submission: makeSubmission({ verdict, rawVerdictText: verdict }),
        loggedInHandle: 'trie_cp',
        contestPhase: 'FINISHED',
      });
      expect(res.allowed).toBe(false);
      expect(res.reasonCode).toBe('NOT_ACCEPTED');
    }
  });

  it('blocks reviewing another user submission or when logged out', () => {
    const otherUser = evaluateFairPlay({
      submission: makeSubmission({ handle: 'tourist' }),
      loggedInHandle: 'trie_cp',
      contestPhase: 'FINISHED',
    });
    expect(otherUser.allowed).toBe(false);
    expect(otherUser.reasonCode).toBe('NOT_OWN_SUBMISSION');

    const loggedOut = evaluateFairPlay({
      submission: makeSubmission(),
      loggedInHandle: null,
      contestPhase: 'FINISHED',
    });
    expect(loggedOut.allowed).toBe(false);
    expect(loggedOut.reasonCode).toBe('NOT_LOGGED_IN');
  });
});
