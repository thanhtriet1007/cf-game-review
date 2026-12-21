import { normalizeVerdict } from '@/core/fairplay/guard';
import type {
  ContestPhase,
  ProblemMetadata,
  SubmissionSnapshot,
} from '@/types/review';

const CF_API_BASE = 'https://codeforces.com/api';

interface CfApiEnvelope<T> {
  status: 'OK' | 'FAILED';
  comment?: string;
  result?: T;
}

interface CfContestListItem {
  id: number;
  name: string;
  phase: ContestPhase;
}

interface CfProblemApiItem {
  contestId?: number;
  index: string;
  name: string;
  rating?: number;
  tags?: string[];
}

interface CfSubmissionApiItem {
  id: number;
  contestId?: number;
  creationTimeSeconds: number;
  problem: CfProblemApiItem;
  author: {
    members: Array<{ handle: string }>;
    participantType?: string;
  };
  programmingLanguage: string;
  verdict?: string;
  passedTestCount: number;
  timeConsumedMillis: number;
  memoryConsumedBytes: number;
}

const CONTEST_CACHE_TTL_MS = 5 * 60 * 1000;
let contestPhaseCache: { fetchedAt: number; map: Map<number, ContestPhase> } | null =
  null;
let gymPhaseCache: { fetchedAt: number; map: Map<number, ContestPhase> } | null = null;

async function fetchCfApi<T>(path: string, timeoutMs = 10000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${CF_API_BASE}${path}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Codeforces API HTTP ${res.status}`);
    }
    const data = (await res.json()) as CfApiEnvelope<T>;
    if (data.status !== 'OK' || data.result === undefined) {
      throw new Error(data.comment ?? 'Codeforces API returned FAILED');
    }
    return data.result;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchContestPhase(
  contestId: number,
  isGym = false,
): Promise<ContestPhase> {
  const now = Date.now();
  const cache = isGym ? gymPhaseCache : contestPhaseCache;
  if (cache && now - cache.fetchedAt < CONTEST_CACHE_TTL_MS) {
    return cache.map.get(contestId) ?? 'UNKNOWN';
  }

  try {
    const list = await fetchCfApi<CfContestListItem[]>(
      `/contest.list?gym=${isGym ? 'true' : 'false'}`,
      12000,
    );
    const map = new Map<number, ContestPhase>();
    for (const c of list) {
      map.set(c.id, c.phase ?? 'UNKNOWN');
    }
    if (isGym) {
      gymPhaseCache = { fetchedAt: now, map };
    } else {
      contestPhaseCache = { fetchedAt: now, map };
    }
    return map.get(contestId) ?? 'UNKNOWN';
  } catch {
    // If contest.list fails (e.g., CF busy), fail safe on live check:
    // Gym contests are almost always finished; regular contests return UNKNOWN.
    return isGym ? 'FINISHED' : 'UNKNOWN';
  }
}

export async function fetchProblemMetadataFromApi(
  contestId: number,
  problemIndex: string,
): Promise<ProblemMetadata | null> {
  try {
    const res = await fetchCfApi<{
      contest: { id: number; name: string };
      problems: CfProblemApiItem[];
    }>(`/contest.standings?contestId=${contestId}&from=1&count=1`, 10000);

    const target = res.problems.find(
      (p) => p.index.toUpperCase() === problemIndex.toUpperCase(),
    );
    if (!target) return null;

    return {
      contestId,
      index: target.index.toUpperCase(),
      name: target.name,
      rating: target.rating,
      tags: target.tags ?? [],
    };
  } catch {
    return null;
  }
}

function mapApiSubmission(
  s: CfSubmissionApiItem,
  fallbackContestId: number,
  isGym: boolean,
): SubmissionSnapshot {
  const rawVerdict = s.verdict ?? 'OTHER';
  return {
    submissionId: s.id,
    contestId: s.contestId ?? fallbackContestId,
    problemIndex: s.problem.index.toUpperCase(),
    handle: s.author.members[0]?.handle ?? '',
    language: s.programmingLanguage,
    verdict: normalizeVerdict(rawVerdict),
    rawVerdictText: rawVerdict,
    passedTestCount: s.passedTestCount ?? 0,
    timeConsumedMillis: s.timeConsumedMillis ?? 0,
    memoryConsumedBytes: s.memoryConsumedBytes ?? 0,
    creationTimeSeconds: s.creationTimeSeconds ?? 0,
    participantType: s.author.participantType,
    isGym,
  };
}

export async function fetchUserProblemSubmissions(
  contestId: number,
  handle: string,
  problemIndex: string,
  isGym = false,
): Promise<SubmissionSnapshot[]> {
  const upperIdx = problemIndex.toUpperCase();

  try {
    const list = await fetchCfApi<CfSubmissionApiItem[]>(
      `/contest.status?contestId=${contestId}&handle=${encodeURIComponent(handle)}`,
      12000,
    );
    return list
      .filter((s) => s.problem.index.toUpperCase() === upperIdx)
      .map((s) => mapApiSubmission(s, contestId, isGym))
      .sort((a, b) => a.creationTimeSeconds - b.creationTimeSeconds || a.submissionId - b.submissionId);
  } catch {
    // Fallback to user.status recent submissions
    try {
      const list = await fetchCfApi<CfSubmissionApiItem[]>(
        `/user.status?handle=${encodeURIComponent(handle)}&from=1&count=150`,
        12000,
      );
      return list
        .filter(
          (s) =>
            s.contestId === contestId &&
            s.problem.index.toUpperCase() === upperIdx,
        )
        .map((s) => mapApiSubmission(s, contestId, isGym))
        .sort((a, b) => a.creationTimeSeconds - b.creationTimeSeconds || a.submissionId - b.submissionId);
    } catch {
      return [];
    }
  }
}
