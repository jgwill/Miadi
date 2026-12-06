// What an agent memorized. Claude Code keeps a project's memory in
// <config>/projects/<key>/memory/, one Markdown file per memory and MEMORY.md as the
// index, readable by its own user only. The capture copies each memory file a session
// writes to written/ like any other file, and since kit 0.1.25
// (jgwill/miadi-orchestration-kit#111) also lists it in `_claude_memory.jsonl` with the
// fields of its frontmatter. Sessions captured before that hold only the files-written
// line and the copy, so their memories are derived from those. Since 0.9.0,
// jgwill/Miadi#886.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import type { FileWritten } from "./project";
import { DEFAULT_SESSIONDATA_ROOT } from "./read";

export type MemoryNote = {
  session_id: string;
  agent: string;
  /** the folder under <config>/projects/: the cwd the memory belongs to, `/` written `-` */
  project: string;
  file: string;
  /** true for MEMORY.md, the index Claude loads at each session start */
  index: boolean;
  path: string;
  name: string | null;
  description: string | null;
  type: string | null;
  /** the session that first wrote the memory, from its frontmatter */
  origin_session_id: string | null;
  kind: string | null;
  tool_name: string | null;
  tool_use_id: string | null;
  agent_id: string | null;
  prompt_id: string | null;
  sha256: string | null;
  /** relative to the session dir; null when the file was not copied */
  copy: string | null;
  at: string | null;
  /** memory-ledger: the kit's `_claude_memory.jsonl`; files-written: derived from the files-written index */
  source: "memory-ledger" | "files-written";
};

export type MemoryFrontmatter = Pick<MemoryNote, "name" | "description" | "type" | "origin_session_id">;

const PROJECTS = "/.claude/projects/";

/** The project key when `path` is a Claude memory file, else null. */
export function claudeMemoryProject(path: string, configDir: string | undefined = process.env.CLAUDE_CONFIG_DIR): string | null {
  if (!path.endsWith(".md")) return null;
  let rest: string | null = null;
  const at = path.lastIndexOf(PROJECTS);
  if (at >= 0) rest = path.slice(at + PROJECTS.length);
  else if (configDir) {
    const prefix = `${configDir.replace(/\/+$/, "")}/projects/`;
    if (path.startsWith(prefix)) rest = path.slice(prefix.length);
  }
  if (!rest) return null;
  const slash = rest.indexOf("/");
  if (slash <= 0) return null;
  return rest.slice(slash + 1).startsWith("memory/") ? rest.slice(0, slash) : null;
}

function unquote(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  return v.length >= 2 && /^(".*"|'.*')$/.test(v) ? v.slice(1, -1) : v;
}

/** name, description, type and originSessionId from the frontmatter at the top of `text`. */
export function parseMemoryFrontmatter(text: string): MemoryFrontmatter {
  const out: MemoryFrontmatter = { name: null, description: null, type: null, origin_session_id: null };
  const lines = text.split(/\r?\n/);
  if (lines[0] !== "---") return out;
  for (const l of lines.slice(1)) {
    if (l === "---") break;
    let m: RegExpExecArray | null;
    if (out.name === null && (m = /^name:(.*)$/.exec(l))) out.name = unquote(m[1]);
    else if (out.description === null && (m = /^description:(.*)$/.exec(l))) out.description = unquote(m[1]);
    else if (out.type === null && (m = /^[ \t]*type:(.*)$/.exec(l))) out.type = unquote(m[1]);
    else if (out.origin_session_id === null && (m = /^[ \t]*originSessionId:(.*)$/.exec(l))) out.origin_session_id = unquote(m[1]);
  }
  return out;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function fileOf(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** One line of `_claude_memory.jsonl`. */
export function memoryFromLedger(p: Record<string, unknown>, sessionId: string, at: string | null): MemoryNote | null {
  const path = str(p["path"]);
  const project = str(p["project"]) ?? (path ? claudeMemoryProject(path) : null);
  if (!path || !project) return null;
  const file = str(p["file"]) ?? fileOf(path);
  return {
    session_id: str(p["session_id"]) ?? sessionId,
    agent: str(p["agent"]) ?? "claude",
    project,
    file,
    index: typeof p["index"] === "boolean" ? (p["index"] as boolean) : file === "MEMORY.md",
    path,
    name: str(p["name"]),
    description: str(p["description"]),
    type: str(p["type"]),
    origin_session_id: str(p["origin_session_id"]),
    kind: str(p["kind"]),
    tool_name: str(p["tool_name"]),
    tool_use_id: str(p["tool_use_id"]),
    agent_id: str(p["agent_id"]),
    prompt_id: str(p["prompt_id"]),
    sha256: str(p["sha256"]),
    copy: str(p["copy"]),
    at: str(p["timestamp"]) ?? at,
    source: "memory-ledger"
  };
}

/** A files-written line whose path is a Claude memory file; its frontmatter is not read here. */
export function memoryFromFileWritten(f: FileWritten, sessionId: string): MemoryNote | null {
  const project = claudeMemoryProject(f.path);
  if (!project) return null;
  const file = fileOf(f.path);
  return {
    session_id: sessionId,
    agent: "claude",
    project,
    file,
    index: file === "MEMORY.md",
    path: f.path,
    name: null,
    description: null,
    type: null,
    origin_session_id: null,
    kind: f.kind,
    tool_name: f.tool_name,
    tool_use_id: f.tool_use_id,
    agent_id: f.agent_id,
    prompt_id: f.prompt_id,
    sha256: f.sha256,
    copy: f.copy && !(f.note ?? "").startsWith("not copied") ? f.copy : null,
    at: f.at,
    source: "files-written"
  };
}

/** The ledger's notes, then the derived ones no ledger line covers, oldest first. */
export function mergeMemories(ledger: MemoryNote[], derived: MemoryNote[]): MemoryNote[] {
  const seen = new Set(ledger.map((m) => `${m.tool_use_id}\0${m.path}`));
  const all = [...ledger, ...derived.filter((m) => !seen.has(`${m.tool_use_id}\0${m.path}`))];
  return all.sort((a, b) => (a.at ?? "￿").localeCompare(b.at ?? "￿"));
}

/** Fills a derived note's name, description, type and origin from its copy under `sessionDir`. */
export function withFrontmatter(note: MemoryNote, sessionDir: string): MemoryNote {
  if (note.name || note.description || note.type || !note.copy) return note;
  try {
    const text = readFileSync(join(sessionDir, note.copy), "utf8");
    return { ...note, ...parseMemoryFrontmatter(text) };
  } catch {
    return note;
  }
}

// ── across sessions ─────────────────────────────────────────────────────────

export type MemoryEntry = MemoryNote & {
  /** the newest copy's absolute path; null when it was not copied */
  copy_path: string | null;
  /** writes of this file the capture holds, and the sessions they came from */
  writes: number;
  sessions: number;
};

export type MemoryScan = {
  root: string;
  sessions_read: number;
  entries: MemoryEntry[];
  note: string;
};

export type MemoryScanOptions = {
  root?: string;
  /** keep the projects whose key contains this text */
  project?: string;
};

function jsonLines(path: string, mustContain: string): Record<string, unknown>[] {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return [];
  }
  const out: Record<string, unknown>[] = [];
  for (const line of text.split("\n")) {
    if (!line.includes(mustContain)) continue;
    try {
      const v = JSON.parse(line);
      if (v && typeof v === "object" && !Array.isArray(v)) out.push(v as Record<string, unknown>);
    } catch {
      // a torn line is skipped, as the reader does
    }
  }
  return out;
}

/** One session folder's memories, from its two ledgers, without reading its hook stream. */
export function sessionMemories(sessionDir: string, sessionId: string): MemoryNote[] {
  const ledger = jsonLines(join(sessionDir, "_claude_memory.jsonl"), "\"path\"")
    .map((p) => memoryFromLedger(p, sessionId, null))
    .filter((m): m is MemoryNote => m !== null);
  const derived = jsonLines(join(sessionDir, "_claude_files_written.jsonl"), "/memory/")
    .map((p) =>
      memoryFromFileWritten(
        {
          path: str(p["path"]) ?? "",
          kind: str(p["kind"]),
          tool_name: str(p["tool_name"]),
          tool_use_id: str(p["tool_use_id"]),
          agent_id: str(p["agent_id"]),
          prompt_id: str(p["prompt_id"]),
          size: typeof p["size"] === "number" ? (p["size"] as number) : null,
          sha256: str(p["sha256"]),
          copy: str(p["copy"]),
          note: str(p["note"]),
          at: str(p["timestamp"])
        },
        sessionId
      )
    )
    .filter((m): m is MemoryNote => m !== null);
  return mergeMemories(ledger, derived);
}

/** The newest copy of each memory file across the capture root. */
export function scanMemory(options: MemoryScanOptions = {}): MemoryScan {
  const root = options.root ?? process.env.MIADI_SESSIONDATA_ROOT ?? DEFAULT_SESSIONDATA_ROOT;
  if (!existsSync(/*turbopackIgnore: true*/ root) || !statSync(/*turbopackIgnore: true*/ root).isDirectory()) throw new Error(`no sessiondata root at ${root}`);
  const groups = new Map<string, { newest: MemoryNote; writes: number; sessions: Set<string> }>();
  let sessionsRead = 0;
  for (const entry of readdirSync(/*turbopackIgnore: true*/ root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = join(/*turbopackIgnore: true*/ root, entry.name);
    if (!existsSync(join(dir, "_claude_memory.jsonl")) && !existsSync(join(dir, "_claude_files_written.jsonl"))) continue;
    sessionsRead += 1;
    for (const m of sessionMemories(dir, entry.name)) {
      if (options.project && !m.project.includes(options.project)) continue;
      const key = `${m.agent}\0${m.project}\0${m.file}`;
      const g = groups.get(key);
      if (!g) groups.set(key, { newest: m, writes: 1, sessions: new Set([m.session_id]) });
      else {
        g.writes += 1;
        g.sessions.add(m.session_id);
        if ((m.at ?? "") >= (g.newest.at ?? "")) g.newest = m;
      }
    }
  }
  const entries: MemoryEntry[] = [...groups.values()].map((g) => {
    const dir = join(/*turbopackIgnore: true*/ root, g.newest.session_id);
    const note = withFrontmatter(g.newest, dir);
    return {
      ...note,
      copy_path: note.copy ? join(/*turbopackIgnore: true*/ dir, note.copy) : null,
      writes: g.writes,
      sessions: g.sessions.size
    };
  });
  entries.sort(
    (a, b) =>
      a.project.localeCompare(b.project) ||
      Number(b.index) - Number(a.index) ||
      (b.at ?? "").localeCompare(a.at ?? "")
  );
  return {
    root,
    sessions_read: sessionsRead,
    entries,
    note: "The newest copy of each file a session wrote. A memory file removed later is still listed: the capture does not see removals."
  };
}

export function renderMemoryScan(scan: MemoryScan): string[] {
  const projects = new Set(scan.entries.map((e) => e.project));
  const out = [
    `memory    ${scan.entries.length} file(s) in ${projects.size} project(s), from ${scan.sessions_read} session folder(s) under ${scan.root}`
  ];
  let current: string | null = null;
  for (const e of scan.entries) {
    if (e.project !== current) {
      current = e.project;
      out.push("", `${e.agent} · ${e.project}`);
    }
    const label = e.index ? "index" : (e.type ?? "memory");
    out.push(`  ${e.file}  ${label} · ${e.at ?? "?"} · session ${e.session_id} · ×${e.writes} in ${e.sessions} session(s)`);
    if (e.description) out.push(`    ${e.description}`);
    out.push(`    ${e.copy_path ?? "(not copied)"}`);
  }
  out.push("", scan.note);
  return out;
}
