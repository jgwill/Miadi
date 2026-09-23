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

    fs.mkdirSync(ARTICLES_DIR, { recursive: true });
    fs.writeFileSync(path.join(ARTICLES_DIR, safeName), content, 'utf-8');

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

    const result = saveArticle(slug, content);
    return NextResponse.json({ ok: true, ...result, versions: listVersions(slug) });
  } catch (err) {
    return NextResponse.json({ error: 'save failed', message: String(err) }, { status: 500 });
  }
}
