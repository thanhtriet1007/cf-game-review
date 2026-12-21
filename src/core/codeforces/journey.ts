import { createTwoFilesPatch } from 'diff';
import type {
  CodeforcesVerdict,
  JourneyStep,
  SubmissionSnapshot,
} from '@/types/review';
import {
  getCachedSubmissionSource,
  setCachedSubmissionSource,
} from '@/core/storage/reviewsDb';
import { extractSourceCodeFromHtml } from './dom';

export function computeBaselineEvalScore(
  verdict: CodeforcesVerdict,
  passedTestCount: number,
  timeConsumedMillis: number,
  timeLimitMs?: number,
): number {
  switch (verdict) {
    case 'OK': {
      if (timeLimitMs && timeLimitMs > 0) {
        const ratio = timeConsumedMillis / timeLimitMs;
        if (ratio > 0.85) return 72;
        if (ratio > 0.65) return 84;
      }
      return 96;
    }
    case 'COMPILATION_ERROR':
      return -85;
    case 'RUNTIME_ERROR':
      return Math.min(-25, -70 + passedTestCount * 2);
    case 'WRONG_ANSWER':
      return Math.min(20, -55 + Math.round(passedTestCount * 3.5));
    case 'TIME_LIMIT_EXCEEDED':
      return Math.min(35, -30 + Math.round(passedTestCount * 2.5));
    case 'MEMORY_LIMIT_EXCEEDED':
      return Math.min(30, -35 + Math.round(passedTestCount * 2.5));
    case 'IDLENESS_LIMIT_EXCEEDED':
      return -45;
    case 'CHALLENGED':
      return -75;
    default:
      return -40;
  }
}

/**
 * Selects up to `maxSteps` key chronological attempts ending at `targetAcId`:
 * - Attempt #1 (opening approach)
 * - Verdict transitions & peak passedTestCount attempt
 * - Immediately preceding attempt before AC
 * - Final AC submission
 */
export function selectJourneyMilestones(
  allSubmissions: SubmissionSnapshot[],
  targetAcId: number,
  maxSteps = 6,
): SubmissionSnapshot[] {
  const chronological = [...allSubmissions].sort(
    (a, b) => a.creationTimeSeconds - b.creationTimeSeconds || a.submissionId - b.submissionId,
  );

  const acIdx = chronological.findIndex((s) => s.submissionId === targetAcId);
  const upToAc = acIdx >= 0 ? chronological.slice(0, acIdx + 1) : chronological;

  if (upToAc.length <= maxSteps) {
    return upToAc;
  }

  const picked = new Set<number>();
  picked.add(0); // first attempt
  picked.add(upToAc.length - 1); // target AC
  if (upToAc.length >= 2) {
    picked.add(upToAc.length - 2); // attempt right before AC
  }

  // Pick verdict transitions & best progress non-AC
  let bestNonAcIdx = -1;
  let bestTests = -1;
  for (let i = 1; i < upToAc.length - 1; i++) {
    if (upToAc[i].passedTestCount > bestTests) {
      bestTests = upToAc[i].passedTestCount;
      bestNonAcIdx = i;
    }
    if (picked.size < maxSteps && upToAc[i].verdict !== upToAc[i - 1].verdict) {
      picked.add(i);
    }
  }
  if (bestNonAcIdx >= 0 && picked.size < maxSteps) {
    picked.add(bestNonAcIdx);
  }

  // Fill evenly if still room
  for (let i = 1; i < upToAc.length - 1 && picked.size < maxSteps; i++) {
    picked.add(i);
  }

  return [...picked]
    .sort((a, b) => a - b)
    .slice(0, maxSteps)
    .map((idx) => upToAc[idx]);
}

export function buildCompactDiff(
  prevCode: string | undefined,
  nextCode: string | undefined,
  prevLabel: string,
  nextLabel: string,
  maxChars = 1400,
): string | undefined {
  if (!prevCode || !nextCode) return undefined;
  if (prevCode.trim() === nextCode.trim()) return '(No source code changes)';

  const patch = createTwoFilesPatch(
    prevLabel,
    nextLabel,
    prevCode,
    nextCode,
    '',
    '',
    { context: 2 },
  );

  // Strip verbose header lines (`===`, `---`, `+++`)
  const body = patch
    .split('\n')
    .filter((line) => !line.startsWith('===') && !line.startsWith('---') && !line.startsWith('+++'))
    .join('\n')
    .trim();

  if (body.length > maxChars) {
    return `${body.slice(0, maxChars)}\n... (diff truncated)`;
  }
  return body;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Politely fetches historical submission source codes on codeforces.com
 * (must run from content script with user's same-origin session).
 */
export async function buildSubmissionJourney(
  allSubmissions: SubmissionSnapshot[],
  currentAc: SubmissionSnapshot,
  timeLimitMs: number | undefined,
  maxSteps = 6,
): Promise<JourneyStep[]> {
  const merged = allSubmissions.some((s) => s.submissionId === currentAc.submissionId)
    ? allSubmissions.map((s) =>
        s.submissionId === currentAc.submissionId
          ? { ...s, sourceCode: currentAc.sourceCode }
          : s,
      )
    : [...allSubmissions, currentAc];

  const milestones = selectJourneyMilestones(merged, currentAc.submissionId, maxSteps);

  // Map attempt number in full chronological history
  const sortedFull = [...merged].sort(
    (a, b) => a.creationTimeSeconds - b.creationTimeSeconds || a.submissionId - b.submissionId,
  );
  const attemptNumberMap = new Map<number, number>();
  sortedFull.forEach((s, idx) => attemptNumberMap.set(s.submissionId, idx + 1));

  // Fetch source codes politely for milestones missing sourceCode
  const sources = new Map<number, string>();
  if (currentAc.sourceCode) {
    sources.set(currentAc.submissionId, currentAc.sourceCode);
    void setCachedSubmissionSource(
      currentAc.submissionId,
      currentAc.contestId,
      currentAc.sourceCode,
    );
  }

  let fetchedNetworkCount = 0;
  for (const sub of milestones) {
    if (sources.has(sub.submissionId)) continue;
    if (sub.sourceCode) {
      sources.set(sub.submissionId, sub.sourceCode);
      continue;
    }

    const cached = await getCachedSubmissionSource(sub.submissionId);
    if (cached) {
      sources.set(sub.submissionId, cached);
      continue;
    }

    // Polite throttling between same-origin CF fetches
    if (fetchedNetworkCount > 0) {
      await sleep(450);
    }
    try {
      const pathPrefix = sub.isGym ? 'gym' : 'contest';
      const url = `https://codeforces.com/${pathPrefix}/${sub.contestId}/submission/${sub.submissionId}`;
      const res = await fetch(url, { credentials: 'include' });
      fetchedNetworkCount += 1;
      if (res.ok) {
        const html = await res.text();
        const extracted = extractSourceCodeFromHtml(html);
        if (extracted) {
          sources.set(sub.submissionId, extracted);
          void setCachedSubmissionSource(sub.submissionId, sub.contestId, extracted);
        }
      }
    } catch {
      // Non-fatal: still include the journey milestone without diff
    }
  }

  const steps: JourneyStep[] = [];
  for (let i = 0; i < milestones.length; i++) {
    const cur = milestones[i];
    const prev = i > 0 ? milestones[i - 1] : undefined;
    const prevSource = prev ? sources.get(prev.submissionId) : undefined;
    const curSource = sources.get(cur.submissionId);

    steps.push({
      submissionId: cur.submissionId,
      attemptNumber: attemptNumberMap.get(cur.submissionId) ?? i + 1,
      verdict: cur.verdict,
      passedTestCount: cur.passedTestCount,
      timeConsumedMillis: cur.timeConsumedMillis,
      memoryConsumedBytes: cur.memoryConsumedBytes,
      creationTimeSeconds: cur.creationTimeSeconds,
      evalScore: computeBaselineEvalScore(
        cur.verdict,
        cur.passedTestCount,
        cur.timeConsumedMillis,
        timeLimitMs,
      ),
      diffFromPrevious:
        prev && prevSource && curSource
          ? buildCompactDiff(
              prevSource,
              curSource,
              `sub_${prev.submissionId}`,
              `sub_${cur.submissionId}`,
            )
          : undefined,
    });
  }

  return steps;
}
