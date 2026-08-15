'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';

interface Version {
  id: string;
  size: number;
  savedAt: string;
}

/**
 * Article editor: raw markdown in, snapshot on save, git commit on demand.
 * The textarea holds the FILE as it is on disk — frontmatter included — so
 * what the author edits is exactly what `parseArticles` will read back.
 */
export default function EditArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);

  const [content, setContent] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [baseline, setBaseline] = useState('');
  const [versions, setVersions] = useState<Version[]>([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirtyInGit, setDirtyInGit] = useState<boolean | null>(null);
  const [commitMessage, setCommitMessage] = useState('');
  const textarea = useRef<HTMLTextAreaElement>(null);

  const refreshGit = useCallback(async () => {
    try {
      const res = await fetch(`/api/articles/commit?slug=${encodeURIComponent(slug)}`);
      const data = await res.json();
      setDirtyInGit(res.ok ? data.dirty : null);
    } catch {
      setDirtyInGit(null);
    }
  }, [slug]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/articles?slug=${encodeURIComponent(slug)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'load failed');
        setContent(data.content);
        setBaseline(data.content);
        setVersions(data.versions || []);
        setCommitMessage(`article(${slug}): update`);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'load failed');
      } finally {
        setLoaded(true);
      }
    })();
    refreshGit();
  }, [slug, refreshGit]);

  const unsaved = loaded && content !== baseline;

  async function save() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/articles', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, content }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'save failed');
      setBaseline(content);
      setVersions(data.versions || []);
      setStatus(data.snapshot ? `Saved — previous kept as version ${data.snapshot}` : 'Saved — no change to snapshot');
      await refreshGit();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'save failed');
    } finally {
      setBusy(false);
    }
  }

  async function loadVersion(id: string) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/articles?slug=${encodeURIComponent(slug)}&version=${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'version load failed');
      setContent(data.content);
      setStatus(`Loaded version ${id} into the editor — Save to restore it`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'version load failed');
    } finally {
      setBusy(false);
    }
  }

  async function commit() {
    setBusy(true);
    setError('');
    try {
      if (unsaved) {
        await save();
      }
      const res = await fetch('/api/articles/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, message: commitMessage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'commit failed');
      setStatus(data.committed ? `Committed ${data.hash} on ${data.branch}` : 'Nothing to commit');
      await refreshGit();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'commit failed');
    } finally {
      setBusy(false);
    }
  }

  /** Insert a chronicle directive at the cursor — the form the reader resolves. */
  function insertChronicleRef() {
    const el = textarea.current;
    const snippet = '{{ miadi-chronicle://episode/ }}';
    if (!el) {
      setContent(c => c + snippet);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    setContent(c => c.slice(0, start) + snippet + c.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      // Land the caret just after `episode/`, where the name is typed.
      const caret = start + snippet.length - 2;
      el.setSelectionRange(caret, caret);
    });
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
        <div>
          <Link href={`/articles/${slug}`} className="text-sm text-muted-foreground hover:underline">
            ← Back to article
          </Link>
          <h1 className="text-2xl font-bold mt-1">✏️ Editing <span className="font-mono text-lg">{slug}</span></h1>
        </div>
        <div className="flex items-center gap-3 text-sm">
          {unsaved && <span className="text-yellow-600 dark:text-yellow-400">● unsaved changes</span>}
          {dirtyInGit === true && <span className="text-blue-600 dark:text-blue-400">● uncommitted in git</span>}
          {dirtyInGit === false && !unsaved && <span className="text-muted-foreground">✓ committed</span>}
        </div>
      </div>

      {error && (
        <p className="mb-4 px-3 py-2 rounded-lg border border-red-400 text-red-600 dark:text-red-400 text-sm">{error}</p>
      )}
      {status && !error && (
        <p className="mb-4 px-3 py-2 rounded-lg border border-green-400 text-green-700 dark:text-green-400 text-sm">{status}</p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_18rem] gap-6">
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium">Markdown (frontmatter included)</label>
            <button
              type="button"
              onClick={insertChronicleRef}
              className="text-xs px-2 py-1 rounded-md border hover:bg-muted transition-colors"
              title="Insert a miadi-chronicle:// reference — resolved into a chip when the article renders"
            >
              + chronicle ref
            </button>
          </div>
          <textarea
            ref={textarea}
            value={content}
            onChange={e => setContent(e.target.value)}
            disabled={!loaded}
            rows={28}
            spellCheck={false}
            className="w-full px-3 py-2 rounded-lg border bg-background font-mono text-sm leading-relaxed"
          />

          <div className="flex flex-wrap items-center gap-3 mt-4">
            <button
              type="button"
              onClick={save}
              disabled={busy || !loaded}
              className="px-5 py-2.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {busy ? 'Working…' : 'Save'}
            </button>
            <input
              value={commitMessage}
              onChange={e => setCommitMessage(e.target.value)}
              placeholder="commit message"
              className="flex-1 min-w-[14rem] px-3 py-2 rounded-lg border bg-background text-sm"
            />
            <button
              type="button"
              onClick={commit}
              disabled={busy || !loaded}
              className="px-5 py-2.5 rounded-lg border-2 border-primary text-primary hover:bg-primary/10 disabled:opacity-50 transition-colors"
              title="Saves if needed, then commits this one file"
            >
              Commit to git
            </button>
          </div>
        </div>

        <aside>
          <h2 className="text-sm font-medium mb-2">🕰 Versions</h2>
          {versions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No earlier versions yet — the first save keeps one.</p>
          ) : (
            <ul className="space-y-2 max-h-[32rem] overflow-y-auto pr-1">
              {versions.map(v => (
                <li key={v.id}>
                  <button
                    type="button"
                    onClick={() => loadVersion(v.id)}
                    disabled={busy}
                    className="w-full text-left px-3 py-2 rounded-lg border hover:bg-muted disabled:opacity-50 transition-colors"
                  >
                    <span className="block font-mono text-xs">{v.id}</span>
                    <span className="block text-xs text-muted-foreground">
                      {new Date(v.savedAt).toLocaleString()} · {v.size} B
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
