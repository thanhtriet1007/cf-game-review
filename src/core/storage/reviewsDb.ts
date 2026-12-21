import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  MOVE_CLASSIFICATIONS,
  type GameReviewResult,
  type MoveClassification,
  type ProblemMetadata,
} from '@/types/review';

interface CachedSourceRecord {
  submissionId: number;
  contestId: number;
  sourceCode: string;
  fetchedAt: number;
}

interface CachedProblemRecord {
  key: string; // `${contestId}-${problemIndex}`
  metadata: ProblemMetadata;
  fetchedAt: number;
}

interface CfReviewDbSchema extends DBSchema {
  reviews: {
    key: string;
    value: GameReviewResult;
    indexes: {
      'by-createdAt': number;
      'by-problem': string;
    };
  };
  submissionSources: {
    key: number;
    value: CachedSourceRecord;
  };
  problems: {
    key: string;
    value: CachedProblemRecord;
  };
}

const DB_NAME = 'cf-game-review-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<CfReviewDbSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<CfReviewDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<CfReviewDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('reviews')) {
          const store = db.createObjectStore('reviews', { keyPath: 'id' });
          store.createIndex('by-createdAt', 'createdAt');
          store.createIndex('by-problem', ['problem.contestId', 'problem.index']);
        }
        if (!db.objectStoreNames.contains('submissionSources')) {
          db.createObjectStore('submissionSources', { keyPath: 'submissionId' });
        }
        if (!db.objectStoreNames.contains('problems')) {
          db.createObjectStore('problems', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export function buildReviewKey(
  contestId: number,
  problemIndex: string,
  submissionId: number,
): string {
  return `${contestId}-${problemIndex.toUpperCase()}-${submissionId}`;
}

export async function saveReview(review: GameReviewResult): Promise<void> {
  const db = await getDb();
  await db.put('reviews', review);
}

export async function getReview(reviewKey: string): Promise<GameReviewResult | undefined> {
  const db = await getDb();
  return db.get('reviews', reviewKey);
}

export async function listAllReviews(): Promise<GameReviewResult[]> {
  const db = await getDb();
  const all = await db.getAll('reviews');
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteReview(reviewKey: string): Promise<void> {
  const db = await getDb();
  await db.delete('reviews', reviewKey);
}

export async function getCachedSubmissionSource(
  submissionId: number,
): Promise<string | undefined> {
  try {
    const db = await getDb();
    const rec = await db.get('submissionSources', submissionId);
    return rec?.sourceCode;
  } catch {
    return undefined;
  }
}

export async function setCachedSubmissionSource(
  submissionId: number,
  contestId: number,
  sourceCode: string,
): Promise<void> {
  try {
    const db = await getDb();
    await db.put('submissionSources', {
      submissionId,
      contestId,
      sourceCode,
      fetchedAt: Date.now(),
    });
  } catch {
    // Non-fatal cache write failure
  }
}

export async function getCachedProblem(
  contestId: number,
  problemIndex: string,
): Promise<ProblemMetadata | undefined> {
  try {
    const db = await getDb();
    const key = `${contestId}-${problemIndex.toUpperCase()}`;
    const rec = await db.get('problems', key);
    if (!rec) return undefined;
    // Refresh after 7 days
    if (Date.now() - rec.fetchedAt > 7 * 24 * 60 * 60 * 1000) return undefined;
    return rec.metadata;
  } catch {
    return undefined;
  }
}

export async function setCachedProblem(metadata: ProblemMetadata): Promise<void> {
  try {
    const db = await getDb();
    const key = `${metadata.contestId}-${metadata.index.toUpperCase()}`;
    await db.put('problems', {
      key,
      metadata,
      fetchedAt: Date.now(),
    });
  } catch {
    // Non-fatal
  }
}

export interface TagPerformanceStat {
  tag: string;
  count: number;
  avgAccuracy: number;
}

export interface HabitFrequencyStat {
  habit: string;
  count: number;
}

export interface InsightsSummary {
  totalReviewed: number;
  avgAccuracy: number;
  avgPerformance: number;
  cleanAcRate: number;
  moveDistribution: Record<MoveClassification, number>;
  topHabits: HabitFrequencyStat[];
  tagStats: TagPerformanceStat[];
  accuracyTrend: Array<{
    id: string;
    label: string;
    accuracy: number;
    rating: number;
    createdAt: number;
  }>;
}

export function computeInsights(reviews: GameReviewResult[]): InsightsSummary {
  const moveDistribution = Object.fromEntries(
    MOVE_CLASSIFICATIONS.map((k) => [k, 0]),
  ) as Record<MoveClassification, number>;

  if (reviews.length === 0) {
    return {
      totalReviewed: 0,
      avgAccuracy: 0,
      avgPerformance: 0,
      cleanAcRate: 0,
      moveDistribution,
      topHabits: [],
      tagStats: [],
      accuracyTrend: [],
    };
  }

  let accSum = 0;
  let perfSum = 0;
  let cleanAcCount = 0;
  const habitMap = new Map<string, number>();
  const tagMap = new Map<string, { count: number; accSum: number }>();

  for (const r of reviews) {
    accSum += r.accuracy;
    perfSum += r.performance.rating;
    if (r.journey.length <= 1) {
      cleanAcCount += 1;
    }

    for (const k of MOVE_CLASSIFICATIONS) {
      moveDistribution[k] += r.moveCounts[k] ?? 0;
    }

    for (const h of r.habitsDetected) {
      const normalized = h.trim();
      if (!normalized) continue;
      habitMap.set(normalized, (habitMap.get(normalized) ?? 0) + 1);
    }

    for (const ah of r.antiHackFindings) {
      const label = `Anti-Hack: ${ah.title}`;
      habitMap.set(label, (habitMap.get(label) ?? 0) + 1);
    }

    for (const tag of r.problem.tags) {
      const cur = tagMap.get(tag) ?? { count: 0, accSum: 0 };
      cur.count += 1;
      cur.accSum += r.accuracy;
      tagMap.set(tag, cur);
    }
  }

  const topHabits: HabitFrequencyStat[] = [...habitMap.entries()]
    .map(([habit, count]) => ({ habit, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const tagStats: TagPerformanceStat[] = [...tagMap.entries()]
    .map(([tag, { count, accSum: sum }]) => ({
      tag,
      count,
      avgAccuracy: Math.round((sum / count) * 10) / 10,
    }))
    .sort((a, b) => b.count - a.count || b.avgAccuracy - a.avgAccuracy)
    .slice(0, 12);

  const chronological = [...reviews].sort((a, b) => a.createdAt - b.createdAt);
  const accuracyTrend = chronological.slice(-20).map((r) => ({
    id: r.id,
    label: `${r.problem.contestId}${r.problem.index}`,
    accuracy: r.accuracy,
    rating: r.performance.rating,
    createdAt: r.createdAt,
  }));

  return {
    totalReviewed: reviews.length,
    avgAccuracy: Math.round((accSum / reviews.length) * 10) / 10,
    avgPerformance: Math.round(perfSum / reviews.length),
    cleanAcRate: Math.round((cleanAcCount / reviews.length) * 100),
    moveDistribution,
    topHabits,
    tagStats,
    accuracyTrend,
  };
}
