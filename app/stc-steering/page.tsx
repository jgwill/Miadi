'use client';

/**
 * /stc-steering — the Mino-Bimaadizi-Daa steering console.
 *
 * Edit the prompt set that turns a received mention into work for the agent in
 * the target tmux session, preview exactly what would be typed, send a test, and
 * watch the dispatch log. Styled to match /stc-config and /stc-monitor.
 *
 * Ref: jgwill/Miadi#549
 */

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

const BOTS = ['stc', 'stcgoal', 'stcissue', 'stcmastery', 'stckin'] as const;
type Bot = (typeof BOTS)[number];

// Static class maps — Tailwind cannot see interpolated class names, so the
// per-bot accents are spelled out rather than built from a color token.
const BOT_STYLE: Record<Bot, { emoji: string; text: string; tile: string; chip: string }> = {
  stc: { emoji: '🔀', text: 'text-cyan-400', tile: 'bg-cyan-900/20 border-cyan-700/40', chip: 'bg-cyan-900/40 text-cyan-300' },
  stcgoal: { emoji: '🎯', text: 'text-green-400', tile: 'bg-green-900/20 border-green-700/40', chip: 'bg-green-900/40 text-green-300' },
  stcissue: { emoji: '📋', text: 'text-yellow-400', tile: 'bg-yellow-900/20 border-yellow-700/40', chip: 'bg-yellow-900/40 text-yellow-300' },
  stcmastery: { emoji: '🎓', text: 'text-purple-400', tile: 'bg-purple-900/20 border-purple-700/40', chip: 'bg-purple-900/40 text-purple-300' },
  stckin: { emoji: '🤝', text: 'text-pink-400', tile: 'bg-pink-900/20 border-pink-700/40', chip: 'bg-pink-900/40 text-pink-300' },
};

interface SteerTemplate {
  label: string;
  enabled: boolean;
  direction: string;
  stateVai: string;
  stcFile: string;
  prompt: string;
}

interface SteeringConfig {
  version: string;
  enabled: boolean;
  description?: string;
  target: {
    kind: string;
    session: string;
    sendEnter: boolean;
    enterDelayMs: number;
    flattenNewlines: boolean;
    maxChars: number;
  };
  defaults: {
    dryRun: boolean;
    triageKeyPrefix: string;
    triageTtlSeconds: number;
    triageHelper: string;
  };
  preamble: string;
  postamble: string;
  templates: Record<string, SteerTemplate>;
}

interface DispatchRecord {
  dispatchId: string;
  timestamp: string;
  bot: string;
  repository: string;
  issueNumber: string;
  source: string;
  dryRun: boolean;
  dispatched: boolean;
  triageKey: string;
  session: string;
  chars: number;
  error?: string;
}

interface PreviewState {
  bot: string;
  sendText: string;
  rendered: string;
  chars: number;
  maxChars: number;
  triageKey: string;
  workspacePath: string;
  /** 'true' | 'false' | 'unchecked' — 'unchecked' means no path was ever built,
   *  so there is nothing to report as present or missing. */
  workspaceExists: string;
  workspaceClause?: string;
  warnings: string[];
  unresolved: string[];
}

export default function STCSteeringPage() {
  const [config, setConfig] = useState<SteeringConfig | null>(null);
  const [alive, setAlive] = useState(false);
  // Forge:Open — webhook events steer only while it is open (lib/stc/steering.ts).
  const [forgeOpen, setForgeOpen] = useState<boolean | null>(null);
  const [dispatches, setDispatches] = useState<DispatchRecord[]>([]);
  const [variables, setVariables] = useState<string[]>([]);
  const [activeBot, setActiveBot] = useState<Bot>('stcissue');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [dirty, setDirty] = useState(false);

  // Sample mention used for preview and test sends.
  const [sample, setSample] = useState({
    repository: 'jgwill/dummass',
    issueNumber: '29',
    issueTitle: 'dummy',
    author: 'jgwill',
    commentBody: '@stcissue the STC files are updating but nothing tells us what to do next',
  });

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const loadConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/stc/steering');
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'failed to load steering config');
      setConfig(data.config);
      setVariables(data.variables || []);
      setAlive(Boolean(data.status?.target?.alive));
      setForgeOpen(data.status?.forge ? Boolean(data.status.forge.open) : null);
      setDispatches(data.status?.recent || []);
      setDirty(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/stc/steer');
      const data = await res.json();
      if (res.ok && data.success) {
        setAlive(Boolean(data.target?.alive));
        setForgeOpen(data.forge ? Boolean(data.forge.open) : null);
        setDispatches(data.recent || []);
      }
    } catch {
      // Status refresh is best-effort; the page stays usable without it.
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    const interval = setInterval(loadStatus, 15000);
    return () => clearInterval(interval);
  }, [loadStatus]);

  const patchTemplate = (bot: Bot, patch: Partial<SteerTemplate>) => {
    if (!config) return;
    setConfig({
      ...config,
      templates: { ...config.templates, [bot]: { ...config.templates[bot], ...patch } },
    });
    setDirty(true);
  };

  const save = async () => {
    if (!config) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/stc/steering', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'save failed');
      setConfig(data.config);
      setDirty(false);
      flash(data.backup ? `Saved. Previous version backed up.` : 'Saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const runPreview = async () => {
    if (!config) return;
    setError(null);
    try {
      const res = await fetch('/api/stc/steering', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'preview',
          bot: activeBot,
          config,
          ...sample,
          issueNumber: Number(sample.issueNumber) || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'preview failed');
      setPreview(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const dispatch = async (dryRun: boolean) => {
    setError(null);
    try {
      const res = await fetch('/api/stc/steer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bot: activeBot,
          ...sample,
          issueNumber: Number(sample.issueNumber) || undefined,
          eventType: 'issue_comment',
          dryRun,
          source: 'ui',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'dispatch refused');
      flash(
        data.dispatched
          ? `Sent to ${data.target.session} — triage key ${data.triageKey}`
          : `Rendered only (${data.dryRun ? 'dry run' : 'not sent'})${data.error ? ': ' + data.error : ''}`,
      );
      loadStatus();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 text-white p-8">
        <div className="max-w-6xl mx-auto text-center py-8">
          <div className="animate-spin text-4xl">⏳</div>
          <p className="mt-2 text-gray-400">Loading steering config...</p>
        </div>
      </div>
    );
  }

  const tpl = config?.templates?.[activeBot];

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-6xl mx-auto">
        <header className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold mb-2">🌿 STC Steering — Mino-Bimaadizi-Daa</h1>
            <p className="text-gray-400">
              Received content is rendered through these prompts and handed to the agent in the target session
            </p>
            <p className="text-gray-500 text-sm mt-1">
              Target status refreshes every 15s • Edit a prompt, preview it, then send
            </p>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <Link href="/stc-monitor" className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded text-sm font-medium transition-colors">
              📊 Monitor
            </Link>
            <Link href="/stc-config" className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 rounded text-sm font-medium transition-colors">
              🔧 Workspaces
            </Link>
          </div>
        </header>

        {error && (
          <div className="bg-red-900/50 border border-red-500 rounded p-4 mb-6">
            <p className="text-red-300">{error}</p>
            <button onClick={() => setError(null)} className="text-sm underline mt-2">
              Dismiss
            </button>
          </div>
        )}

        {notice && (
          <div className="bg-green-900/40 border border-green-600 rounded p-4 mb-6">
            <p className="text-green-300 text-sm">{notice}</p>
          </div>
        )}

        {/* ═══ Target ═══ */}
        <section className="bg-gray-800 rounded-lg border border-gray-700 p-6 mb-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <span className={`w-3 h-3 rounded-full ${alive ? 'bg-green-500' : 'bg-red-500'}`} />
              <div>
                <p className="font-semibold">
                  {config?.target.kind}:{config?.target.session}{' '}
                  <span className={`text-sm font-normal ${alive ? 'text-green-400' : 'text-red-400'}`}>
                    {alive ? 'session is live' : 'session not running'}
                  </span>
                </p>
                <p className="text-gray-500 text-sm">
                  Enter after send: {config?.target.sendEnter ? 'yes' : 'no'} • newlines flattened:{' '}
                  {config?.target.flattenNewlines ? 'yes' : 'no'} • max {config?.target.maxChars} chars
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {forgeOpen !== null && (
                <span
                  className={`text-xs px-2 py-1 rounded ${forgeOpen ? 'bg-green-900/40 text-green-300' : 'bg-gray-700 text-gray-400'}`}
                  title="Webhook events steer only while the forge is open. Steers sent from this page are not held by it."
                >
                  forge {forgeOpen ? 'open' : 'closed'}
                </span>
              )}
              <span className={`text-xs px-2 py-1 rounded ${config?.enabled ? 'bg-green-900/40 text-green-300' : 'bg-gray-700 text-gray-400'}`}>
                steering {config?.enabled ? 'enabled' : 'disabled'}
              </span>
              <button
                onClick={() => {
                  if (!config) return;
                  setConfig({ ...config, enabled: !config.enabled });
                  setDirty(true);
                }}
                className="text-gray-400 hover:text-white text-sm px-3 py-1 rounded border border-gray-600"
              >
                Toggle
              </button>
            </div>
          </div>
          {!alive && (
            <p className="text-gray-500 text-sm mt-4">
              Nothing is sent while the session is down — dispatches are recorded with the reason so no mention is
              silently lost.
            </p>
          )}
        </section>

        {/* ═══ Prompt set ═══ */}
        <section className="bg-gray-800 rounded-lg border border-gray-700 p-6 mb-6">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
            <h2 className="text-xl font-semibold">Prompt set</h2>
            <button
              onClick={save}
              disabled={!dirty || saving}
              className={`px-4 py-2 rounded font-medium text-sm transition-colors ${
                dirty && !saving ? 'bg-green-600 hover:bg-green-700' : 'bg-gray-700 text-gray-500 cursor-not-allowed'
              }`}
            >
              {saving ? 'Saving...' : dirty ? '💾 Save changes' : 'Saved'}
            </button>
          </div>

          <div className="flex gap-2 mb-4 flex-wrap">
            {BOTS.map((bot) => {
              const s = BOT_STYLE[bot];
              const on = activeBot === bot;
              return (
                <button
                  key={bot}
                  onClick={() => {
                    setActiveBot(bot);
                    setPreview(null);
                  }}
                  className={`px-3 py-1.5 rounded text-sm font-medium border transition-colors ${
                    on ? `${s.tile} ${s.text}` : 'bg-gray-700/50 border-gray-600 text-gray-400 hover:text-white'
                  }`}
                >
                  {s.emoji} @{bot}
                </button>
              );
            })}
          </div>

          {tpl ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Label</label>
                  <input
                    value={tpl.label}
                    onChange={(e) => patchTemplate(activeBot, { label: e.target.value })}
                    className="w-full bg-gray-700 rounded px-3 py-2 text-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Direction</label>
                  <input
                    value={tpl.direction}
                    onChange={(e) => patchTemplate(activeBot, { direction: e.target.value })}
                    className="w-full bg-gray-700 rounded px-3 py-2 text-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">STC file</label>
                  <input
                    value={tpl.stcFile}
                    onChange={(e) => patchTemplate(activeBot, { stcFile: e.target.value })}
                    className="w-full bg-gray-700 rounded px-3 py-2 text-white text-sm"
                  />
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={tpl.enabled}
                      onChange={(e) => patchTemplate(activeBot, { enabled: e.target.checked })}
                      className="w-4 h-4"
                    />
                    enabled
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Prompt for <span className={BOT_STYLE[activeBot].text}>@{activeBot}</span>
                </label>
                <textarea
                  value={tpl.prompt}
                  onChange={(e) => patchTemplate(activeBot, { prompt: e.target.value })}
                  rows={10}
                  className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-white text-sm font-mono"
                />
              </div>

              <details className="bg-gray-700/30 rounded p-3">
                <summary className="cursor-pointer text-sm text-gray-300">
                  Shared preamble &amp; postamble (wrap every bot)
                </summary>
                <div className="mt-3 space-y-3">
                  <div>
                    <label className="block text-xs font-medium mb-1 text-gray-400">Preamble — carries what was received</label>
                    <textarea
                      value={config?.preamble ?? ''}
                      onChange={(e) => {
                        if (!config) return;
                        setConfig({ ...config, preamble: e.target.value });
                        setDirty(true);
                      }}
                      rows={4}
                      className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-white text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1 text-gray-400">
                      Postamble — carries the triage-key instruction (the measurable result)
                    </label>
                    <textarea
                      value={config?.postamble ?? ''}
                      onChange={(e) => {
                        if (!config) return;
                        setConfig({ ...config, postamble: e.target.value });
                        setDirty(true);
                      }}
                      rows={4}
                      className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-white text-xs font-mono"
                    />
                  </div>
                </div>
              </details>

              <div>
                <p className="text-xs text-gray-400 mb-2">Variables you can use — {'{{name}}'}</p>
                <div className="flex flex-wrap gap-1.5">
                  {variables.map((v) => (
                    <span key={v} className="text-xs bg-gray-700/60 text-gray-300 px-2 py-0.5 rounded font-mono">
                      {`{{${v}}}`}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 bg-gray-800 rounded-lg">
              <p className="text-2xl mb-2">📭</p>
              <p className="text-gray-400">No template configured for @{activeBot}.</p>
            </div>
          )}
        </section>

        {/* ═══ Preview & send ═══ */}
        <section className="bg-gray-800 rounded-lg border border-gray-700 p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Preview &amp; send</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium mb-1">Repository</label>
              <input
                value={sample.repository}
                onChange={(e) => setSample({ ...sample, repository: e.target.value })}
                className="w-full bg-gray-700 rounded px-3 py-2 text-white text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Issue #</label>
                <input
                  value={sample.issueNumber}
                  onChange={(e) => setSample({ ...sample, issueNumber: e.target.value })}
                  className="w-full bg-gray-700 rounded px-3 py-2 text-white text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Author</label>
                <input
                  value={sample.author}
                  onChange={(e) => setSample({ ...sample, author: e.target.value })}
                  className="w-full bg-gray-700 rounded px-3 py-2 text-white text-sm"
                />
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-1">Issue title</label>
              <input
                value={sample.issueTitle}
                onChange={(e) => setSample({ ...sample, issueTitle: e.target.value })}
                className="w-full bg-gray-700 rounded px-3 py-2 text-white text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-1">What was said</label>
              <textarea
                value={sample.commentBody}
                onChange={(e) => setSample({ ...sample, commentBody: e.target.value })}
                rows={2}
                className="w-full bg-gray-700 rounded px-3 py-2 text-white text-sm"
              />
            </div>
          </div>

          <div className="flex gap-2 flex-wrap">
            <button onClick={runPreview} className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 rounded font-medium text-sm">
              👁 Render preview
            </button>
            <button onClick={() => dispatch(true)} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded font-medium text-sm">
              🧪 Dry run
            </button>
            <button
              onClick={() => dispatch(false)}
              disabled={!alive || !config?.enabled}
              className={`px-4 py-2 rounded font-medium text-sm ${
                alive && config?.enabled ? 'bg-green-600 hover:bg-green-700' : 'bg-gray-700 text-gray-500 cursor-not-allowed'
              }`}
            >
              ▶ Send to {config?.target.session}
            </button>
          </div>

          {preview && (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-emerald-900/20 border border-emerald-700/30 rounded p-3">
                  <p className="text-xs text-emerald-400 font-medium mb-1">🔑 Triage key it will write</p>
                  <p className="text-sm text-gray-300 font-mono break-all">{preview.triageKey}</p>
                </div>
                <div className="bg-amber-900/20 border border-amber-700/30 rounded p-3">
                  <p className="text-xs text-amber-400 font-medium mb-1">📍 Resolved workspace</p>
                  <p className="text-sm text-gray-300 font-mono break-all">
                    {/* Three states, not two. `workspaceExists !== 'true'` used to
                        render "⚠️ missing" — a claim that a directory is absent —
                        even when no path had been built and fs was never asked.
                        'unchecked' shows the composed clause instead, which says
                        what actually happened. */}
                    {preview.workspaceExists === 'true'
                      ? `${preview.workspacePath} ✅`
                      : preview.workspaceExists === 'false'
                        ? `${preview.workspacePath} ⚠️ path does not exist`
                        : preview.workspaceClause || 'not resolved — nothing was checked'}
                  </p>
                </div>
              </div>

              {preview.warnings?.length > 0 && (
                <div className="bg-yellow-900/20 border border-yellow-700/40 rounded p-3">
                  {preview.warnings.map((w, i) => (
                    <p key={i} className="text-xs text-yellow-300">
                      ⚠️ {w}
                    </p>
                  ))}
                </div>
              )}

              <div>
                <div className="flex justify-between text-xs text-gray-400 mb-1">
                  <span>Exactly what gets typed into the session</span>
                  <span className="tabular-nums">
                    {preview.chars} / {preview.maxChars} chars
                  </span>
                </div>
                <pre className="bg-gray-900 border border-gray-700 rounded p-3 text-xs text-gray-300 whitespace-pre-wrap max-h-64 overflow-y-auto">
                  {preview.sendText}
                </pre>
              </div>
            </div>
          )}
        </section>

        {/* ═══ Dispatch log ═══ */}
        <section className="bg-gray-800/50 rounded-lg border border-gray-700 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Recent dispatches</h2>
            <button onClick={loadStatus} className="text-gray-400 hover:text-white transition-colors" title="Refresh">
              🔄
            </button>
          </div>
          {dispatches.length === 0 ? (
            <p className="text-gray-500 text-sm">
              Nothing dispatched yet. A mention arriving by webhook, API, or the button above lands here.
            </p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {dispatches.map((d) => {
                const s = BOT_STYLE[(d.bot as Bot) in BOT_STYLE ? (d.bot as Bot) : 'stc'];
                return (
                  <div
                    key={d.dispatchId}
                    className={`flex items-center gap-3 p-2 rounded text-sm border ${
                      d.dispatched
                        ? 'bg-green-900/20 border-green-700/30'
                        : d.dryRun
                        ? 'bg-blue-900/20 border-blue-700/30'
                        : 'bg-red-900/20 border-red-700/30'
                    }`}
                  >
                    <span className="flex-shrink-0">{d.dispatched ? '✅' : d.dryRun ? '🧪' : '⚠️'}</span>
                    <span className={`flex-shrink-0 font-medium ${s.text}`}>
                      {s.emoji} @{d.bot}
                    </span>
                    <span className="flex-1 text-gray-300 truncate">
                      {d.repository}
                      {d.issueNumber ? ` #${d.issueNumber}` : ''}
                      {d.error ? ` — ${d.error}` : ''}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded flex-shrink-0 ${s.chip}`}>{d.source}</span>
                    <span className="text-xs text-gray-500 flex-shrink-0 tabular-nums">
                      {new Date(d.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm mt-6 pt-4 border-t border-gray-700">
            {BOTS.map((bot) => (
              <div key={bot}>
                <p className={`font-medium ${BOT_STYLE[bot].text}`}>
                  {BOT_STYLE[bot].emoji} @{bot}
                </p>
                <p className="text-gray-500 text-xs">{config?.templates?.[bot]?.label || 'not configured'}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
