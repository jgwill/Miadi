/**
 * Ava Consultations API Route
 *
 * Lets AvaClaw (OpenClaw workspace agent) publish consultation artifacts and
 * lets Guillaume retrieve them for online review at /ava/consultations.
 *
 * Endpoints:
 * - POST /api/ava/consultations          Create/overwrite a consultation
 * - GET  /api/ava/consultations          List consultations (summaries)
 * - GET  /api/ava/consultations?id=<id>  Return one full consultation
 *
 * Storage: app/ava/consultations/files/<id>/consultation.json (+ optional
 * visualization HTML and Markdown payload files beside it).
 *
 * Interchange contract: see app/ava/consultations/files/README.md
 */

import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { requireApiAccess } from '@/lib/api-access';

const FILES_DIR = path.join(process.cwd(), 'app/ava/consultations/files');

// --- helpers ---------------------------------------------------------------

/** Slug-safe id/dir name. */
function safeSlug(value: string): string {
  return value
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 200);
}

/** Restrict a payload filename to a single safe segment. */
function safeFilename(value: string, fallback: string): string {
  const base = path.basename(value || '');
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '-').replace(/-+/g, '-');
  return cleaned || fallback;
}

interface Aspect {
  id?: string;
  prompt: string;
  type?: 'single-choice' | 'multi' | 'table' | 'free';
  options?: string[];
  selected?: string | string[] | null;
  feedback?: string;
}

interface ConsultationPayload {
  id: string;
  title?: string;
  date?: string;
  status?: 'open' | 'received' | 'synthesized';
  session?: string;
  refs?: Record<string, string>;
  aspects?: Aspect[];
  // optional payload files
  visualizationHtml?: string;
  visualizationFilename?: string;
  markdownContent?: string;
  markdownFilename?: string;
}

// --- POST ------------------------------------------------------------------

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const body = (await request.json()) as ConsultationPayload;

    if (!body || !body.id || !body.id.trim()) {
      return NextResponse.json(
        { error: 'id is required' },
        { status: 400 }
      );
    }

    const id = safeSlug(body.id);
    if (!id) {
      return NextResponse.json(
        { error: 'id did not produce a valid slug' },
        { status: 400 }
      );
    }

    const dir = path.join(FILES_DIR, id);
    fs.mkdirSync(dir, { recursive: true });

    let visualizationFilename: string | undefined;
    if (body.visualizationHtml) {
      visualizationFilename = safeFilename(
        body.visualizationFilename || `${id}.html`,
        `${id}.html`
      );
      if (!visualizationFilename.endsWith('.html')) {
        visualizationFilename += '.html';
      }
      fs.writeFileSync(
        path.join(dir, visualizationFilename),
        body.visualizationHtml,
        'utf-8'
      );
    }

    let markdownFilename: string | undefined;
    if (body.markdownContent) {
      markdownFilename = safeFilename(
        body.markdownFilename || `${id}.md`,
        `${id}.md`
      );
      if (!markdownFilename.endsWith('.md')) {
        markdownFilename += '.md';
      }
      fs.writeFileSync(
        path.join(dir, markdownFilename),
        body.markdownContent,
        'utf-8'
      );
    }

    const record = {
      id,
      title: body.title || id,
      date: body.date || new Date().toISOString().slice(0, 10),
      status: body.status || 'open',
      session: body.session,
      refs: body.refs || {},
      aspects: Array.isArray(body.aspects) ? body.aspects : [],
      visualizationFilename,
      markdownFilename,
      updatedAt: new Date().toISOString(),
    };

    fs.writeFileSync(
      path.join(dir, 'consultation.json'),
      JSON.stringify(record, null, 2),
      'utf-8'
    );

    return NextResponse.json({ ok: true, id, record });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// --- GET -------------------------------------------------------------------

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const id = new URL(request.url).searchParams.get('id');

    if (id) {
      const safeId = safeSlug(id);
      const file = path.join(FILES_DIR, safeId, 'consultation.json');
      if (!fs.existsSync(file)) {
        return NextResponse.json(
          { error: 'consultation not found', id: safeId },
          { status: 404 }
        );
      }
      const record = JSON.parse(fs.readFileSync(file, 'utf-8'));

      // Inline the visualization HTML so the page can render it via srcDoc.
      if (record.visualizationFilename) {
        const vizPath = path.join(
          FILES_DIR,
          safeId,
          record.visualizationFilename
        );
        if (fs.existsSync(vizPath)) {
          record.visualizationHtml = fs.readFileSync(vizPath, 'utf-8');
        }
      }
      if (record.markdownFilename) {
        const mdPath = path.join(FILES_DIR, safeId, record.markdownFilename);
        if (fs.existsSync(mdPath)) {
          record.markdownContent = fs.readFileSync(mdPath, 'utf-8');
        }
      }

      return NextResponse.json({ ok: true, consultation: record });
    }

    // List summaries
    if (!fs.existsSync(FILES_DIR)) {
      return NextResponse.json({ ok: true, consultations: [] });
    }

    const consultations = fs
      .readdirSync(FILES_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => {
        const file = path.join(FILES_DIR, d.name, 'consultation.json');
        if (!fs.existsSync(file)) return null;
        try {
          const r = JSON.parse(fs.readFileSync(file, 'utf-8'));
          return {
            id: r.id,
            title: r.title,
            date: r.date,
            status: r.status,
            session: r.session || null,
            aspectCount: Array.isArray(r.aspects) ? r.aspects.length : 0,
            hasVisualization: Boolean(r.visualizationFilename),
            updatedAt: r.updatedAt || null,
          };
        } catch {
          return null;
        }
      })
      .filter(Boolean)
      .sort((a: any, b: any) => (b.date || '').localeCompare(a.date || ''));

    return NextResponse.json({ ok: true, consultations });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
