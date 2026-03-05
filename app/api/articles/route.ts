import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const ARTICLES_DIR = path.join(process.cwd(), 'app/articles/files');

export async function POST(request: Request) {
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
