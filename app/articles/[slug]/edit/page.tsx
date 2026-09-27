'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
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
  const router = useRouter();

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

  /**
   * The inner steps THROW on failure. `run` below turns that into the error
   * banner — so a failed save can never be followed by a commit of whatever
   * stale content is still on disk.
   */
  async function doSave(): Promise<string> {
    const sent = content;
    const res = await fetch('/api/articles', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, content: sent }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'save failed');
    // The route completes ceremony id prefixes to whole ids. What was kept
    // becomes the textarea only if nothing was typed while the save ran;
    // otherwise the typing stays, shown as unsaved (jgwill/Miadi#680 review, F1).
    const kept = typeof data.content === 'string' ? data.content : sent;
    setContent((current) => (current === sent ? kept : current));
    setBaseline(kept);
    setVersions(data.versions || []);
    const completed = data.expanded ? ` · ${data.expanded} ceremony id${data.expanded === 1 ? '' : 's'} completed` : '';
    return (data.snapshot ? `Saved — previous kept as version ${data.snapshot}` : 'Saved — no change to snapshot') + completed;
  }

  async function doCommit(): Promise<string> {
    const res = await fetch('/api/articles/commit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, message: commitMessage }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'commit failed');
    return data.committed ? `Committed ${data.hash} on ${data.branch}` : 'Nothing to commit';
  }

  /** One busy/error/status envelope for every action the buttons trigger. */
  async function run(action: () => Promise<string | null>) {
    setBusy(true);
    setError('');
    try {
      const message = await action();
      if (message !== null) setStatus(message);
      await refreshGit();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'action failed');
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  const save = () => run(doSave);

  const commit = () =>
    run(async () => {
      const saved = unsaved ? await doSave() : null;
      const committed = await doCommit();
      return saved ? `${saved} · ${committed}` : committed;
    });

  /**
   * Save, commit, and land back on the article — the finish-and-read move.
   * Navigation happens only after both steps succeed; `refresh()` re-renders
   * the server component so the view shows the version just written.
   */
  const commitAndView = () =>
    run(async () => {
      if (unsaved) await doSave();
      await doCommit();
      router.refresh();
      router.push(`/articles/${slug}`);
      return null;
    });

  const loadVersion = (id: string) =>
    run(async () => {
      const res = await fetch(`/api/articles?slug=${encodeURIComponent(slug)}&version=${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'version load failed');
      setContent(data.content);
      return `Loaded version ${id} into the editor — Save to restore it`;
    });

  /**
   * Character offset of the first line AFTER the leading `---` frontmatter
   * block, or 0 when the file has none. Frontmatter is metadata: a directive
   * dropped in there is inert and renders nothing, with no error to explain
   * the silence — so the insert is redirected out of it rather than obeyed.
   */
  function bodyStart(text: string): number {
    if (!text.startsWith('---')) return 0;
    const close = text.indexOf('\n---', 3);
    if (close === -1) return 0;
    const afterFence = text.indexOf('\n', close + 1);
    return afterFence === -1 ? text.length : afterFence + 1;
  }

  /**
   * Insert a chronicle directive at the cursor — the form the reader resolves.
   * No trailing slash in the snippet: the episode goes straight after `//`.
   */
  function insertChronicleRef() {
    const el = textarea.current;
    const snippet = '{{ miadi-chronicle:// }}';
    // Caret lands right after `//`, where the episode is typed.
    const caretOffset = snippet.indexOf('//') + 2;

    if (!el) {
      setContent(c => c + snippet);
      return;
    }

    const floor = bodyStart(content);
    const inFrontmatter = el.selectionStart < floor;
    const start = inFrontmatter ? floor : el.selectionStart;
    const end = inFrontmatter ? floor : el.selectionEnd;

    setContent(c => c.slice(0, start) + snippet + c.slice(end));
    if (inFrontmatter) setStatus('Frontmatter is metadata — the reference went to the top of the body instead');
    requestAnimationFrame(() => {
      el.focus();
      const caret = start + caretOffset;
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

          <input
            value={commitMessage}
            onChange={e => setCommitMessage(e.target.value)}
            placeholder="commit message"
            className="w-full mt-3 px-3 py-2 rounded-lg border bg-background text-sm"
          />

          <div className="flex flex-wrap items-center gap-3 mt-3">
            <button
              type="button"
              onClick={save}
              disabled={busy || !loaded}
              className="px-5 py-2.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {busy ? 'Working…' : 'Save'}
            </button>
            <button
              type="button"
              onClick={commit}
              disabled={busy || !loaded}
              className="px-5 py-2.5 rounded-lg border-2 border-primary text-primary hover:bg-primary/10 disabled:opacity-50 transition-colors"
              title="Saves if needed, then commits this one file — stays in the editor"
            >
              Commit to git
            </button>
            <button
              type="button"
              onClick={commitAndView}
              disabled={busy || !loaded}
              className="px-5 py-2.5 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
              title="Save (keeping the previous as a version), commit that one file, then read the article"
            >
              ✓ Save, commit &amp; view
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
