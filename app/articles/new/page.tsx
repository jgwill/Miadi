'use client';

import { useState, type FormEvent } from 'react';

function getPublicMountPrefix(pathname: string) {
  const match = pathname.match(/^\/(miadi|edgehub)(?=\/|$)/);
  return match ? `/${match[1]}` : '';
}

export default function NewArticlePage() {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [direction, setDirection] = useState('east');
  const [tags, setTags] = useState('');
  const [content, setContent] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');

    try {
      let body: string;
      let filename: string;

      if (file) {
        const text = await file.text();
        body = text;
        const safeName = file.name.replace(/\.md$/, '').replace(/[^a-zA-Z0-9-_]/g, '-').toLowerCase();
        const ts = new Date().toISOString().replace(/\D/g, '').slice(0, 12);
        filename = `${safeName}-${ts}.md`;
      } else {
        const safeName = title.replace(/[^a-zA-Z0-9\s-]/g, '').replace(/\s+/g, '-').toLowerCase();
        const ts = new Date().toISOString().replace(/\D/g, '').slice(0, 12);
        filename = `${safeName}-${ts}.md`;

        const frontmatter = [
          '---',
          `title: "${title}"`,
          `author: "${author}"`,
          `date: "${new Date().getFullYear()}"`,
          `tags: [${tags.split(',').map(t => `"${t.trim()}"`).filter(t => t !== '""').join(', ')}]`,
          `direction: "${direction}"`,
          `abstract: "${content.slice(0, 200).replace(/"/g, "'")}"`,
          '---',
          '',
        ].join('\n');
        body = frontmatter + content;
      }

      const mountPrefix = getPublicMountPrefix(window.location.pathname);

      const res = await fetch(`${mountPrefix}/api/articles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename, content: body }),
      });

      if (!res.ok) throw new Error(await res.text());
      window.location.assign(`${mountPrefix}/articles`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      <h1 className="text-3xl font-bold mb-8">📝 New Article</h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Upload option */}
        <div className="p-4 border-2 border-dashed rounded-xl">
          <label className="block text-sm font-medium mb-2">Upload Markdown File</label>
          <input
            type="file"
            accept=".md"
            onChange={e => setFile(e.target.files?.[0] || null)}
            className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-primary file:text-primary-foreground"
          />
          {file && <p className="text-sm text-muted-foreground mt-2">Will save as: {file.name}</p>}
        </div>

        {!file && (
          <>
            <div className="border-t pt-4">
              <p className="text-sm text-muted-foreground mb-4">— or write directly —</p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Title</label>
              <input
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border bg-background"
                required={!file}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Author</label>
                <input
                  value={author}
                  onChange={e => setAuthor(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border bg-background"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Direction</label>
                <select
                  value={direction}
                  onChange={e => setDirection(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border bg-background"
                >
                  <option value="east">🌅 East — Vision</option>
                  <option value="south">🔥 South — Analysis</option>
                  <option value="west">🌊 West — Validation</option>
                  <option value="north">❄️ North — Action</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Tags (comma-separated)</label>
              <input
                value={tags}
                onChange={e => setTags(e.target.value)}
                placeholder="narrative, ceremony, architecture"
                className="w-full px-3 py-2 rounded-lg border bg-background"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Content (Markdown)</label>
              <textarea
                value={content}
                onChange={e => setContent(e.target.value)}
                rows={15}
                className="w-full px-3 py-2 rounded-lg border bg-background font-mono text-sm"
                required={!file}
              />
            </div>
          </>
        )}

        {error && <p className="text-red-500 text-sm">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {saving ? 'Saving...' : 'Save Article'}
        </button>
      </form>
    </div>
  );
}
