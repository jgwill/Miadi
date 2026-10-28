/**
 * A research report sent in parts (save_research with part/parts): each part is
 * kept under <state>/uploads/<id>.json until the last arrives, then the parts are
 * joined in order, exactly, and the upload is removed. One person's upload is
 * never readable by another.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

interface Upload {
  id: string;
  person_id: string;
  parts: number;
  received: Record<string, string>;
  meta: Record<string, unknown>;
  created_at: string;
}

export const MAX_UPLOAD_CHARS = 5_000_000;
/** An upload whose last part never came is dropped after a day. */
export const UPLOAD_TTL_MS = 24 * 3600 * 1000;

export class UploadRefusal extends Error {}

export class ResearchUploads {
  constructor(private readonly dir: string) {}

  private path(id: string): string {
    if (!/^upload-[0-9a-f-]{36}$/.test(id)) throw new UploadRefusal(`Unknown upload_id ${id}.`);
    return join(this.dir, `${id}.json`);
  }

  receive(
    personId: string,
    input: { upload_id?: string; part: number; parts: number; text: string; meta: Record<string, unknown> },
  ): { upload_id: string; parts: number; received: number[]; missing: number[]; bytes: number; complete: false } | { complete: true; upload_id: string; text: string; meta: Record<string, unknown> } {
    mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    this.prune();
    let up: Upload;
    if (input.upload_id) {
      const p = this.path(input.upload_id);
      if (!existsSync(p)) throw new UploadRefusal(`Unknown upload_id ${input.upload_id}: start again with part 1.`);
      up = JSON.parse(readFileSync(p, "utf8")) as Upload;
      if (up.person_id !== personId) throw new UploadRefusal(`Unknown upload_id ${input.upload_id}.`);
    } else {
      if (input.part !== 1) throw new UploadRefusal("Start with part 1; it returns the upload_id the later parts carry.");
      up = { id: `upload-${randomUUID()}`, person_id: personId, parts: input.parts, received: {}, meta: input.meta, created_at: new Date().toISOString() };
    }
    if (input.part > up.parts) throw new UploadRefusal(`This upload has ${up.parts} parts; part ${input.part} does not exist.`);
    up.received[String(input.part)] = input.text;
    const total = Object.values(up.received).reduce((n, t) => n + t.length, 0);
    if (total > MAX_UPLOAD_CHARS) throw new UploadRefusal(`The report passes ${MAX_UPLOAD_CHARS} characters.`);
    const missing = Array.from({ length: up.parts }, (_, i) => i + 1).filter((n) => !(String(n) in up.received));
    if (missing.length) {
      writeFileSync(this.path(up.id), JSON.stringify(up), { mode: 0o600 });
      return { upload_id: up.id, parts: up.parts, received: Object.keys(up.received).map(Number).sort((a, b) => a - b), missing, bytes: total, complete: false };
    }
    const text = Array.from({ length: up.parts }, (_, i) => up.received[String(i + 1)]).join("");
    rmSync(this.path(up.id), { force: true });
    return { complete: true, upload_id: up.id, text, meta: up.meta };
  }

  private prune(now = Date.now()): void {
    for (const name of readdirSync(this.dir)) {
      if (!/^upload-[0-9a-f-]{36}\.json$/.test(name)) continue;
      const p = join(this.dir, name);
      try {
        if (now - statSync(p).mtimeMs > UPLOAD_TTL_MS) rmSync(p, { force: true });
      } catch {
        /* removed by another call meanwhile */
      }
    }
  }
}
