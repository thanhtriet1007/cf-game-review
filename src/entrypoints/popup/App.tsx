import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Settings,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { getStrings } from '@/core/i18n';
import type { GameReviewResult } from '@/types/review';
import {
  DEFAULT_SETTINGS,
  type EngineHealthResult,
  type ExtensionSettings,
} from '@/types/settings';
import type { RuntimeMessage, RuntimeResponse } from '@/types/messages';

function sendMsg<T>(msg: RuntimeMessage): Promise<RuntimeResponse<T>> {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (res: RuntimeResponse<T>) => {
      resolve(res ?? { ok: false, error: 'No response' });
    });
  });
}

export const PopupApp: React.FC = () => {
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [health, setHealth] = useState<EngineHealthResult | null>(null);
  const [checking, setChecking] = useState(true);
  const [reviews, setReviews] = useState<GameReviewResult[]>([]);

  const checkHealth = async () => {
    setChecking(true);
    const res = await sendMsg<EngineHealthResult>({
      type: 'TEST_ENGINE_CONNECTION',
    });
    if (res.ok) setHealth(res.data);
    setChecking(false);
  };

  useEffect(() => {
    async function load() {
      const [sRes, rRes] = await Promise.all([
        sendMsg<ExtensionSettings>({ type: 'GET_SETTINGS' }),
        sendMsg<GameReviewResult[]>({ type: 'LIST_ALL_REVIEWS' }),
      ]);
      if (sRes.ok) setSettings(sRes.data);
      if (rRes.ok) setReviews(rRes.data.slice(0, 5));
      await checkHealth();
    }
    void load();
  }, []);

  const strings = getStrings(settings.locale);

  const openOptions = (hash: string) => {
    void sendMsg({ type: 'OPEN_OPTIONS_PAGE', hash });
    window.close();
  };

  return (
    <div className="w-[360px] bg-chess-bg text-chess-text p-4 flex flex-col gap-3.5 font-sans">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-chess-accent/20 border border-chess-accent/40 flex items-center justify-center text-lg">
            ♟️
          </div>
          <div>
            <h1 className="text-sm font-extrabold leading-tight">
              {strings.appName}
            </h1>
            <p className="text-[11px] text-chess-muted">
              Codeforces Post-AC Review
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openOptions('settings')}
          className="p-2 rounded-lg bg-chess-surface border border-chess-border text-chess-muted hover:text-chess-text transition"
          title={strings.popup.openSettings}
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>

      {/* Engine Status Card */}
      <div className="bg-chess-surface border border-chess-border rounded-xl p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                checking
                  ? 'bg-chess-inaccuracy animate-pulse'
                  : health?.ok
                    ? 'bg-chess-best'
                    : 'bg-chess-blunder'
              }`}
            />
            <span className="text-xs font-bold">
              {checking
                ? strings.settings.testing
                : health?.ok
                  ? strings.popup.engineOnline
                  : strings.popup.engineOffline}
            </span>
          </div>
          <button
            type="button"
            onClick={checkHealth}
            className="text-chess-muted hover:text-chess-text p-1 rounded"
            title={strings.settings.testConnection}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-chess-muted">
          <span>{strings.popup.activeModel}:</span>
          <span className="font-mono text-chess-text font-semibold truncate max-w-[190px]">
            {settings.model}
          </span>
        </div>

        {health && !health.ok && health.errorMessage && (
          <div className="text-[11px] text-[#ffb4b2] bg-chess-blunder/15 border border-chess-blunder/40 rounded-lg px-2.5 py-1.5 leading-snug">
            {health.errorMessage}
          </div>
        )}
      </div>

      {/* Fair-Play Badge */}
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-chess-surface/60 border border-chess-border/70 text-[11px] text-chess-muted">
        <ShieldCheck className="w-4 h-4 text-chess-brilliant shrink-0" />
        <span>{strings.popup.fairPlayPromise}</span>
      </div>

      {/* Recent Reviews */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-chess-muted uppercase tracking-wider">
            {strings.popup.recentReviews}
          </span>
          <span className="text-[11px] text-chess-muted">
            {reviews.length} shown
          </span>
        </div>

        {reviews.length === 0 ? (
          <div className="bg-chess-surface/60 border border-dashed border-chess-border rounded-xl p-4 text-center text-xs text-chess-muted leading-relaxed">
            {strings.popup.noReviewsYet}
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {reviews.map((r) => {
              const url = `https://codeforces.com/${r.problem.isGym ? 'gym' : 'contest'}/${r.problem.contestId}/submission/${r.submission.submissionId}`;
              return (
                <a
                  key={r.id}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-chess-surface border border-chess-border hover:border-chess-accent transition group"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-chess-text truncate flex items-center gap-1">
                      <span>
                        {r.problem.contestId}
                        {r.problem.index}. {r.problem.name}
                      </span>
                      <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-70 shrink-0" />
                    </div>
                    <div
                      className="text-[10px] font-semibold"
                      style={{ color: r.performance.rankColor }}
                    >
                      Est. {r.performance.rating} · {r.performance.rankTitle}
                    </div>
                  </div>
                  <span className="text-xs font-extrabold px-2 py-1 rounded bg-chess-bg text-chess-best shrink-0">
                    {r.accuracy.toFixed(1)}%
                  </span>
                </a>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={() => openOptions('insights')}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-chess-accent text-white text-xs font-bold hover:brightness-110 transition"
        >
          <BarChart3 className="w-3.5 h-3.5" />
          {strings.popup.openDashboard}
        </button>
        <button
          type="button"
          onClick={() => openOptions('settings')}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-chess-surface border border-chess-border text-chess-text text-xs font-bold hover:bg-chess-elevated transition"
        >
          <Settings className="w-3.5 h-3.5" />
          {strings.popup.openSettings}
        </button>
      </div>
    </div>
  );
};
