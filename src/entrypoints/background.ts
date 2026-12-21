import { defineBackground } from 'wxt/sandbox';
import {
  fetchContestPhase,
  fetchProblemMetadataFromApi,
  fetchUserProblemSubmissions,
} from '@/core/codeforces/api';
import { segmentCodeBlocks } from '@/core/analyzer/boilerplate';
import {
  runLocalCompletion,
  testLocalEngineConnection,
} from '@/core/llm/client';
import { buildGameReviewPrompts } from '@/core/llm/prompt';
import { parseAndRepairLlmReview } from '@/core/llm/parser';
import { assembleGameReview } from '@/core/scoring/calibrator';
import {
  deleteReview,
  getReview,
  listAllReviews,
  saveReview,
} from '@/core/storage/reviewsDb';
import { getSettings, saveSettings } from '@/core/storage/settings';
import type { BroadcastEvent, RuntimeMessage, RuntimeResponse } from '@/types/messages';
import type { ReviewProgressEvent } from '@/types/review';

function emitProgress(tabId: number | undefined, payload: ReviewProgressEvent) {
  const event: BroadcastEvent = { type: 'REVIEW_PROGRESS', payload };
  if (typeof tabId === 'number') {
    chrome.tabs.sendMessage(tabId, event).catch(() => {
      // Tab may have closed
    });
  }
}

async function handleMessage(
  msg: RuntimeMessage,
  sender: chrome.runtime.MessageSender,
): Promise<RuntimeResponse> {
  try {
    switch (msg.type) {
      case 'GET_SETTINGS': {
        const settings = await getSettings();
        return { ok: true, data: settings };
      }

      case 'SAVE_SETTINGS': {
        const saved = await saveSettings(msg.settings);
        return { ok: true, data: saved };
      }

      case 'TEST_ENGINE_CONNECTION': {
        const current = await getSettings();
        const target = { ...current, ...(msg.settings ?? {}) };
        const health = await testLocalEngineConnection(target);
        return { ok: true, data: health };
      }

      case 'GET_CONTEST_PHASE': {
        const phase = await fetchContestPhase(msg.contestId, msg.isGym ?? false);
        return { ok: true, data: { contestId: msg.contestId, phase } };
      }

      case 'GET_PROBLEM_METADATA': {
        const meta = await fetchProblemMetadataFromApi(
          msg.contestId,
          msg.problemIndex,
        );
        return { ok: true, data: meta };
      }

      case 'GET_USER_CONTEST_SUBMISSIONS': {
        const subs = await fetchUserProblemSubmissions(
          msg.contestId,
          msg.handle,
          msg.problemIndex,
          msg.isGym ?? false,
        );
        return { ok: true, data: subs };
      }

      case 'GET_CACHED_REVIEW': {
        const cached = await getReview(msg.reviewKey);
        return { ok: true, data: cached ?? null };
      }

      case 'LIST_ALL_REVIEWS': {
        const reviews = await listAllReviews();
        return { ok: true, data: reviews };
      }

      case 'DELETE_REVIEW': {
        await deleteReview(msg.reviewKey);
        return { ok: true, data: true };
      }

      case 'OPEN_OPTIONS_PAGE': {
        const baseUrl = chrome.runtime.getURL('options.html');
        const fullUrl = msg.hash ? `${baseUrl}#${msg.hash}` : baseUrl;
        await chrome.tabs.create({ url: fullUrl });
        return { ok: true, data: true };
      }

      case 'RUN_LOCAL_AI_REVIEW': {
        const tabId = sender.tab?.id;

        if (!msg.forceRefresh) {
          const existing = await getReview(msg.reviewKey);
          if (existing) {
            const cachedLines = (existing.submission.sourceCode ?? '')
              .replace(/\r\n/g, '\n')
              .split('\n').length;
            const freshLines = (msg.submission.sourceCode ?? '')
              .replace(/\r\n/g, '\n')
              .split('\n').length;
            if (!(cachedLines <= 1 && freshLines > 1)) {
              return { ok: true, data: { review: existing } };
            }
          }
        }

        const settings = await getSettings();
        const totalLines = (msg.submission.sourceCode ?? '')
          .replace(/\r\n/g, '\n')
          .split('\n').length;

        emitProgress(tabId, {
          reviewKey: msg.reviewKey,
          stage: 'llm_thinking',
          progress: 48,
          detail: `${settings.provider} (${settings.model})`,
        });

        const { systemPrompt, userPrompt } = buildGameReviewPrompts({
          locale: settings.locale,
          problem: msg.problem,
          submission: msg.submission,
          numberedCode: msg.numberedCode,
          strippedBoilerplateNotice: msg.strippedBoilerplateNotice,
          staticFindings: msg.staticFindings,
          journey: msg.journey,
        });

        const rawResponse = await runLocalCompletion({
          settings,
          systemPrompt,
          userPrompt,
          onChunk: (acc) => {
            // Smoothly ramp progress from 50% to 88% as tokens stream in
            const estProgress = Math.min(88, 50 + Math.floor(acc.length / 75));
            emitProgress(tabId, {
              reviewKey: msg.reviewKey,
              stage: 'llm_thinking',
              progress: estProgress,
              detail: `${settings.model} · ${acc.length} chars generated...`,
            });
          },
        });

        emitProgress(tabId, {
          reviewKey: msg.reviewKey,
          stage: 'calibrating',
          progress: 92,
        });

        const fallbackSegments = segmentCodeBlocks(msg.submission.sourceCode ?? '');
        const { review: parsedLlm, rawThinking } = parseAndRepairLlmReview(
          rawResponse,
          totalLines,
          msg.staticFindings,
          fallbackSegments,
        );

        const review = assembleGameReview({
          id: msg.reviewKey,
          locale: settings.locale,
          modelUsed: settings.model,
          providerUsed: settings.provider,
          problem: msg.problem,
          submission: msg.submission,
          llmReview: parsedLlm,
          staticFindings: msg.staticFindings,
          journey: msg.journey,
          rawThinking,
        });

        await saveReview(review);

        emitProgress(tabId, {
          reviewKey: msg.reviewKey,
          stage: 'done',
          progress: 100,
        });

        return { ok: true, data: { review } };
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      error: message,
      errorCode: message.startsWith('CORS_FORBIDDEN') ? 'CORS_FORBIDDEN' : 'ERROR',
    };
  }
}

export default defineBackground(() => {
  chrome.runtime.onMessage.addListener(
    (msg: RuntimeMessage, sender, sendResponse) => {
      handleMessage(msg, sender)
        .then((res) => sendResponse(res))
        .catch((err) =>
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          }),
        );
      return true; // keep message channel open for async response
    },
  );
});
