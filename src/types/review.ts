import { z } from 'zod';
import type { Locale } from './settings';

export const MOVE_CLASSIFICATIONS = [
  'brilliant',
  'great',
  'best',
  'book',
  'good',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
] as const;

export type MoveClassification = (typeof MOVE_CLASSIFICATIONS)[number];

export interface MoveBadgeMeta {
  id: MoveClassification;
  symbol: string;
  color: string;
  bgColor: string;
  weight: number;
  isKeyMoment: boolean;
}

export const MOVE_META: Record<MoveClassification, MoveBadgeMeta> = {
  brilliant: {
    id: 'brilliant',
    symbol: '!!',
    color: '#1baca6',
    bgColor: 'rgba(27, 172, 166, 0.16)',
    weight: 1.05,
    isKeyMoment: true,
  },
  great: {
    id: 'great',
    symbol: '!',
    color: '#5c8bb0',
    bgColor: 'rgba(92, 139, 176, 0.16)',
    weight: 1.0,
    isKeyMoment: true,
  },
  best: {
    id: 'best',
    symbol: '★',
    color: '#96bc4b',
    bgColor: 'rgba(150, 188, 75, 0.16)',
    weight: 0.98,
    isKeyMoment: false,
  },
  book: {
    id: 'book',
    symbol: '📖',
    color: '#a88865',
    bgColor: 'rgba(168, 136, 101, 0.16)',
    weight: 0.95,
    isKeyMoment: false,
  },
  good: {
    id: 'good',
    symbol: '✓',
    color: '#81b64c',
    bgColor: 'rgba(129, 182, 76, 0.14)',
    weight: 0.88,
    isKeyMoment: false,
  },
  inaccuracy: {
    id: 'inaccuracy',
    symbol: '?!',
    color: '#f7c631',
    bgColor: 'rgba(247, 198, 49, 0.16)',
    weight: 0.68,
    isKeyMoment: true,
  },
  mistake: {
    id: 'mistake',
    symbol: '?',
    color: '#e6912c',
    bgColor: 'rgba(230, 145, 44, 0.16)',
    weight: 0.45,
    isKeyMoment: true,
  },
  miss: {
    id: 'miss',
    symbol: '✕',
    color: '#ff7769',
    bgColor: 'rgba(255, 119, 105, 0.16)',
    weight: 0.4,
    isKeyMoment: true,
  },
  blunder: {
    id: 'blunder',
    symbol: '??',
    color: '#ca3431',
    bgColor: 'rgba(202, 52, 49, 0.18)',
    weight: 0.15,
    isKeyMoment: true,
  },
};

export type CodeforcesVerdict =
  | 'OK'
  | 'WRONG_ANSWER'
  | 'TIME_LIMIT_EXCEEDED'
  | 'MEMORY_LIMIT_EXCEEDED'
  | 'RUNTIME_ERROR'
  | 'COMPILATION_ERROR'
  | 'IDLENESS_LIMIT_EXCEEDED'
  | 'CHALLENGED'
  | 'PRETESTS_PASSED'
  | 'TESTING'
  | 'PARTIAL'
  | 'SKIPPED'
  | 'OTHER';

export type ContestPhase =
  | 'BEFORE'
  | 'CODING'
  | 'PENDING_SYSTEM_TEST'
  | 'SYSTEM_TEST'
  | 'FINISHED'
  | 'UNKNOWN';

export interface ProblemMetadata {
  contestId: number;
  index: string;
  name: string;
  rating?: number;
  tags: string[];
  timeLimitMs?: number;
  memoryLimitMb?: number;
  statementSummary?: string;
  isGym?: boolean;
}

export interface SubmissionSnapshot {
  submissionId: number;
  contestId: number;
  problemIndex: string;
  handle: string;
  language: string;
  verdict: CodeforcesVerdict;
  rawVerdictText: string;
  passedTestCount: number;
  timeConsumedMillis: number;
  memoryConsumedBytes: number;
  creationTimeSeconds: number;
  participantType?: string;
  sourceCode?: string;
  isGym?: boolean;
}

export interface JourneyStep {
  submissionId: number;
  attemptNumber: number;
  verdict: CodeforcesVerdict;
  passedTestCount: number;
  timeConsumedMillis: number;
  memoryConsumedBytes: number;
  creationTimeSeconds: number;
  /** Eval bar score in [-100, +100] */
  evalScore: number;
  diffFromPrevious?: string;
  classification?: MoveClassification;
  coachNote?: string;
}

export interface StaticFinding {
  ruleId: string;
  severity: 'blunder' | 'mistake' | 'inaccuracy';
  titleKey: string;
  message: string;
  startLine: number;
  endLine: number;
  snippet: string;
  hackRisk: boolean;
}

export interface CodeBlockSegment {
  id: string;
  label: string;
  startLine: number;
  endLine: number;
  code: string;
}

export interface CodeMoveReview {
  id: string;
  title: string;
  startLine: number;
  endLine: number;
  classification: MoveClassification;
  coachComment: string;
  bestLineTitle?: string;
  bestLineCode?: string;
  bestLineExplanation?: string;
  yourComplexity?: string;
  optimalComplexity?: string;
  fromStaticRule?: string;
}

export interface AntiHackItem {
  ruleId: string;
  riskLevel: 'high' | 'medium' | 'low';
  title: string;
  explanation: string;
  fixSuggestion: string;
  startLine: number;
  endLine: number;
}

export interface PerformanceEstimate {
  rating: number;
  rankTitle: string;
  rankColor: string;
}

export interface GameReviewResult {
  id: string; // `${contestId}-${problemIndex}-${submissionId}`
  createdAt: number;
  locale: Locale;
  modelUsed: string;
  providerUsed: string;
  problem: ProblemMetadata;
  submission: SubmissionSnapshot;
  accuracy: number; // 0..100
  performance: PerformanceEstimate;
  headline: string;
  overallSummary: string;
  yourTimeComplexity: string;
  yourSpaceComplexity: string;
  optimalTimeComplexity: string;
  optimalSpaceComplexity: string;
  moves: CodeMoveReview[];
  moveCounts: Record<MoveClassification, number>;
  journey: JourneyStep[];
  journeySummary?: string;
  antiHackFindings: AntiHackItem[];
  habitsDetected: string[];
  rawThinking?: string;
}

export const LlmMoveSchema = z.object({
  title: z.string().min(1),
  startLine: z.number().int().min(1),
  endLine: z.number().int().min(1),
  classification: z.enum(MOVE_CLASSIFICATIONS),
  coachComment: z.string().min(1),
  bestLineTitle: z.string().optional(),
  bestLineCode: z.string().optional(),
  bestLineExplanation: z.string().optional(),
});

export const LlmJourneyNoteSchema = z.object({
  submissionId: z.number().int(),
  classification: z.enum(MOVE_CLASSIFICATIONS).optional(),
  coachNote: z.string().min(1),
});

export const LlmReviewResponseSchema = z.object({
  headline: z.string().min(1),
  overallSummary: z.string().min(1),
  yourTimeComplexity: z.string().default('Unknown'),
  yourSpaceComplexity: z.string().default('Unknown'),
  optimalTimeComplexity: z.string().default('Unknown'),
  optimalSpaceComplexity: z.string().default('Unknown'),
  moves: z.array(LlmMoveSchema).min(1),
  journeySummary: z.string().optional(),
  journeyNotes: z.array(LlmJourneyNoteSchema).optional(),
  habitsDetected: z.array(z.string()).optional(),
});

export type LlmReviewResponse = z.infer<typeof LlmReviewResponseSchema>;

export interface FairPlayVerdict {
  allowed: boolean;
  reasonCode:
    | 'ALLOWED'
    | 'NOT_ACCEPTED'
    | 'PRETESTS_ONLY'
    | 'ACTIVE_CONTEST'
    | 'NOT_LOGGED_IN'
    | 'NOT_OWN_SUBMISSION'
    | 'NO_SOURCE_CODE';
  contestPhase?: ContestPhase;
}

export type ReviewStage =
  | 'idle'
  | 'fairplay_check'
  | 'collecting_journey'
  | 'static_analysis'
  | 'llm_thinking'
  | 'calibrating'
  | 'done'
  | 'error';

export interface ReviewProgressEvent {
  reviewKey: string;
  stage: ReviewStage;
  progress: number; // 0..100
  detail?: string;
  streamPreview?: string;
}
