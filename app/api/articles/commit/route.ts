import { NextResponse } from 'next/server';
import { execFileSync } from 'child_process';
import { articleExists, isValidSlug } from '@/app/articles/lib/articleStore';
import { requireApiAccess } from '@/lib/api-access';

/**
 * Commit ONE article file to git.
 *
 *   GET  ?slug=x  → whether that file has uncommitted changes
 *   POST { slug, message } → path-limited `git add` + `git commit`
 *
 * Path-limited by construction: both git calls carry the single article
 * pathspec, so a dirty worktree elsewhere in the repo can never ride along
 * (AGENTS.md → Accountability Rules). Pushing is deliberately NOT here —
 * a browser button does not get to move a shared branch.
 */

const REPO_ROOT = process.cwd();

function relPath(slug: string): string {
  return `app/articles/files/${slug}.md`;
}

function git(args: string[]): string {
  return execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf-8' }).trim();
}

export async function GET(request: Request) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const slug = new URL(request.url).searchParams.get('slug');
    if (!isValidSlug(slug)) {
      return NextResponse.json({ error: 'invalid slug', message: 'slug rejected' }, { status: 400 });
    }
    const status = git(['status', '--porcelain', '--', relPath(slug)]);
    const head = git(['rev-parse', '--short', 'HEAD']);
    const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
    return NextResponse.json({ slug, dirty: status !== '', status, head, branch });
  } catch (err) {
    return NextResponse.json({ error: 'git status failed', message: String(err) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const { slug, message } = await request.json();
    if (!isValidSlug(slug)) {
      return NextResponse.json({ error: 'invalid slug', message: 'slug rejected' }, { status: 400 });
    }
    if (!articleExists(slug)) {
      return NextResponse.json({ error: 'not found', message: 'no such article' }, { status: 404 });
    }

    const file = relPath(slug);
    if (git(['status', '--porcelain', '--', file]) === '') {
      return NextResponse.json({ ok: true, committed: false, message: 'nothing to commit' });
    }

    const subject =
      typeof message === 'string' && message.trim() !== ''
        ? message.trim().split('\n')[0]
        : `article(${slug}): update from the articles editor`;

    git(['add', '--', file]);
    git(['commit', '-m', subject, '--', file]);

    return NextResponse.json({
      ok: true,
      committed: true,
      hash: git(['rev-parse', '--short', 'HEAD']),
      subject,
      branch: git(['rev-parse', '--abbrev-ref', 'HEAD']),
    });
  } catch (err) {
    return NextResponse.json({ error: 'git commit failed', message: String(err) }, { status: 500 });
  }
}
