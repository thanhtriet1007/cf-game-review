import type {
  CodeforcesVerdict,
  ContestPhase,
  FairPlayVerdict,
  SubmissionSnapshot,
} from '@/types/review';

export function normalizeVerdict(raw: string | undefined | null): CodeforcesVerdict {
  if (!raw) return 'OTHER';
  const cleaned = raw.trim().toUpperCase();

  if (cleaned === 'OK' || cleaned === 'ACCEPTED' || cleaned.includes('HAPPY NEW YEAR')) {
    return 'OK';
  }
  if (cleaned.includes('PRETEST')) {
    return 'PRETESTS_PASSED';
  }
  if (cleaned === 'WRONG_ANSWER' || cleaned.startsWith('WRONG ANSWER')) {
    return 'WRONG_ANSWER';
  }
  if (cleaned === 'TIME_LIMIT_EXCEEDED' || cleaned.startsWith('TIME LIMIT')) {
    return 'TIME_LIMIT_EXCEEDED';
  }
  if (cleaned === 'MEMORY_LIMIT_EXCEEDED' || cleaned.startsWith('MEMORY LIMIT')) {
    return 'MEMORY_LIMIT_EXCEEDED';
  }
  if (cleaned === 'RUNTIME_ERROR' || cleaned.startsWith('RUNTIME ERROR')) {
    return 'RUNTIME_ERROR';
  }
  if (cleaned === 'COMPILATION_ERROR' || cleaned.startsWith('COMPILATION ERROR')) {
    return 'COMPILATION_ERROR';
  }
  if (cleaned === 'IDLENESS_LIMIT_EXCEEDED' || cleaned.startsWith('IDLENESS LIMIT')) {
    return 'IDLENESS_LIMIT_EXCEEDED';
  }
  if (cleaned === 'CHALLENGED' || cleaned.includes('HACKED')) {
    return 'CHALLENGED';
  }
  if (
    cleaned === 'TESTING' ||
    cleaned.startsWith('RUNNING') ||
    cleaned.startsWith('IN QUEUE')
  ) {
    return 'TESTING';
  }
  if (cleaned === 'PARTIAL' || cleaned.startsWith('PARTIAL')) {
    return 'PARTIAL';
  }
  if (cleaned === 'SKIPPED') {
    return 'SKIPPED';
  }
  return 'OTHER';
}

export function isContestLockedPhase(phase: ContestPhase | undefined): boolean {
  return (
    phase === 'CODING' ||
    phase === 'PENDING_SYSTEM_TEST' ||
    phase === 'SYSTEM_TEST'
  );
}

export interface FairPlayInput {
  submission: SubmissionSnapshot;
  loggedInHandle: string | null;
  contestPhase: ContestPhase;
  requireOwnSubmission?: boolean;
}

/**
 * Strict Zero-Hint & Fair-Play Gate:
 * 1. Never unlocks on non-OK verdicts (WA/TLE/RE/CE/Hacked/Testing).
 * 2. Never unlocks on Pretests Passed.
 * 3. Hard-locked while a contest is active (CODING / PENDING_SYSTEM_TEST / SYSTEM_TEST).
 * 4. Requires user to be logged in & reviewing their own AC submission (by default).
 * 5. Requires source code to be present.
 */
export function evaluateFairPlay(input: FairPlayInput): FairPlayVerdict {
  const {
    submission,
    loggedInHandle,
    contestPhase,
    requireOwnSubmission = true,
  } = input;

  if (isContestLockedPhase(contestPhase)) {
    return {
      allowed: false,
      reasonCode: 'ACTIVE_CONTEST',
      contestPhase,
    };
  }

  const normalized =
    submission.verdict !== 'OTHER'
      ? submission.verdict
      : normalizeVerdict(submission.rawVerdictText);

  if (normalized === 'PRETESTS_PASSED') {
    return {
      allowed: false,
      reasonCode: 'PRETESTS_ONLY',
      contestPhase,
    };
  }

  if (normalized !== 'OK') {
    return {
      allowed: false,
      reasonCode: 'NOT_ACCEPTED',
      contestPhase,
    };
  }

  if (requireOwnSubmission) {
    if (!loggedInHandle || !loggedInHandle.trim()) {
      return {
        allowed: false,
        reasonCode: 'NOT_LOGGED_IN',
        contestPhase,
      };
    }
    if (
      submission.handle &&
      submission.handle.trim().toLowerCase() !== loggedInHandle.trim().toLowerCase()
    ) {
      return {
        allowed: false,
        reasonCode: 'NOT_OWN_SUBMISSION',
        contestPhase,
      };
    }
  }

  if (!submission.sourceCode || !submission.sourceCode.trim()) {
    return {
      allowed: false,
      reasonCode: 'NO_SOURCE_CODE',
      contestPhase,
    };
  }

  return {
    allowed: true,
    reasonCode: 'ALLOWED',
    contestPhase,
  };
}
