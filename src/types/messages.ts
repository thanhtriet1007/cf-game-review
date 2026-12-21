import type {
  ContestPhase,
  GameReviewResult,
  JourneyStep,
  ProblemMetadata,
  ReviewProgressEvent,
  StaticFinding,
  SubmissionSnapshot,
} from './review';
import type { EngineHealthResult, ExtensionSettings } from './settings';

export type RuntimeMessage =
  | { type: 'GET_SETTINGS' }
  | { type: 'SAVE_SETTINGS'; settings: ExtensionSettings }
  | { type: 'TEST_ENGINE_CONNECTION'; settings?: Partial<ExtensionSettings> }
  | { type: 'GET_CONTEST_PHASE'; contestId: number; isGym?: boolean }
  | {
      type: 'GET_USER_CONTEST_SUBMISSIONS';
      contestId: number;
      handle: string;
      problemIndex: string;
      isGym?: boolean;
    }
  | { type: 'GET_PROBLEM_METADATA'; contestId: number; problemIndex: string }
  | {
      type: 'RUN_LOCAL_AI_REVIEW';
      reviewKey: string;
      problem: ProblemMetadata;
      submission: SubmissionSnapshot;
      numberedCode: string;
      strippedBoilerplateNotice?: string;
      staticFindings: StaticFinding[];
      journey: JourneyStep[];
      forceRefresh?: boolean;
    }
  | { type: 'GET_CACHED_REVIEW'; reviewKey: string }
  | { type: 'LIST_ALL_REVIEWS' }
  | { type: 'DELETE_REVIEW'; reviewKey: string }
  | { type: 'OPEN_OPTIONS_PAGE'; hash?: string };

export type RuntimeResponse<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string; errorCode?: string };

export interface RunReviewPayload {
  review: GameReviewResult;
}

export interface ContestPhasePayload {
  contestId: number;
  phase: ContestPhase;
}

export type BroadcastEvent =
  | { type: 'REVIEW_PROGRESS'; payload: ReviewProgressEvent }
  | { type: 'SETTINGS_UPDATED'; payload: ExtensionSettings };

export type HealthResponse = RuntimeResponse<EngineHealthResult>;
