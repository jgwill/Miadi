import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import {
  ARTICLES_DIR,
  isValidSlug,
  readArticleRaw,
  listVersions,
  readVersion,
  saveArticle,
} from '@/app/articles/lib/articleStore';
import { requireApiAccess } from '@/lib/api-access';
import { expandCeremonyPrefixes } from '@/app/chronicle/lib/dsl';
import { matchCeremonyId } from '@/app/chronicle/lib/wheelRefView';
import { wheel } from '@/lib/wheel';

/**
 * Article files surface.
 *   GET  ?slug=x            → raw markdown + version history
 *   GET  ?slug=x&version=id → one snapshot's markdown
 *   POST { filename, content }  → create (used by /articles/new)
 *   PUT  { slug, content }      → save, snapshotting the previous content
 *
 * Persistence and the version-snapshot rule live in
 * `app/articles/lib/articleStore.ts`; this route only shapes HTTP.
 */

/**
 * A ceremony written by the start of its id is kept with its whole id
 * (rispecs/miadi-chronicle-dsl/SPEC.md §9.2, jgwill/Miadi#680): a prefix
 * that names one ceremony today can match two later. When the wheel cannot
 * be asked, the text is kept as written.
 */
async function completeCeremonyIds(content: string): Promise<{ text: string; expanded: number }> {
  if (!/ceremony:/i.test(content)) return { text: content, expanded: 0 };
  try {
    const ids = (await wheel().ceremonies.list({ limit: 'all' })).items.map((c) => c.id);
    return expandCeremonyPrefixes(content, (prefix) => matchCeremonyId(prefix, ids).id ?? null);
  } catch {
    return { text: content, expanded: 0 };
  }
}

export async function GET(request: Request) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const params = new URL(request.url).searchParams;
    const slug = params.get('slug');

    if (!slug) {
      if (!fs.existsSync(ARTICLES_DIR)) return NextResponse.json({ slugs: [] });
      const slugs = fs
        .readdirSync(ARTICLES_DIR)
        .filter(f => f.endsWith('.md'))
        .map(f => f.replace(/\.md$/, ''));
      return NextResponse.json({ slugs });
    }

    if (!isValidSlug(slug)) {
      return NextResponse.json({ error: 'invalid slug', message: 'slug rejected' }, { status: 400 });
    }

    const version = params.get('version');
    if (version) {
      const content = readVersion(slug, version);
      if (content === null) {
        return NextResponse.json({ error: 'not found', message: 'no such version' }, { status: 404 });
      }
      return NextResponse.json({ slug, version, content });
    }

    const content = readArticleRaw(slug);
    if (content === null) {
      return NextResponse.json({ error: 'not found', message: 'no such article' }, { status: 404 });
    }
    return NextResponse.json({ slug, content, versions: listVersions(slug) });
  } catch (err) {
    return NextResponse.json({ error: 'read failed', message: String(err) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const { filename, content } = await request.json();
    if (!filename || !content) {
      return NextResponse.json({ error: 'filename and content required' }, { status: 400 });
    }

    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '-');
    if (!safeName.endsWith('.md')) {
      return NextResponse.json({ error: 'filename must end with .md' }, { status: 400 });
    }

    const completed = await completeCeremonyIds(content);
    fs.mkdirSync(ARTICLES_DIR, { recursive: true });
    fs.writeFileSync(path.join(ARTICLES_DIR, safeName), completed.text, 'utf-8');

    return NextResponse.json({ ok: true, filename: safeName });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const { slug, content } = await request.json();
    if (!isValidSlug(slug)) {
      return NextResponse.json({ error: 'invalid slug', message: 'slug rejected' }, { status: 400 });
    }
    if (typeof content !== 'string' || content.trim() === '') {
      return NextResponse.json({ error: 'content required', message: 'empty save refused' }, { status: 400 });
    }

    const completed = await completeCeremonyIds(content);
    const result = saveArticle(slug, completed.text);
    return NextResponse.json({
      ok: true,
      ...result,
      versions: listVersions(slug),
      // The editor shows what was kept when ids were completed.
      ...(completed.expanded > 0 ? { content: completed.text, expanded: completed.expanded } : {}),
    });
  } catch (err) {
    return NextResponse.json({ error: 'save failed', message: String(err) }, { status: 500 });
  }
}
