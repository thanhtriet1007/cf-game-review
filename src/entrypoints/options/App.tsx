import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Settings,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Search,
  Trash2,
  Eye,
  Terminal,
  Cpu,
} from 'lucide-react';
import { getStrings } from '@/core/i18n';
import { computeInsights } from '@/core/storage/reviewsDb';
import { getCodeforcesRank } from '@/core/scoring/calibrator';
import {
  MOVE_CLASSIFICATIONS,
  MOVE_META,
  type GameReviewResult,
} from '@/types/review';
import {
  DEFAULT_SETTINGS,
  PROVIDER_PRESETS,
  type EngineHealthResult,
  type ExtensionSettings,
  type LocalProvider,
} from '@/types/settings';
import type { RuntimeMessage, RuntimeResponse } from '@/types/messages';
import { MoveBadge } from '@/ui/components/MoveBadge';
import { GameReviewOverlay } from '@/ui/components/GameReviewOverlay';

function sendMsg<T>(msg: RuntimeMessage): Promise<RuntimeResponse<T>> {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (res: RuntimeResponse<T>) => {
      resolve(res ?? { ok: false, error: 'No response' });
    });
  });
}

const CORS_POWERSHELL_CMD =
  '[System.Environment]::SetEnvironmentVariable("OLLAMA_ORIGINS", "chrome-extension://*,moz-extension://*", "User")';

const RECOMMENDED_MODELS = [
  {
    tier: '4GB VRAM / 8–16GB RAM (Fast)',
    model: 'qwen2.5-coder:3b',
    cmd: 'ollama pull qwen2.5-coder:3b',
    note: 'Fits fully in 4GB VRAM (~40 tok/s)',
  },
  {
    tier: '4–8GB VRAM / 16GB RAM (Sweet Spot)',
    model: 'qwen2.5-coder:7b',
    cmd: 'ollama pull qwen2.5-coder:7b',
    note: 'Best balance of CP algorithm accuracy & JSON reliability',
  },
  {
    tier: '12GB+ VRAM / 32GB RAM (Deep Reasoning)',
    model: 'qwen2.5-coder:14b',
    cmd: 'ollama pull qwen2.5-coder:14b',
    note: 'Stronger proofs, DP optimizations & hack spotting',
  },
  {
    tier: '12GB+ VRAM (Chain-of-Thought)',
    model: 'deepseek-r1:14b',
    cmd: 'ollama pull deepseek-r1:14b',
    note: 'Deep <think> reasoning trace supported natively',
  },
];

export const OptionsApp: React.FC = () => {
  const initialTab =
    window.location.hash.replace('#', '') === 'settings' ? 'settings' : 'insights';
  const [tab, setTab] = useState<'insights' | 'settings'>(initialTab);
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [savedToast, setSavedToast] = useState(false);
  const [health, setHealth] = useState<EngineHealthResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [copiedCors, setCopiedCors] = useState(false);

  const [reviews, setReviews] = useState<GameReviewResult[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeReview, setActiveReview] = useState<GameReviewResult | null>(null);

  const strings = getStrings(settings.locale);

  const loadData = async () => {
    const [sRes, rRes] = await Promise.all([
      sendMsg<ExtensionSettings>({ type: 'GET_SETTINGS' }),
      sendMsg<GameReviewResult[]>({ type: 'LIST_ALL_REVIEWS' }),
    ]);
    if (sRes.ok) {
      setSettings(sRes.data);
      await runConnectionTest(sRes.data);
    }
    if (rRes.ok) setReviews(rRes.data);
  };

  const runConnectionTest = async (target: ExtensionSettings = settings) => {
    setTesting(true);
    const res = await sendMsg<EngineHealthResult>({
      type: 'TEST_ENGINE_CONNECTION',
      settings: target,
    });
    if (res.ok) setHealth(res.data);
    setTesting(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSave = async () => {
    const res = await sendMsg<ExtensionSettings>({
      type: 'SAVE_SETTINGS',
      settings,
    });
    if (res.ok) {
      setSettings(res.data);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2000);
      await runConnectionTest(res.data);
    }
  };

  const handleProviderChange = (provider: LocalProvider) => {
    const next: ExtensionSettings = {
      ...settings,
      provider,
      endpointUrl: PROVIDER_PRESETS[provider].defaultEndpoint,
    };
    setSettings(next);
  };

  const handleDeleteReview = async (reviewKey: string) => {
    await sendMsg({ type: 'DELETE_REVIEW', reviewKey });
    setReviews((prev) => prev.filter((r) => r.id !== reviewKey));
    if (activeReview?.id === reviewKey) setActiveReview(null);
  };

  const insights = useMemo(() => computeInsights(reviews), [reviews]);

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return reviews;
    return reviews.filter((r) => {
      const code = `${r.problem.contestId}${r.problem.index}`.toLowerCase();
      return (
        code.includes(q) ||
        r.problem.name.toLowerCase().includes(q) ||
        r.problem.tags.some((t) => t.toLowerCase().includes(q)) ||
        r.headline.toLowerCase().includes(q)
      );
    });
  }, [reviews, searchQuery]);

  const totalMoves = useMemo(
    () =>
      Object.values(insights.moveDistribution).reduce((acc, n) => acc + n, 0),
    [insights.moveDistribution],
  );

  const avgRank = getCodeforcesRank(insights.avgPerformance || 1200);

  return (
    <div className="min-h-screen bg-chess-bg text-chess-text font-sans">
      {/* Top Navbar */}
      <header className="bg-chess-surface border-b border-chess-border sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-chess-accent/20 border border-chess-accent/40 flex items-center justify-center text-xl">
              ♟️
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight">
                {strings.appName}
              </h1>
              <p className="text-xs text-chess-muted">{strings.tagline}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-chess-bg p-1 rounded-xl border border-chess-border">
            <button
              type="button"
              onClick={() => setTab('insights')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition ${
                tab === 'insights'
                  ? 'bg-chess-accent text-white shadow'
                  : 'text-chess-muted hover:text-chess-text'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              {strings.settings.insightsTab}
            </button>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition ${
                tab === 'settings'
                  ? 'bg-chess-accent text-white shadow'
                  : 'text-chess-muted hover:text-chess-text'
              }`}
            >
              <Settings className="w-4 h-4" />
              {strings.settings.engineTab}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-6">
        {/* ================= INSIGHTS TAB ================= */}
        {tab === 'insights' && (
          <div className="flex flex-col gap-6">
            {reviews.length === 0 ? (
              <div className="bg-chess-surface border border-chess-border rounded-2xl p-12 text-center flex flex-col items-center gap-3">
                <div className="text-4xl">♟️</div>
                <h2 className="text-lg font-extrabold">{strings.insights.title}</h2>
                <p className="text-sm text-chess-muted max-w-md">
                  {strings.insights.emptyState}
                </p>
                <button
                  type="button"
                  onClick={() => setTab('settings')}
                  className="mt-2 px-4 py-2 rounded-lg bg-chess-accent text-white text-xs font-bold hover:brightness-110 transition"
                >
                  {strings.settings.engineTab}
                </button>
              </div>
            ) : (
              <>
                {/* KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-chess-surface border border-chess-border rounded-xl p-4">
                    <div className="text-xs text-chess-muted font-semibold">
                      {strings.insights.totalReviewed}
                    </div>
                    <div className="text-3xl font-black mt-1">
                      {insights.totalReviewed}
                    </div>
                  </div>
                  <div className="bg-chess-surface border border-chess-border rounded-xl p-4">
                    <div className="text-xs text-chess-muted font-semibold">
                      {strings.insights.avgAccuracy}
                    </div>
                    <div className="text-3xl font-black text-chess-best mt-1">
                      {insights.avgAccuracy.toFixed(1)}%
                    </div>
                  </div>
                  <div className="bg-chess-surface border border-chess-border rounded-xl p-4">
                    <div className="text-xs text-chess-muted font-semibold">
                      {strings.insights.avgPerformance}
                    </div>
                    <div
                      className="text-3xl font-black mt-1"
                      style={{ color: avgRank.color }}
                    >
                      {insights.avgPerformance}
                    </div>
                    <div
                      className="text-xs font-semibold"
                      style={{ color: avgRank.color }}
                    >
                      {avgRank.title}
                    </div>
                  </div>
                  <div className="bg-chess-surface border border-chess-border rounded-xl p-4">
                    <div className="text-xs text-chess-muted font-semibold">
                      {strings.insights.cleanAcRate}
                    </div>
                    <div className="text-3xl font-black text-chess-brilliant mt-1">
                      {insights.cleanAcRate}%
                    </div>
                  </div>
                </div>

                {/* Move Distribution + Recurring Habits */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-7 bg-chess-surface border border-chess-border rounded-xl p-5 flex flex-col gap-3">
                    <h3 className="text-sm font-bold">
                      {strings.insights.moveDistribution}
                    </h3>

                    {/* Stacked horizontal bar */}
                    {totalMoves > 0 && (
                      <div className="w-full h-4 rounded-full overflow-hidden flex bg-chess-bg">
                        {MOVE_CLASSIFICATIONS.map((k) => {
                          const count = insights.moveDistribution[k];
                          if (!count) return null;
                          const pct = (count / totalMoves) * 100;
                          return (
                            <div
                              key={k}
                              style={{
                                width: `${pct}%`,
                                backgroundColor: MOVE_META[k].color,
                              }}
                              title={`${strings.moves[k].label}: ${count} (${pct.toFixed(1)}%)`}
                            />
                          );
                        })}
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      {MOVE_CLASSIFICATIONS.map((k) => (
                        <div
                          key={k}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-chess-bg border border-chess-border/70 text-xs"
                        >
                          <MoveBadge
                            classification={k}
                            strings={strings}
                            size="xs"
                          />
                          <span className="font-mono font-bold">
                            {insights.moveDistribution[k]}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-5 bg-chess-surface border border-chess-border rounded-xl p-5 flex flex-col gap-3">
                    <h3 className="text-sm font-bold">
                      {strings.insights.recurringHabits}
                    </h3>
                    {insights.topHabits.length === 0 ? (
                      <p className="text-xs text-chess-muted">
                        No recurring patterns yet.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {insights.topHabits.map((h, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-chess-bg border border-chess-border/70 text-xs"
                          >
                            <span className="text-chess-text">{h.habit}</span>
                            <span className="px-2 py-0.5 rounded-full bg-chess-elevated font-mono font-bold text-chess-inaccuracy shrink-0">
                              ×{h.count}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Tag Breakdown */}
                {insights.tagStats.length > 0 && (
                  <div className="bg-chess-surface border border-chess-border rounded-xl p-5">
                    <h3 className="text-sm font-bold mb-3">
                      {strings.insights.tagBreakdown}
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                      {insights.tagStats.map((t) => (
                        <div
                          key={t.tag}
                          className="bg-chess-bg border border-chess-border/70 rounded-lg p-3 flex flex-col gap-1"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-chess-text truncate">
                              {t.tag}
                            </span>
                            <span className="text-chess-muted font-mono">
                              {t.count}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-chess-elevated overflow-hidden">
                            <div
                              className="h-full bg-chess-accent"
                              style={{ width: `${t.avgAccuracy}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-mono text-chess-best">
                            {t.avgAccuracy.toFixed(1)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Searchable Match Archive */}
                <div className="bg-chess-surface border border-chess-border rounded-xl p-5 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm font-bold">
                      {strings.insights.recentMatches} ({filteredReviews.length})
                    </h3>
                    <div className="relative w-full sm:w-72">
                      <Search className="w-4 h-4 text-chess-muted absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={strings.insights.searchPlaceholder}
                        className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-chess-bg border border-chess-border text-xs text-chess-text focus:outline-none focus:border-chess-accent"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    {filteredReviews.map((r) => (
                      <div
                        key={r.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-chess-bg border border-chess-border/80 hover:border-chess-accent/60 transition"
                      >
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-chess-text">
                              {r.problem.contestId}
                              {r.problem.index}. {r.problem.name}
                            </span>
                            {r.problem.rating && (
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-chess-surface text-chess-muted font-mono">
                                *{r.problem.rating}
                              </span>
                            )}
                            <span className="text-[11px] text-chess-muted font-mono">
                              {r.modelUsed}
                            </span>
                          </div>
                          <span className="text-xs text-chess-muted truncate">
                            {r.headline}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className="text-sm font-extrabold text-chess-best">
                              {r.accuracy.toFixed(1)}%
                            </div>
                            <div
                              className="text-[11px] font-semibold"
                              style={{ color: r.performance.rankColor }}
                            >
                              {r.performance.rating}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setActiveReview(r)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-chess-accent text-white text-xs font-bold hover:brightness-110 transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Review
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteReview(r.id)}
                            className="p-1.5 rounded-lg bg-chess-surface border border-chess-border text-chess-muted hover:text-chess-blunder transition"
                            title={strings.insights.deleteReview}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* ================= SETTINGS TAB ================= */}
        {tab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-chess-surface border border-chess-border rounded-2xl p-6 flex flex-col gap-5">
              <h2 className="text-base font-extrabold flex items-center gap-2">
                <Cpu className="w-5 h-5 text-chess-accent" />
                {strings.settings.engineTab}
              </h2>

              {/* Provider Selector */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-chess-muted">
                  {strings.settings.providerLabel}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['ollama', 'lmstudio', 'custom'] as LocalProvider[]).map(
                    (p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => handleProviderChange(p)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-bold transition ${
                          settings.provider === p
                            ? 'bg-chess-accent/20 border-chess-accent text-chess-text'
                            : 'bg-chess-bg border-chess-border text-chess-muted hover:text-chess-text'
                        }`}
                      >
                        {PROVIDER_PRESETS[p].label}
                      </button>
                    ),
                  )}
                </div>
              </div>

              {/* Endpoint URL */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-chess-muted">
                  {strings.settings.endpointLabel}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={settings.endpointUrl}
                    onChange={(e) =>
                      setSettings({ ...settings, endpointUrl: e.target.value })
                    }
                    className="flex-1 px-3.5 py-2 rounded-lg bg-chess-bg border border-chess-border text-sm font-mono text-chess-text focus:outline-none focus:border-chess-accent"
                  />
                  <button
                    type="button"
                    onClick={() => runConnectionTest(settings)}
                    disabled={testing}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-chess-bg border border-chess-border hover:bg-chess-elevated text-xs font-bold transition"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`}
                    />
                    {testing
                      ? strings.settings.testing
                      : strings.settings.testConnection}
                  </button>
                </div>

                {/* Live Connection Result */}
                {health && (
                  <div
                    className={`mt-1 px-3 py-2 rounded-lg text-xs flex items-center gap-2 border ${
                      health.ok
                        ? 'bg-chess-best/10 border-chess-best/40 text-chess-best'
                        : 'bg-chess-blunder/15 border-chess-blunder/40 text-[#ffb4b2]'
                    }`}
                  >
                    {health.ok ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {health.ok
                        ? `${strings.settings.connected} (${health.models.length} models detected)`
                        : health.errorMessage || strings.settings.disconnected}
                    </span>
                  </div>
                )}
              </div>

              {/* Model Picker + Manual Input */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-chess-muted">
                  {strings.settings.modelLabel}
                </label>
                {health?.ok && health.models.length > 0 && (
                  <select
                    value={
                      health.models.some((m) => m.id === settings.model)
                        ? settings.model
                        : ''
                    }
                    onChange={(e) => {
                      if (e.target.value) {
                        setSettings({ ...settings, model: e.target.value });
                      }
                    }}
                    className="px-3.5 py-2 rounded-lg bg-chess-bg border border-chess-border text-sm font-mono text-chess-text focus:outline-none focus:border-chess-accent"
                  >
                    <option value="">-- Select detected local model --</option>
                    {health.models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                        {m.parameterSize ? ` (${m.parameterSize})` : ''}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  value={settings.model}
                  onChange={(e) =>
                    setSettings({ ...settings, model: e.target.value })
                  }
                  placeholder="qwen2.5-coder:7b"
                  className="px-3.5 py-2 rounded-lg bg-chess-bg border border-chess-border text-sm font-mono text-chess-text focus:outline-none focus:border-chess-accent"
                />
                {health?.ok && health.models.length === 0 && (
                  <p className="text-[11px] text-chess-inaccuracy">
                    {strings.settings.noModelsFound}
                  </p>
                )}
              </div>

              {/* Language */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-chess-muted">
                  {strings.settings.languageLabel}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['vi', 'Tiếng Việt (Bilingual CP)'],
                      ['en', 'English (Chess.com Coach)'],
                    ] as const
                  ).map(([loc, label]) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setSettings({ ...settings, locale: loc })}
                      className={`px-3 py-2 rounded-lg border text-xs font-bold transition ${
                        settings.locale === loc
                          ? 'bg-chess-accent/20 border-chess-accent text-chess-text'
                          : 'bg-chess-bg border-chess-border text-chess-muted'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggles */}
              <div className="flex flex-col gap-3 pt-2 border-t border-chess-border">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.stripTemplateBoilerplate}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        stripTemplateBoilerplate: e.target.checked,
                      })
                    }
                    className="mt-1 accent-[#81b64c]"
                  />
                  <div>
                    <div className="text-xs font-bold text-chess-text">
                      {strings.settings.stripBoilerplate}
                    </div>
                    <div className="text-[11px] text-chess-muted">
                      {strings.settings.stripBoilerplateHint}
                    </div>
                  </div>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.showStatusPageBadges}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        showStatusPageBadges: e.target.checked,
                      })
                    }
                    className="accent-[#81b64c]"
                  />
                  <span className="text-xs font-bold text-chess-text">
                    {strings.settings.statusBadgesLabel}
                  </span>
                </label>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs font-bold text-chess-text">
                    {strings.settings.maxJourneyLabel}:{' '}
                    <span className="text-chess-accent font-mono">
                      {settings.maxJourneySubmissions}
                    </span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={settings.maxJourneySubmissions}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        maxJourneySubmissions: Number(e.target.value),
                      })
                    }
                    className="w-40 accent-[#81b64c]"
                  />
                </div>
              </div>

              {/* Save button */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleSave}
                  className="px-5 py-2.5 rounded-xl bg-chess-accent text-white text-xs font-extrabold hover:brightness-110 transition shadow"
                >
                  {savedToast ? strings.settings.saved : strings.settings.save}
                </button>
              </div>
            </div>

            {/* Right column: Hardware Guide + CORS Helper */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              <div className="bg-chess-surface border border-chess-border rounded-2xl p-5 flex flex-col gap-3">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-chess-brilliant" />
                  {strings.settings.corsTitle}
                </h3>
                <p className="text-xs text-chess-muted leading-relaxed">
                  {strings.settings.corsDesc}
                </p>
                <div className="relative bg-chess-bg border border-chess-border rounded-lg p-3 font-mono text-[11px] text-[#c9e6a8] break-all">
                  {CORS_POWERSHELL_CMD}
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(CORS_POWERSHELL_CMD);
                      setCopiedCors(true);
                      setTimeout(() => setCopiedCors(false), 1800);
                    }}
                    className="mt-2 inline-flex items-center gap-1 px-2 py-1 rounded bg-chess-surface border border-chess-border text-chess-text text-[10px] font-sans font-bold hover:bg-chess-elevated"
                  >
                    {copiedCors ? (
                      <Check className="w-3 h-3 text-chess-best" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedCors ? 'Copied' : 'Copy PowerShell Command'}
                  </button>
                </div>
              </div>

              <div className="bg-chess-surface border border-chess-border rounded-2xl p-5 flex flex-col gap-3">
                <h3 className="text-sm font-bold">
                  {strings.settings.recommendedModelsTitle}
                </h3>
                <div className="flex flex-col gap-2.5">
                  {RECOMMENDED_MODELS.map((m) => (
                    <div
                      key={m.model}
                      className="bg-chess-bg border border-chess-border/80 rounded-xl p-3 flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-chess-text font-mono">
                          {m.model}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-chess-surface text-chess-brilliant font-semibold">
                          {m.tier}
                        </span>
                      </div>
                      <p className="text-[11px] text-chess-muted">{m.note}</p>
                      <code className="text-[10px] text-chess-muted font-mono bg-chess-surface/60 px-2 py-1 rounded">
                        {m.cmd}
                      </code>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Inspect any archived review right inside the Insights Dashboard */}
      {activeReview && (
        <GameReviewOverlay
          review={activeReview}
          locale={settings.locale}
          onChangeLocale={(next) => {
            const updated = { ...settings, locale: next };
            setSettings(updated);
            void sendMsg({ type: 'SAVE_SETTINGS', settings: updated });
          }}
          onClose={() => setActiveReview(null)}
          onReAnalyze={() => {
            const url = `https://codeforces.com/${activeReview.problem.isGym ? 'gym' : 'contest'}/${activeReview.problem.contestId}/submission/${activeReview.submission.submissionId}`;
            window.open(url, '_blank');
          }}
          onOpenSettings={() => {
            setActiveReview(null);
            setTab('settings');
          }}
        />
      )}
    </div>
  );
};
