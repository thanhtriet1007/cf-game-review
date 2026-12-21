import React, { useCallback, useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { defineContentScript } from 'wxt/sandbox';
import { createShadowRootUi } from 'wxt/client';
import '@/ui/styles/tailwind.css';

import {
  classifyCodeforcesUrl,
  extractLoggedInHandle,
  extractSubmissionFromDocument,
  parseProblemHtml,
} from '@/core/codeforces/dom';
import { buildSubmissionJourney } from '@/core/codeforces/journey';
import { evaluateFairPlay } from '@/core/fairplay/guard';
import { prepareNumberedCode } from '@/core/analyzer/boilerplate';
import { runStaticCpAnalysis } from '@/core/analyzer/staticAnalyzer';
import { getStrings } from '@/core/i18n';
import { buildReviewKey } from '@/core/storage/reviewsDb';
import { TriggerBar } from '@/ui/components/TriggerBar';
import { GameReviewOverlay } from '@/ui/components/GameReviewOverlay';
import type {
  BroadcastEvent,
  ContestPhasePayload,
  RuntimeMessage,
  RuntimeResponse,
  RunReviewPayload,
} from '@/types/messages';
import type {
  ContestPhase,
  FairPlayVerdict,
  GameReviewResult,
  ProblemMetadata,
  ReviewProgressEvent,
  SubmissionSnapshot,
} from '@/types/review';
import {
  DEFAULT_SETTINGS,
  type ExtensionSettings,
  type Locale,
} from '@/types/settings';

function sendRuntime<T>(msg: RuntimeMessage): Promise<RuntimeResponse<T>> {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (response: RuntimeResponse<T>) => {
      if (chrome.runtime.lastError) {
        resolve({
          ok: false,
          error: chrome.runtime.lastError.message ?? 'Extension communication failed',
        });
        return;
      }
      resolve(response ?? { ok: false, error: 'Empty response from background' });
    });
  });
}

interface SubmissionAppProps {
  submission: SubmissionSnapshot;
  problemName: string;
  problemUrl?: string;
  loggedInHandle: string | null;
}

const SubmissionReviewApp: React.FC<SubmissionAppProps> = ({
  submission,
  problemName,
  problemUrl,
  loggedInHandle,
}) => {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [fairPlay, setFairPlay] = useState<FairPlayVerdict | null>(null);
  const [cachedReview, setCachedReview] = useState<GameReviewResult | null>(null);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [progress, setProgress] = useState<ReviewProgressEvent | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const reviewKey = buildReviewKey(
    submission.contestId,
    submission.problemIndex,
    submission.submissionId,
  );

  // Initial Fair-Play gate + settings + cached review lookup
  useEffect(() => {
    let cancelled = false;

    async function init() {
      const [settingsRes, phaseRes, cachedRes] = await Promise.all([
        sendRuntime<ExtensionSettings>({ type: 'GET_SETTINGS' }),
        sendRuntime<ContestPhasePayload>({
          type: 'GET_CONTEST_PHASE',
          contestId: submission.contestId,
          isGym: submission.isGym,
        }),
        sendRuntime<GameReviewResult | null>({
          type: 'GET_CACHED_REVIEW',
          reviewKey,
        }),
      ]);

      if (cancelled) return;

      if (settingsRes.ok) setSettings(settingsRes.data);
      const contestPhase: ContestPhase = phaseRes.ok
        ? phaseRes.data.phase
        : 'UNKNOWN';

      const verdict = evaluateFairPlay({
        submission,
        loggedInHandle,
        contestPhase,
        requireOwnSubmission: true,
      });
      setFairPlay(verdict);

      if (verdict.allowed && cachedRes.ok && cachedRes.data) {
        // Invalidate stale single-line cache if the live submission is multi-line
        const cachedLines = (cachedRes.data.submission.sourceCode ?? '')
          .replace(/\r\n/g, '\n')
          .split('\n').length;
        const freshLines = (submission.sourceCode ?? '')
          .replace(/\r\n/g, '\n')
          .split('\n').length;
        if (!(cachedLines <= 1 && freshLines > 1)) {
          setCachedReview(cachedRes.data);
        }
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [submission, loggedInHandle, reviewKey]);

  // Subscribe to background LLM streaming progress
  useEffect(() => {
    const listener = (msg: BroadcastEvent) => {
      if (msg.type === 'REVIEW_PROGRESS' && msg.payload.reviewKey === reviewKey) {
        setProgress(msg.payload);
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [reviewKey]);

  const handleOpenSettings = useCallback(() => {
    void sendRuntime({ type: 'OPEN_OPTIONS_PAGE', hash: 'settings' });
  }, []);

  const handleLocaleChange = useCallback(
    async (next: Locale) => {
      const updated = { ...settings, locale: next };
      setSettings(updated);
      await sendRuntime({ type: 'SAVE_SETTINGS', settings: updated });
    },
    [settings],
  );

  const handleStartReview = useCallback(
    async (forceRefresh: boolean) => {
      if (!fairPlay?.allowed) return;
      setErrorMessage(null);

      try {
        // Refresh latest settings first
        const latestSettingsRes = await sendRuntime<ExtensionSettings>({
          type: 'GET_SETTINGS',
        });
        const activeSettings = latestSettingsRes.ok
          ? latestSettingsRes.data
          : settings;
        setSettings(activeSettings);

        setProgress({
          reviewKey,
          stage: 'collecting_journey',
          progress: 14,
        });

        // 1. Fetch problem metadata from CF API + statement/limits from same-origin HTML
        let problem: ProblemMetadata = {
          contestId: submission.contestId,
          index: submission.problemIndex,
          name: problemName || `Problem ${submission.problemIndex}`,
          tags: [],
          isGym: submission.isGym,
        };

        const apiMetaRes = await sendRuntime<ProblemMetadata | null>({
          type: 'GET_PROBLEM_METADATA',
          contestId: submission.contestId,
          problemIndex: submission.problemIndex,
        });
        if (apiMetaRes.ok && apiMetaRes.data) {
          problem = { ...problem, ...apiMetaRes.data };
        }

        const resolvedProblemUrl =
          problemUrl ??
          `https://codeforces.com/${submission.isGym ? 'gym' : 'contest'}/${submission.contestId}/problem/${submission.problemIndex}`;

        try {
          const htmlRes = await fetch(resolvedProblemUrl, {
            credentials: 'include',
          });
          if (htmlRes.ok) {
            const html = await htmlRes.text();
            problem = parseProblemHtml(html, problem);
          }
        } catch {
          // Non-fatal: continue with API metadata
        }

        // 2. Collect Submission Journey (WA/TLE -> AC)
        setProgress({
          reviewKey,
          stage: 'collecting_journey',
          progress: 28,
        });

        const historyRes = await sendRuntime<SubmissionSnapshot[]>({
          type: 'GET_USER_CONTEST_SUBMISSIONS',
          contestId: submission.contestId,
          handle: submission.handle || loggedInHandle || '',
          problemIndex: submission.problemIndex,
          isGym: submission.isGym,
        });
        const allSubs = historyRes.ok ? historyRes.data : [];

        const journey = await buildSubmissionJourney(
          allSubs,
          submission,
          problem.timeLimitMs,
          activeSettings.maxJourneySubmissions,
        );

        // 3. Static Anti-Hack Analysis & Boilerplate Stripping
        setProgress({
          reviewKey,
          stage: 'static_analysis',
          progress: 40,
        });

        const staticFindings = runStaticCpAnalysis(submission, problem);
        const prepared = prepareNumberedCode(
          submission.sourceCode ?? '',
          activeSettings.stripTemplateBoilerplate,
        );

        // 4. Local AI Engine Analysis via Background Service Worker
        const runRes = await sendRuntime<RunReviewPayload>({
          type: 'RUN_LOCAL_AI_REVIEW',
          reviewKey,
          problem,
          submission,
          numberedCode: prepared.numberedCode,
          strippedBoilerplateNotice: prepared.strippedNotice,
          staticFindings,
          journey,
          forceRefresh,
        });

        if (!runRes.ok) {
          throw new Error(runRes.error);
        }

        setCachedReview(runRes.data.review);
        setProgress({ reviewKey, stage: 'done', progress: 100 });
        setOverlayOpen(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMessage(msg);
        setProgress({ reviewKey, stage: 'error', progress: 0, detail: msg });
      }
    },
    [fairPlay, loggedInHandle, problemName, problemUrl, reviewKey, settings, submission],
  );

  if (!fairPlay) return null;

  const strings = getStrings(settings.locale);

  return (
    <>
      <TriggerBar
        fairPlay={fairPlay}
        cachedReview={cachedReview}
        progress={progress}
        errorMessage={errorMessage}
        strings={strings}
        onStartReview={handleStartReview}
        onOpenOverlay={() => setOverlayOpen(true)}
        onOpenSettings={handleOpenSettings}
      />

      {overlayOpen && cachedReview && (
        <GameReviewOverlay
          review={cachedReview}
          locale={settings.locale}
          onChangeLocale={handleLocaleChange}
          onClose={() => setOverlayOpen(false)}
          onReAnalyze={() => {
            setOverlayOpen(false);
            void handleStartReview(true);
          }}
          onOpenSettings={handleOpenSettings}
        />
      )}
    </>
  );
};

async function annotateStatusPageWithCachedBadges() {
  const settingsRes = await sendRuntime<ExtensionSettings>({ type: 'GET_SETTINGS' });
  if (!settingsRes.ok || !settingsRes.data.showStatusPageBadges) return;

  const reviewsRes = await sendRuntime<GameReviewResult[]>({
    type: 'LIST_ALL_REVIEWS',
  });
  if (!reviewsRes.ok || reviewsRes.data.length === 0) return;

  const bySubId = new Map<number, GameReviewResult>();
  for (const r of reviewsRes.data) {
    bySubId.set(r.submission.submissionId, r);
  }

  const rows = document.querySelectorAll('table.status-frame-datatable tr[data-submission-id]');
  for (const row of Array.from(rows)) {
    const subId = Number(row.getAttribute('data-submission-id'));
    const review = bySubId.get(subId);
    if (!review) continue;

    const verdictCell = row.querySelector('td.status-verdict-cell');
    if (!verdictCell || verdictCell.querySelector('.cfgr-status-pill')) continue;

    const pill = document.createElement('a');
    const subLink = row.querySelector<HTMLAnchorElement>('a.view-source');
    pill.href =
      subLink?.href ||
      `/${review.problem.isGym ? 'gym' : 'contest'}/${review.problem.contestId}/submission/${subId}`;
    pill.className = 'cfgr-status-pill';
    pill.textContent = ` ♟ ${review.accuracy.toFixed(0)}%`;
    pill.title = `CF Game Review · Accuracy ${review.accuracy}% · Est. ${review.performance.rating}`;
    Object.assign(pill.style, {
      display: 'inline-block',
      marginLeft: '6px',
      padding: '1px 6px',
      borderRadius: '999px',
      backgroundColor: '#312e2b',
      color: review.accuracy >= 85 ? '#96bc4b' : '#f7c631',
      border: '1px solid #47433e',
      fontSize: '11px',
      fontWeight: '700',
      textDecoration: 'none',
    });
    verdictCell.appendChild(pill);
  }
}

export default defineContentScript({
  matches: ['https://codeforces.com/*'],
  cssInjectionMode: 'ui',
  async main(ctx) {
    const match = classifyCodeforcesUrl(window.location.href);

    // Strictly do NOTHING on problem statement pages (zero hints / zero spoilers!)
    if (match.kind === 'other') return;

    if (match.kind === 'status') {
      await annotateStatusPageWithCachedBadges();
      return;
    }

    // Submission Page
    const extracted = extractSubmissionFromDocument(
      document,
      match.contestId,
      match.submissionId,
      match.isGym,
    );
    if (!extracted) return;

    const loggedInHandle = extractLoggedInHandle(document);
    const anchorEl =
      document.querySelector('#program-source-text')?.parentElement ??
      document.querySelector('.datatable');
    if (!anchorEl) return;

    const ui = await createShadowRootUi(ctx, {
      name: 'cf-game-review-ui',
      position: 'inline',
      anchor: anchorEl,
      append: 'before',
      onMount(container) {
        const mountDiv = document.createElement('div');
        container.appendChild(mountDiv);
        const root = ReactDOM.createRoot(mountDiv);
        root.render(
          <React.StrictMode>
            <SubmissionReviewApp
              submission={extracted.submission}
              problemName={extracted.problemName}
              problemUrl={extracted.problemUrl}
              loggedInHandle={loggedInHandle}
            />
          </React.StrictMode>,
        );
        return root;
      },
      onRemove(root) {
        root?.unmount();
      },
    });

    ui.mount();
  },
});
