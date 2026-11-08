/**
 * Article persistence: read, save-with-snapshot, version history.
 *
 * The markdown files under `app/articles/files/` are the single source of
 * truth — `parseArticles.ts` reads the same directory. Every save snapshots
 * the PREVIOUS content into `app/articles/.versions/<slug>/<id>.md` before
 * overwriting, so an edit is never a one-way door even before it reaches git.
 *
 * Dependency-free (node builtins only) so `tests/articles-store.test.mjs` can
 * compile and exercise it directly, the pattern tests/chronicle-dsl.test.mjs
 * established.
 */

import fs from 'fs';
import path from 'path';

export const ARTICLES_DIR = path.join(process.cwd(), 'app/articles/files');
export const VERSIONS_DIR = path.join(process.cwd(), 'app/articles/.versions');

export interface ArticleVersion {
  /** Sortable version id — UTC `YYYYMMDDHHmmssSSS`. */
  id: string;
  /** Byte size of the snapshot. */
  size: number;
  /** ISO timestamp derived from the snapshot's mtime. */
  savedAt: string;
}

/**
 * A slug addresses exactly one file inside ARTICLES_DIR. Anything carrying a
 * separator, a dot-segment, or a character the filename charset does not
 * allow is rejected rather than sanitized — silently rewriting a slug would
 * save an edit to a file the caller never named.
 */
export function isValidSlug(slug: unknown): slug is string {
  return typeof slug === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(slug) && !slug.includes('..');
}

export function articlePath(slug: string): string {
  if (!isValidSlug(slug)) throw new Error(`invalid slug: ${String(slug)}`);
  return path.join(ARTICLES_DIR, `${slug}.md`);
}

export function articleExists(slug: string): boolean {
  return isValidSlug(slug) && fs.existsSync(articlePath(slug));
}

/** Raw markdown including frontmatter — what the editor loads and saves. */
export function readArticleRaw(slug: string): string | null {
  if (!articleExists(slug)) return null;
  return fs.readFileSync(articlePath(slug), 'utf-8');
}

/**
 * UTC `YYYYMMDDHHmmssSSS` — lexical order is chronological order.
 *
 * `\D` rather than a character class on purpose: Tailwind's extractor scans
 * every file under app/, and reads a bracketed literal holding a colon as an
 * arbitrary-property utility — emitting invalid CSS into globals.css that
 * fails the build. Keep colons out of bracketed literals in scanned source.
 */
export function versionId(now: Date = new Date()): string {
  return now.toISOString().replace(/\D/g, '').slice(0, 17);
}

function versionsDirFor(slug: string): string {
  if (!isValidSlug(slug)) throw new Error(`invalid slug: ${String(slug)}`);
  return path.join(VERSIONS_DIR, slug);
}

/** Newest first. Missing history is an empty list, never an error. */
export function listVersions(slug: string): ArticleVersion[] {
  const dir = versionsDirFor(slug);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter(f => f.endsWith('.md'))
    .map(f => {
      const id = f.replace(/\.md$/, '');
      const stat = fs.statSync(path.join(dir, f));
      return { id, size: stat.size, savedAt: stat.mtime.toISOString() };
    })
    .sort((a, b) => b.id.localeCompare(a.id));
}

export function readVersion(slug: string, id: string): string | null {
  if (!/^[0-9]{8,20}(-[0-9]+)?$/.test(id)) return null;
  const file = path.join(versionsDirFor(slug), `${id}.md`);
  if (!fs.existsSync(file)) return null;
  return fs.readFileSync(file, 'utf-8');
}

export interface SaveResult {
  slug: string;
  /** The snapshot taken of the pre-save content, or null on first write. */
  snapshot: string | null;
  created: boolean;
}

/**
 * Write `content` to the article, snapshotting what was there first.
 * An unchanged save takes no snapshot — history records edits, not clicks.
 */
export function saveArticle(slug: string, content: string, now: Date = new Date()): SaveResult {
  const file = articlePath(slug);
  const existed = fs.existsSync(file);
  let snapshot: string | null = null;

  if (existed) {
    const previous = fs.readFileSync(file, 'utf-8');
    if (previous !== content) {
      const dir = versionsDirFor(slug);
      fs.mkdirSync(dir, { recursive: true });
      const base = versionId(now);
      snapshot = base;
      // Collision only if two saves land in the same millisecond; suffix
      // rather than overwrite an existing snapshot.
      for (let n = 1; fs.existsSync(path.join(dir, `${snapshot}.md`)); n++) {
        snapshot = `${base}-${n}`;
      }
      fs.writeFileSync(path.join(dir, `${snapshot}.md`), previous, 'utf-8');
    }
  }

  fs.mkdirSync(ARTICLES_DIR, { recursive: true });
  fs.writeFileSync(file, content, 'utf-8');

  return { slug, snapshot, created: !existed };
}
