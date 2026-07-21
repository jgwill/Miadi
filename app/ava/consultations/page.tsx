'use client';

import { useState, useEffect, useCallback } from 'react';

interface Aspect {
  id?: string;
  prompt: string;
  type?: string;
  options?: string[];
  selected?: string | string[] | null;
  feedback?: string;
}

interface ConsultationSummary {
  id: string;
  title: string;
  date: string;
  status: string;
  session?: string | null;
  aspectCount: number;
  hasVisualization: boolean;
  updatedAt?: string | null;
}

interface Consultation extends ConsultationSummary {
  refs?: Record<string, string>;
  aspects?: Aspect[];
  visualizationHtml?: string;
  markdownContent?: string;
  visualizationFilename?: string;
  markdownFilename?: string;
}

const POST_EXAMPLE = `curl -X POST http://localhost:3335/api/ava/consultations \\
  -H 'Content-Type: application/json' \\
  -d '{
    "id": "ava-consultation-protocol-autonomy-2026-05-29",
    "title": "Ava consultation protocol autonomy",
    "date": "2026-05-29",
    "status": "open",
    "session": "ava-consultation-protocol-autonomy-2026-05-29",
    "refs": { "feedback": "consultations/...-feedback-2026-05-29.md" },
    "aspects": [
      { "id": "what-did-you-mean-most", "prompt": "What did you mean most?",
        "type": "single-choice",
        "options": ["Internal protocol", "Article seed", "Visual demo"],
        "selected": null, "feedback": "" }
    ],
    "visualizationHtml": "<!doctype html>...",
    "visualizationFilename": "ava-...-visual-2026-05-29.html",
    "markdownContent": "# Consultation feedback ...",
    "markdownFilename": "ava-...-feedback-2026-05-29.md"
  }'`;

function statusColor(status: string): string {
  switch (status) {
    case 'received':
      return 'bg-amber-500/30 border-amber-400/50 text-amber-100';
    case 'synthesized':
      return 'bg-emerald-500/30 border-emerald-400/50 text-emerald-100';
    default:
      return 'bg-purple-500/30 border-purple-400/50 text-purple-100';
  }
}

export default function AvaConsultationsPage() {
  const [list, setList] = useState<ConsultationSummary[]>([]);
  const [selected, setSelected] = useState<Consultation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPost, setShowPost] = useState(false);
  const [postBody, setPostBody] = useState('');
  const [postResult, setPostResult] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch('/api/ava/consultations');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load');
      setList(data.consultations || []);
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const openOne = async (id: string) => {
    setLoading(true);
    setError(null);
    setSelected(null);
    try {
      const res = await fetch(
        `/api/ava/consultations?id=${encodeURIComponent(id)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load consultation');
      setSelected(data.consultation);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const submitPost = async () => {
    setPostResult(null);
    setError(null);
    try {
      const parsed = JSON.parse(postBody);
      const res = await fetch('/api/ava/consultations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Post failed');
      setPostResult(`✅ Saved: ${data.id}`);
      await loadList();
    } catch (err: any) {
      setPostResult(`❌ ${err.message}`);
    }
  };

  const copy = (text: string) => navigator.clipboard?.writeText(text);

  return (
    <div className="flex h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white">
      {/* Sidebar */}
      <div className="w-72 bg-slate-900/50 backdrop-blur-sm border-r border-purple-500/20 flex flex-col p-4 overflow-y-auto">
        <div className="mb-4">
          <a href="/ava" className="text-xs text-slate-400 hover:text-purple-300">
            ← Ava
          </a>
          <h1 className="text-2xl font-bold mt-1">🔗 Consultations</h1>
          <p className="text-sm text-slate-400">Publish · review · respond</p>
        </div>

        <div className="flex gap-2 mb-4">
          <button
            onClick={loadList}
            className="flex-1 text-xs px-3 py-2 rounded-lg bg-slate-700/40 border border-slate-600/50 hover:border-purple-400/50"
          >
            ↻ Refresh
          </button>
          <button
            onClick={() => setShowPost((v) => !v)}
            className="flex-1 text-xs px-3 py-2 rounded-lg bg-purple-600/40 border border-purple-400/50 hover:bg-purple-600/60"
          >
            {showPost ? 'Close post' : '+ Post JSON'}
          </button>
        </div>

        <div className="space-y-2">
          {list.length === 0 && (
            <p className="text-xs text-slate-500">
              No consultations yet. Post one with the JSON tool or the API.
            </p>
          )}
          {list.map((c) => (
            <button
              key={c.id}
              onClick={() => openOne(c.id)}
              className={`w-full text-left px-3 py-2 rounded-lg transition-all text-sm border ${
                selected?.id === c.id
                  ? 'bg-purple-500/40 border-purple-400'
                  : 'bg-slate-700/30 border-slate-600/50 hover:border-purple-400/50'
              }`}
            >
              <div className="font-medium truncate">{c.title}</div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs text-slate-500 font-mono">{c.date}</span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full border ${statusColor(
                    c.status
                  )}`}
                >
                  {c.status}
                </span>
                {c.hasVisualization && (
                  <span className="text-[10px] text-teal-300">◧ viz</span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-y-auto">
        {error && (
          <div className="m-4 bg-red-900/30 border border-red-500/50 rounded-lg p-3 text-red-200 text-sm">
            {error}
          </div>
        )}

        {showPost && (
          <div className="m-4 p-4 rounded-xl bg-slate-800/40 border border-purple-500/20">
            <h3 className="font-semibold mb-2">Post consultation JSON</h3>
            <p className="text-xs text-slate-400 mb-2">
              Paste a payload (see API examples below) and submit. This is the
              agent post tool for AvaClaw / Hermes.
            </p>
            <textarea
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              placeholder='{ "id": "my-consultation", "title": "...", "aspects": [] }'
              className="w-full h-40 bg-slate-900/60 border border-slate-600/50 rounded-lg p-3 font-mono text-xs text-slate-100 focus:border-purple-500 focus:outline-none"
            />
            <div className="flex items-center gap-3 mt-2">
              <button
                onClick={submitPost}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-sm font-semibold"
              >
                Submit
              </button>
              {postResult && (
                <span className="text-sm text-slate-300">{postResult}</span>
              )}
            </div>
          </div>
        )}

        {!selected && !loading && (
          <div className="flex-1 p-8">
            <h2 className="text-2xl font-semibold mb-4">
              Ava consultation online surface
            </h2>
            <p className="text-slate-400 max-w-2xl mb-6">
              AvaClaw publishes consultation artifacts here; Guillaume reviews the
              visualization and responds to each aspect. Select a consultation on
              the left, or publish one via the API.
            </p>

            <div className="max-w-3xl">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold">API example — POST</h3>
                <button
                  onClick={() => copy(POST_EXAMPLE)}
                  className="text-xs px-3 py-1 rounded bg-slate-700/40 border border-slate-600/50 hover:border-purple-400/50"
                >
                  Copy
                </button>
              </div>
              <pre className="bg-slate-900/60 border border-slate-700/50 rounded-lg p-4 text-xs text-slate-200 overflow-x-auto whitespace-pre-wrap">
                {POST_EXAMPLE}
              </pre>

              <div className="mt-4 grid gap-2 text-sm text-slate-300 font-mono">
                <div className="flex items-center justify-between bg-slate-800/40 border border-slate-700/50 rounded-lg px-3 py-2">
                  <span>GET /api/ava/consultations</span>
                  <button
                    onClick={() => copy('/api/ava/consultations')}
                    className="text-xs text-purple-300"
                  >
                    copy
                  </button>
                </div>
                <div className="flex items-center justify-between bg-slate-800/40 border border-slate-700/50 rounded-lg px-3 py-2">
                  <span>GET /api/ava/consultations?id=&lt;id&gt;</span>
                  <button
                    onClick={() => copy('/api/ava/consultations?id=')}
                    className="text-xs text-purple-300"
                  >
                    copy
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {loading && (
          <div className="flex-1 flex items-center justify-center text-slate-400">
            Loading…
          </div>
        )}

        {selected && !loading && (
          <div className="flex-1 p-6 space-y-6">
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-2xl font-semibold">{selected.title}</h2>
                <span
                  className={`text-xs px-3 py-1 rounded-full border ${statusColor(
                    selected.status
                  )}`}
                >
                  {selected.status}
                </span>
              </div>
              <p className="text-sm text-slate-500 font-mono mt-1">
                {selected.id} · {selected.date}
                {selected.session ? ` · ${selected.session}` : ''}
              </p>
            </div>

            {selected.refs && Object.keys(selected.refs).length > 0 && (
              <div className="text-xs text-slate-400">
                {Object.entries(selected.refs).map(([k, v]) => (
                  <div key={k}>
                    <span className="text-slate-500">{k}:</span>{' '}
                    <span className="font-mono">{v}</span>
                  </div>
                ))}
              </div>
            )}

            {selected.visualizationHtml && (
              <div>
                <h3 className="font-semibold mb-2">Visualization</h3>
                <iframe
                  sandbox=""
                  srcDoc={selected.visualizationHtml}
                  title="consultation visualization"
                  className="w-full h-[640px] rounded-xl border border-slate-700/50 bg-white"
                />
              </div>
            )}

            {selected.aspects && selected.aspects.length > 0 && (
              <div>
                <h3 className="font-semibold mb-3">
                  Aspects ({selected.aspects.length})
                </h3>
                <div className="grid gap-3">
                  {selected.aspects.map((a, i) => (
                    <div
                      key={a.id || i}
                      className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-medium text-slate-100">{a.prompt}</p>
                        {a.type && (
                          <span className="text-[10px] text-slate-500 font-mono whitespace-nowrap">
                            {a.type}
                          </span>
                        )}
                      </div>
                      {a.options && a.options.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {a.options.map((opt) => {
                            const isSel = Array.isArray(a.selected)
                              ? a.selected.includes(opt)
                              : a.selected === opt;
                            return (
                              <span
                                key={opt}
                                className={`text-xs px-2 py-1 rounded-full border ${
                                  isSel
                                    ? 'bg-emerald-500/30 border-emerald-400/50 text-emerald-100'
                                    : 'bg-slate-700/30 border-slate-600/50 text-slate-400'
                                }`}
                              >
                                {isSel ? '● ' : '○ '}
                                {opt}
                              </span>
                            );
                          })}
                        </div>
                      )}
                      {a.feedback && (
                        <p className="text-sm text-slate-300 mt-2 border-l-2 border-purple-500/50 pl-3">
                          {a.feedback}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selected.markdownContent && (
              <div>
                <h3 className="font-semibold mb-2">Source Markdown</h3>
                <pre className="bg-slate-900/60 border border-slate-700/50 rounded-xl p-4 text-xs text-slate-300 overflow-x-auto whitespace-pre-wrap max-h-[480px]">
                  {selected.markdownContent}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
