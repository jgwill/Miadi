// Per-session digest — what an inventory needs to judge a session, in one bounded answer.
//
// The projection answers "what is this session becoming". The digest answers the
// inventory's questions: what was asked (human prompts, apart from messages between
// sessions), what the session said last (the main session's reply, never a subagent's),
// what landed (commits with whether an origin branch holds them, pushes), what it wrote,
// and when a human last typed into it. Every text is bounded, so reading a session costs
// a few thousand characters instead of the raw ledgers.
//
// Measured 2026-10-07 on gaia: three inventory agents reading raw JSONL and transcripts
// for four sessions each ran 39 to 48 turns and ended at 193k to 200k tokens of context.

import { execFileSync } from "node:child_process";
import { closeSync, existsSync, openSync, readSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

import { promptTextOf } from "./classify";
import { withFrontmatter } from "./memory";
import type { PromptImage, SessionProjection } from "./project";
import type { SessionCeremony } from "./sessions";
import { buildTodoTimeline, summarizeCounts } from "./todos";
import type { InterpreterEvent } from "./types";

/** Prompts that a harness or another session wrote, not a person. */
export const MACHINE_PROMPT =
  /^\s*(<cross-session-message\b|\[Cross-session idle notice\]|<task-notification>|<local-command-|<command-name>|<system-reminder>)/;

export const DIGEST_LIMITS = {
  promptChars: 200,
  recentPromptChars: 800,
  recentPrompts: 3,
  listedPrompts: 12,
  replyHeadChars: 600,
  replyTailChars: 1800,
  creations: 15,
  commits: 25,
  publications: 25,
  transcriptTailBytes: 4 * 1024 * 1024
} as const;

export type DigestPrompt = {
  seq: number;
  text: string;
  chars: number;
  read_full?: string;
  /** the harness's id for this prompt. Since 0.13.0. */
  prompt_id?: string;
  /** the images the person attached to this prompt, each an absolute path to open. Since 0.13.0. */
  images?: DigestImage[];
};

/** An image a person attached to a prompt (kit 0.1.50). Since 0.13.0. */
export type DigestImage = {
  index: number | null;
  /** absolute path of the kept image; null when it was listed and not kept */
  file: string | null;
  media_type: string | null;
  bytes: number | null;
  /** file: the original upload; transcript: decoded from the transcript, possibly downscaled */
  kept_from: string | null;
};

export type DigestCommit = {
  sha: string;
  branch: string | null;
  /** committed, amended, cherry-picked: the harness's own word when it wrote one */
  kind: string | null;
  subject: string | null;
  /**
   * gitOperation: the harness recorded it. stdout: parsed from git's output (older records).
   * index: only the session's publication index holds it (kit 0.1.12). Since 0.5.0.
   */
  source: "gitOperation" | "stdout" | "index";
  /** the tree the commit was made in, from `git -C`, a leading `cd`, or the record's cwd */
  dir: string | null;
  /** owner/repo from that tree's origin, when it can be read */
  repo: string | null;
  /** true: a remote-tracking branch holds it. false: none does (fetch to be sure). null: not checked. */
  on_origin: boolean | null;
  /**
   * When the sha is not on origin: true when the same change is on origin's default branch
   * under another sha (a rebase or a cherry-pick, by `git cherry`). null when not checked.
   */
  patch_on_origin: boolean | null;
  how: string;
};

export type DigestPush = { dir: string | null; branch: string | null; lines: string[] };

export type DigestPr = { number: number | null; url: string | null; action: string | null };

/** A page, issue, comment, pull request, release or package the session published. Since 0.5.0. */
export type DigestPublication = {
  kind: string;
  url: string | null;
  repo: string | null;
  /** an Artifact's title, a gh action (`issue create`), an npm version */
  label: string | null;
  prompt_id: string | null;
};

/** A memory file the session wrote (kit 0.1.25, or derived from the files-written index). Since 0.9.0. */
export type DigestMemory = {
  project: string;
  file: string;
  index: boolean;
  kind: string | null;
  name: string | null;
  type: string | null;
  description: string | null;
  copy: string | null;
};

export type SessionDigest = {
  session_id: string;
  session_dir: string;
  cwd: string | null;
  transcript_path: string | null;
  state: SessionProjection["state"];
  /** a Code Mode session's scripts and the calls made inside them; null outside Code Mode. Since 0.14.0. */
  code_mode: SessionProjection["code_mode"];
  window: { first_at: string | null; last_at: string | null; note: string };
  mission: DigestPrompt | null;
  prompts: {
    human: number;
    machine: number;
    /** the last human prompts, oldest first; the newest few carry more text */
    recent: DigestPrompt[];
  };
  last_reply: { text: string; chars: number; truncated: boolean } | null;
  /**
   * The plans the session proposed, oldest first: a plan tool's call, or a Codex Plan Mode plan
   * from the plans index with its file under the session dir. Since 0.12.0.
   */
  plans: { at: string | null; summary: string | null; path?: string }[];
  /**
   * Each TODO list the session kept (Task tools, TodoWrite, Codex update_plan): how many calls
   * shaped it and how it ended. `miadi-hooks-interpret todos <id>` shows every step. Since 0.17.0.
   */
  todos: { list: string; harness: string; calls: number; last_at: string | null; counts: Record<string, number>; open: string[] }[];
  /**
   * The last text turn typed into the session. A seat steering with tmux send-keys lands
   * here exactly as a person does, so `text` is kept to tell them apart; it is never
   * called "the human's" on the evidence of the transcript alone.
   */
  typed_last: { at: string | null; text: string | null; how: string };
  commits: DigestCommit[];
  pushes: DigestPush[];
  prs: DigestPr[];
  /** from the publication index (kit 0.1.12), commits and pushes left to their own lists. Since 0.5.0. */
  published: DigestPublication[];
  /** `copy` is the newest copy under the session dir, from the files-written index (0.5.0). */
  creations: { path: string; writes: number; copy?: string; kinds?: string[] }[];
  /** the files-written index in numbers; null when the session has none. Since 0.5.0. */
  files_written: { listed: number; copied: number; by_tool: Record<string, number> } | null;
  /** the memory files the session wrote, with their frontmatter read from the copy. Since 0.9.0. */
  memories: DigestMemory[];
  /**
   * The images people attached to prompts, by prompt, oldest first, the last
   * `listedPrompts` prompts that carried any. A prompt older than the `recent` list is
   * named here with the start of its text. null without an images index. Since 0.13.0.
   */
  images: {
    count: number;
    /** the folder they are kept in */
    folder: string;
    /** how many transcript lines carried images; `by_prompt` lists the last `listedPrompts` of them */
    prompts: number;
    by_prompt: {
      seq: number | null;
      prompt_id: string | null;
      message_uuid: string | null;
      at: string | null;
      /** the joined prompt's text, else the start of the line's own text */
      text: string | null;
      images: DigestImage[];
    }[];
    /** images joined to no captured prompt of this session */
    unmatched: number;
  } | null;
  /** who and where the session ran, from its binding line; null without one. Since 0.5.0. */
  binding: {
    name?: string;
    team?: string;
    episode?: string;
    tmux?: string;
    host?: string;
    /** the miadi-run mission: id, pinned prompt reference and trace reference */
    mission?: { id: string; prompt?: string; trace?: string };
    /** the ceremonies it was started for; `participation` once its place is written. Since 0.19.0. */
    ceremonies?: SessionCeremony[];
  } | null;
  subagent_replies: number;
  tool_counts: Record<string, number>;
};

export type DigestOptions = {
  /** check each commit against the tree's remote-tracking branches (default true) */
  checkGit?: boolean;
  promptReadFlags?: string;
};

function flat(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function clip(text: string, max: number): string {
  const f = flat(text);
  return f.length > max ? `${f.slice(0, max - 1)}…` : f;
}

/** Keep the opening and, above all, the end of a reply: the named next step lives there. */
export function headTail(text: string, head: number, tail: number): { text: string; truncated: boolean } {
  const t = text.trim();
  if (t.length <= head + tail) return { text: t, truncated: false };
  return { text: `${t.slice(0, head)}\n[… ${t.length - head - tail} chars …]\n${t.slice(-tail)}`, truncated: true };
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function commandOf(event: InterpreterEvent): string | null {
  const input = event.payload["tool_input"];
  if (input && typeof input === "object") return str((input as Record<string, unknown>)["command"]);
  return null;
}

function stdoutOf(event: InterpreterEvent): string {
  const response = event.payload["tool_response"];
  if (typeof response === "string") return response;
  if (response && typeof response === "object") {
    const r = response as Record<string, unknown>;
    return [str(r["stdout"]), str(r["stderr"])].filter(Boolean).join("\n");
  }
  return "";
}

/** The tree a git command ran in: `git -C <dir>`, else a leading `cd <dir>`, else the cwd. */
export function gitDirOf(command: string, cwd: string | null): string | null {
  const dashC = command.match(/git\s+-C\s+("[^"]+"|'[^']+'|\S+)/);
  if (dashC) return dashC[1].replace(/^["']|["']$/g, "");
  const cd = command.match(/(?:^|&&|;)\s*cd\s+("[^"]+"|'[^']+'|[^\s;&]+)/);
  if (cd) return cd[1].replace(/^["']|["']$/g, "");
  return cwd;
}

function gitOperationOf(event: InterpreterEvent): Record<string, Record<string, unknown>> | null {
  const response = event.payload["tool_response"];
  if (!response || typeof response !== "object") return null;
  const op = (response as Record<string, unknown>)["gitOperation"];
  return op && typeof op === "object" ? (op as Record<string, Record<string, unknown>>) : null;
}

const COMMIT_LINE = /^\[([^\]\s]+)(?: \(root-commit\))? ([0-9a-f]{7,40})\] (.+)$/gm;
const PUSH_LINE = /^\s*(?:[+*!=-]\s+)?[0-9a-f]{7,40}\.{2,3}[0-9a-f]{7,40}\s+\S+\s+->\s+\S+.*$|^\s*\*\s+\[new branch\]\s+\S+\s+->\s+\S+.*$/gm;

type FoundCommit = Pick<DigestCommit, "sha" | "branch" | "kind" | "subject" | "source">;

/** The subject git printed beside a sha: `[branch sha] subject` or `sha subject`. */
function subjectFor(sha: string, stdout: string): string | null {
  for (const raw of stdout.split("\n")) {
    const l = raw.trim();
    const m = l.match(/^(?:\[\S+(?: \(root-commit\))? )?([0-9a-f]{7,40})\]? (.+)$/);
    if (m && (m[1].startsWith(sha) || sha.startsWith(m[1]))) return m[2].trim();
  }
  return null;
}

/**
 * Commits a tool run made. Claude Code records `tool_response.gitOperation.commit` itself
 * (measured 2026-10-07: 706 such records on gaia); that is the source. Older records and
 * other agents fall back to git's `[branch sha] subject` line.
 */
export function commitsIn(event: InterpreterEvent): FoundCommit[] {
  const stdout = stdoutOf(event);
  const commit = gitOperationOf(event)?.["commit"];
  const sha = commit ? str(commit["sha"]) : null;
  if (sha) {
    return [{ sha, branch: str(commit?.["branch"]), kind: str(commit?.["kind"]), subject: subjectFor(sha, stdout), source: "gitOperation" }];
  }
  const command = commandOf(event);
  if (!command || !/\bgit\b[^|;&]*\bcommit\b/.test(command)) return [];
  const lines = [...stdout.matchAll(COMMIT_LINE)].map((m) => ({ sha: m[2], branch: m[1], kind: null, subject: m[3].trim(), source: "stdout" as const }));
  if (lines.length) return lines;
  // `git commit -q … && git log --oneline -1`: the harness records nothing for a quiet
  // commit (measured 2026-10-07), and the first `sha subject` line is the commit just made.
  const head = stdout.match(/^([0-9a-f]{7,12}) (.+)$/m);
  return head ? [{ sha: head[1], branch: null, kind: null, subject: head[2].trim(), source: "stdout" }] : [];
}

export function pushIn(event: InterpreterEvent): { branch: string | null; lines: string[] } | null {
  const push = gitOperationOf(event)?.["push"];
  const command = commandOf(event);
  const lines = command && /\bgit\b[^|;&]*\bpush\b/.test(command) ? [...stdoutOf(event).matchAll(PUSH_LINE)].map((m) => m[0].trim()) : [];
  if (!push && !lines.length) return null;
  return { branch: push ? str(push["branch"]) : null, lines };
}

export function prIn(event: InterpreterEvent): DigestPr | null {
  const pr = gitOperationOf(event)?.["pr"];
  if (!pr) return null;
  return { number: typeof pr["number"] === "number" ? (pr["number"] as number) : null, url: str(pr["url"]), action: str(pr["action"]) };
}

function git(dir: string, args: string[]): string {
  return execFileSync("git", ["-C", dir, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    timeout: 10_000
  }).trim();
}

/** origin's default branch: origin/HEAD, else origin/main, else origin/master. */
function originDefault(dir: string): string | null {
  try {
    return git(dir, ["rev-parse", "--abbrev-ref", "origin/HEAD"]);
  } catch {
    for (const ref of ["origin/main", "origin/master"]) {
      try {
        git(dir, ["rev-parse", "--verify", "-q", ref]);
        return ref;
      } catch {
        /* next */
      }
    }
  }
  return null;
}

/** Is this commit's change on the upstream under another sha? `git cherry` marks it "-". */
export function patchOnOrigin(sha: string, dir: string): { equivalent: boolean | null; upstream: string | null } {
  const upstream = originDefault(dir);
  if (!upstream) return { equivalent: null, upstream: null };
  try {
    const line = git(dir, ["cherry", upstream, sha, `${sha}~1`]);
    if (line.startsWith("-")) return { equivalent: true, upstream };
    if (line.startsWith("+")) return { equivalent: false, upstream };
  } catch {
    /* a root commit has no parent; git cherry cannot answer */
  }
  return { equivalent: null, upstream };
}

export function checkCommit(sha: string, dir: string | null): Pick<DigestCommit, "repo" | "on_origin" | "patch_on_origin" | "how"> & { subject?: string } {
  if (!dir || !existsSync(dir)) return { repo: null, on_origin: null, patch_on_origin: null, how: "tree not found on this host" };
  let repo: string | null = null;
  try {
    const url = git(dir, ["remote", "get-url", "origin"]);
    const m = url.match(/[:/]([^/:]+\/[^/]+?)(\.git)?$/);
    repo = m ? m[1] : url;
  } catch {
    return { repo: null, on_origin: null, patch_on_origin: null, how: "no origin remote" };
  }
  try {
    git(dir, ["cat-file", "-e", `${sha}^{commit}`]);
  } catch {
    return { repo, on_origin: null, patch_on_origin: null, how: "commit not in this tree (rewritten, or another clone)" };
  }
  let subject: string | undefined;
  try {
    subject = git(dir, ["log", "-1", "--format=%s", sha]) || undefined;
  } catch {
    subject = undefined;
  }
  try {
    const branches = git(dir, ["branch", "-r", "--contains", sha]).split("\n").map((b) => b.trim()).filter(Boolean);
    if (branches.length) return { repo, subject, on_origin: true, patch_on_origin: null, how: `held by ${branches.slice(0, 3).join(", ")}` };
    const patch = patchOnOrigin(sha, dir);
    if (patch.equivalent) {
      return { repo, subject, on_origin: false, patch_on_origin: true, how: `its change is on ${patch.upstream} under another sha (rebased or cherry-picked)` };
    }
    return { repo, subject, on_origin: false, patch_on_origin: patch.equivalent, how: "no remote-tracking branch holds it and its change is not on origin's default branch (fetch to be sure)" };
  } catch {
    return { repo, subject, on_origin: null, patch_on_origin: null, how: "git branch --contains failed" };
  }
}

function readTail(path: string, bytes: number): string {
  const size = statSync(path).size;
  const start = Math.max(0, size - bytes);
  const fd = openSync(path, "r");
  try {
    const buffer = Buffer.alloc(size - start);
    readSync(fd, buffer, 0, buffer.length, start);
    const text = buffer.toString("utf8");
    return start > 0 ? text.slice(text.indexOf("\n") + 1) : text;
  } finally {
    closeSync(fd);
  }
}

/**
 * A message the person typed, in a Codex rollout line: an `item_completed` UserMessage item
 * (Codex 0.16x) or a `user_message` event (earlier releases). The `role: "user"` response
 * items are not read: Codex puts its AGENTS.md instructions there too. Since 0.12.0.
 */
function codexTyped(raw: string): { at: string | null; text: string } | null {
  if (!raw.includes('"UserMessage"') && !raw.includes('"user_message"')) return null;
  let record: Record<string, unknown>;
  try {
    record = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (record["type"] !== "event_msg") return null;
  const payload = (record["payload"] ?? {}) as Record<string, unknown>;
  let text: string | null = null;
  if (payload["type"] === "user_message") text = str(payload["message"]);
  else if (payload["type"] === "item_completed") {
    const item = (payload["item"] ?? {}) as Record<string, unknown>;
    if (item["type"] !== "UserMessage" || !Array.isArray(item["content"])) return null;
    text = (item["content"] as unknown[]).map((part) => str((part as Record<string, unknown>)?.["text"]) ?? "").join(" ");
  }
  return text === null ? null : { at: str(record["timestamp"]), text };
}

/**
 * The last text typed into the session. Claude's hook records carry no time, so this
 * reads the tail of the transcript: the last main-thread user turn that is text, not a
 * tool result, not a meta record and not a message between sessions.
 */
export function typedLast(transcriptPath: string | null, tailBytes: number = DIGEST_LIMITS.transcriptTailBytes): SessionDigest["typed_last"] {
  if (!transcriptPath || !existsSync(transcriptPath)) return { at: null, text: null, how: "no transcript on this host" };
  let lines: string[];
  try {
    lines = readTail(transcriptPath, tailBytes).split("\n");
  } catch (error) {
    return { at: null, text: null, how: `transcript unreadable: ${String(error instanceof Error ? error.message : error)}` };
  }
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const raw = lines[i];
    const codex = codexTyped(raw);
    if (codex) {
      if (!codex.text.trim() || MACHINE_PROMPT.test(codex.text)) continue;
      return { at: codex.at, text: clip(codex.text, 160), how: `Codex rollout tail, last ${Math.round(tailBytes / 1048576)} MB` };
    }
    if (!raw.includes('"type":"user"')) continue;
    let record: Record<string, unknown>;
    try {
      record = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      continue;
    }
    if (record["type"] !== "user" || record["isMeta"] || record["isSidechain"]) continue;
    const content = (record["message"] as Record<string, unknown> | undefined)?.["content"];
    let text: string | null = null;
    if (typeof content === "string") text = content;
    else if (Array.isArray(content)) {
      if (content.some((part) => (part as Record<string, unknown>)?.["type"] === "tool_result")) continue;
      text = content.map((part) => str((part as Record<string, unknown>)?.["text"]) ?? "").join(" ");
    }
    if (!text || !text.trim() || MACHINE_PROMPT.test(text)) continue;
    return { at: str(record["timestamp"]), text: clip(text, 160), how: `transcript tail, last ${Math.round(tailBytes / 1048576)} MB` };
  }
  return { at: null, text: null, how: `no human turn in the last ${Math.round(tailBytes / 1048576)} MB of the transcript` };
}

export function buildDigest(
  projection: SessionProjection,
  events: InterpreterEvent[],
  options: DigestOptions = {}
): SessionDigest {
  const L = DIGEST_LIMITS;
  const checkGit = options.checkGit !== false;

  // Human prompts, in read order. File-append order within the prompt ledger is real.
  const human: { seq: number; text: string }[] = [];
  let machine = 0;
  for (const event of events) {
    if (event.canonical_event !== "prompt.submit") continue;
    const text = promptTextOf(event.payload);
    if (!text || !text.trim()) continue;
    if (MACHINE_PROMPT.test(text)) machine += 1;
    else human.push({ seq: event.seq, text: text.trim() });
  }
  const listed = human.slice(-L.listedPrompts);
  const promptBySeq = new Map(projection.prompts.map((p) => [p.seq, p]));
  const recent = listed.map((p, i) => {
    const prompt = promptBySeq.get(p.seq);
    const images = prompt?.images?.length ? prompt.images.map((im) => digestImage(im, projection.session_dir)) : undefined;
    const limit = i >= listed.length - L.recentPrompts ? L.recentPromptChars : L.promptChars;
    const capture = "'" + projection.session_dir.replaceAll("'", "'\\''") + "'";
    return {
      seq: p.seq,
      chars: p.text.length,
      text: clip(p.text, limit),
      ...(flat(p.text).length > limit ? { read_full: `miadi-hooks-interpret digest ${capture} --prompt ${p.seq}${options.promptReadFlags ?? ""}` } : {}),
      ...(prompt?.prompt_id ? { prompt_id: prompt.prompt_id } : {}),
      ...(images ? { images } : {})
    };
  });

  // An interrupted turn can stop without a reply. Keep the last main stop that recorded words.
  let replyText: string | null = null;
  for (let index = events.length - 1; index >= 0; index--) {
    const event = events[index]!;
    if (event.canonical_event !== "assistant.stop" || event.payload["agent_id"]) continue;
    replyText = str(event.payload["last_assistant_message"]);
    if (replyText) break;
  }
  const last_reply = replyText
    ? { ...headTail(replyText, L.replyHeadChars, L.replyTailChars), chars: replyText.length }
    : null;

  let cwd: string | null = null;
  let transcript: string | null = null;
  for (const event of events) {
    cwd = cwd ?? str(event.payload["cwd"]);
    if (!event.payload["agent_id"]) transcript = str(event.payload["transcript_path"]) ?? transcript;
  }

  const commits: DigestCommit[] = [];
  const pushes: DigestPush[] = [];
  const prs: DigestPr[] = [];
  const seen = new Set<string>();
  for (const event of events) {
    if (event.canonical_event !== "tool.after") continue;
    const command = commandOf(event);
    if (!command) continue;
    const dir = gitDirOf(command, str(event.payload["cwd"]));
    for (const c of commitsIn(event)) {
      if (seen.has(c.sha)) continue;
      seen.add(c.sha);
      commits.push({ ...c, subject: c.subject ? clip(c.subject, 120) : null, dir, repo: null, on_origin: null, patch_on_origin: null, how: "not checked" });
    }
    const push = pushIn(event);
    if (push) pushes.push({ dir, branch: push.branch, lines: push.lines.slice(0, 4) });
    const pr = prIn(event);
    if (pr) prs.push(pr);
  }
  // The publication index checked each commit in the tree it was made in, at capture
  // time: its tree is better evidence than a guess from the command, and a commit the
  // ledgers do not show (a quiet commit with no log line) is still listed.
  for (const p of projection.publications) {
    if (p.kind !== "commit") continue;
    const sha = str(p.detail["sha"]);
    if (!sha) continue;
    const dir = str(p.detail["dir"]);
    const known = commits.find((c) => c.sha.startsWith(sha) || sha.startsWith(c.sha));
    if (known) {
      if (dir) known.dir = dir;
      continue;
    }
    commits.push({
      sha,
      branch: str(p.detail["branch"]),
      kind: str(p.detail["commit_kind"]),
      subject: str(p.detail["subject"]) ? clip(str(p.detail["subject"]) as string, 120) : null,
      source: "index",
      dir,
      repo: p.repo,
      on_origin: null,
      patch_on_origin: null,
      how: "not checked"
    });
  }
  const kept = commits.slice(-L.commits);
  if (checkGit) {
    for (const c of kept) {
      const { subject, ...checked } = checkCommit(c.sha, c.dir);
      Object.assign(c, checked);
      if (!c.subject && subject) c.subject = clip(subject, 120);
    }
  }

  return {
    session_id: projection.session_id,
    session_dir: projection.session_dir,
    cwd,
    transcript_path: transcript,
    state: projection.state,
    code_mode: projection.code_mode,
    window: { first_at: projection.first_at, last_at: projection.last_at, note: projection.time_note },
    mission: projection.mission
      ? { seq: projection.mission.seq, chars: projection.mission.text.length, text: clip(projection.mission.text, L.recentPromptChars) }
      : null,
    prompts: { human: human.length, machine, recent },
    last_reply,
    plans: projection.plans_proposed.map((p) => ({ at: p.at, summary: p.summary, ...(p.path ? { path: p.path } : {}) })),
    todos: buildTodoTimeline(events).lists.map((l) => ({
      list: l.list,
      harness: l.harness,
      calls: l.steps.length,
      last_at: l.last_at,
      counts: l.counts,
      open: l.items.filter((i) => i.status !== "completed").map((i) => `${i.id ? `#${i.id} ` : ""}${i.text}`)
    })),
    typed_last: typedLast(transcript),
    commits: kept,
    pushes,
    prs,
    // Commits and pushes have their own lists, and so does a pull request the harness recorded.
    published: projection.publications
      .filter((p) => p.kind !== "commit" && p.kind !== "push" && !(p.kind === "pr" && p.url && prs.some((r) => r.url === p.url)))
      .slice(-L.publications)
      .map((p) => ({
        kind: p.kind,
        url: p.url,
        repo: p.repo,
        label:
          str(p.detail["title"]) ??
          str(p.detail["action"]) ??
          (str(p.detail["version"]) ? `${str(p.detail["package"]) ?? ""}@${str(p.detail["version"])}` : null),
        prompt_id: p.prompt_id
      })),
    creations: [...projection.creations]
      .sort((a, b) => b.writes - a.writes)
      .slice(0, L.creations)
      .map((c) => ({
        path: c.path,
        writes: c.writes,
        ...(c.copy ? { copy: c.copy } : {}),
        ...(c.kinds && c.kinds.length ? { kinds: c.kinds } : {})
      })),
    files_written: projection.files_written.length
      ? {
          listed: projection.files_written.length,
          copied: projection.files_written.filter((f) => f.copy && !(f.note ?? "").startsWith("not copied")).length,
          by_tool: projection.files_written.reduce<Record<string, number>>((acc, f) => {
            const t = f.tool_name ?? "unknown";
            acc[t] = (acc[t] ?? 0) + 1;
            return acc;
          }, {})
        }
      : null,
    memories: projection.memories.map((m) => {
      const n = withFrontmatter(m, projection.session_dir);
      return { project: n.project, file: n.file, index: n.index, kind: n.kind, name: n.name, type: n.type, description: n.description, copy: n.copy };
    }),
    binding: projection.binding
      ? {
          ...(projection.binding.name ? { name: projection.binding.name } : {}),
          ...(projection.binding.team ? { team: projection.binding.team.id } : {}),
          ...(projection.binding.episode ? { episode: projection.binding.episode.id } : {}),
          ...(projection.binding.recorded?.tmux ? { tmux: projection.binding.recorded.tmux } : {}),
          ...(projection.binding.host ? { host: projection.binding.host } : {}),
          ...(projection.binding.mission
            ? {
                mission: {
                  id: projection.binding.mission.id,
                  ...(projection.binding.mission.prompt ? { prompt: projection.binding.mission.prompt } : {}),
                  ...(projection.binding.mission.trace ? { trace: projection.binding.mission.trace } : {})
                }
              }
            : {}),
          ...(projection.binding.ceremonies ? { ceremonies: projection.binding.ceremonies } : {})
        }
      : null,
    images: digestImages(projection),
    subagent_replies: events.filter((e) => e.canonical_event === "subagent.stop").length,
    tool_counts: projection.tool_counts
  };
}

function digestImage(image: PromptImage, sessionDir: string): DigestImage {
  return {
    index: image.index,
    file: image.path ? join(sessionDir, image.path) : null,
    media_type: image.media_type,
    bytes: image.bytes,
    kept_from: image.kept_from
  };
}

function digestImages(projection: SessionProjection): SessionDigest["images"] {
  if (projection.images.length === 0) return null;
  // One group per transcript line: one prompt id can sit on many lines.
  const groups = new Map<string, PromptImage[]>();
  for (const image of projection.images) {
    const key = image.message_uuid ?? image.prompt_id ?? "?";
    const group = groups.get(key);
    if (group) group.push(image);
    else groups.set(key, [image]);
  }
  const promptBySeq = new Map(projection.prompts.map((p) => [p.seq, p]));
  const by_prompt = [...groups.values()].slice(-DIGEST_LIMITS.listedPrompts).map((group) => {
    const first = group[0] as PromptImage;
    const prompt = first.prompt_seq !== null ? promptBySeq.get(first.prompt_seq) : undefined;
    const text = prompt ? prompt.text.trim() : first.prompt_text;
    return {
      seq: first.prompt_seq,
      prompt_id: first.prompt_id,
      message_uuid: first.message_uuid,
      at: first.prompted_at ?? prompt?.at ?? null,
      text: text ? clip(text, DIGEST_LIMITS.promptChars) : null,
      images: [...group].sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map((im) => digestImage(im, projection.session_dir))
    };
  });
  return {
    count: projection.images.length,
    folder: join(projection.session_dir, "images"),
    prompts: groups.size,
    by_prompt,
    unmatched: projection.images.filter((im) => im.prompt_seq === null).length
  };
}

/** `01-a.jpg … 14-b.jpg in <folder>/`: the files of one prompt, short enough for a line. */
function imageLine(images: DigestImage[]): string {
  const files = images.map((im) => im.file).filter((f): f is string => f !== null);
  const kept = images.filter((im) => im.file === null).length;
  const from = [...new Set(images.map((im) => im.kept_from ?? "?"))].join("/");
  const names = files.map((f) => f.slice(dirname(f).length + 1));
  const shown = names.length <= 3 ? names.join(", ") : `${names[0]} … ${names[names.length - 1]}`;
  const folder = files.length ? dirname(files[0] as string) : "?";
  return `${images.length} image(s) · ${shown} in ${folder}/ · from ${from}${kept ? ` · ${kept} listed, not kept` : ""}`;
}

/** `miadi-ceremony://<id> as worker (participation p2)`: the address opens it, and the place is named in it. */
export function ceremonyLine(c: SessionCeremony): string {
  const place = c.participation ? `participation ${c.participation.split("/").pop()}` : "named, no participation written";
  return `miadi-ceremony://${c.id}${c.role ? ` as ${c.role}` : ""} (${place})`;
}

export function renderDigest(d: SessionDigest): string[] {
  const out: string[] = [];
  out.push(`session   ${d.session_id}`);
  out.push(`cwd       ${d.cwd ?? "?"}`);
  if (d.binding) {
    const b = d.binding;
    out.push(`binding   ${[b.name, b.team && `team ${b.team}`, b.episode && `episode ${b.episode}`, b.tmux && `pane ${b.tmux}`, b.host].filter(Boolean).join(" · ") || "(no fields)"}`);
    for (const c of b.ceremonies ?? []) out.push(`ceremony  ${ceremonyLine(c)}`);
    if (b.mission) out.push(`launched  by miadi-run mission ${b.mission.id} · prompt ${b.mission.prompt ?? "?"} · trace ${b.mission.trace ?? "?"}`);
  }
  out.push(`state     ${d.state.status} — ${d.state.detail}`);
  if (d.code_mode) {
    const c = d.code_mode;
    const byTool = Object.entries(c.calls_by_tool).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(", ");
    out.push(`code mode ${c.scripts} script(s), ${c.scripts_ended} ended · ${c.calls} call(s) inside them${byTool ? ` (${byTool})` : ""}${c.refused ? ` · ${c.refused} refused` : ""} · ${c.waits} wait(s)`);
  }
  out.push(`window    ${d.window.first_at ?? "?"} → ${d.window.last_at ?? "?"}`);
  out.push(`typed     ${d.typed_last.at ?? "unknown"} — the last text typed in, by a person or a seat (${d.typed_last.how})`);
  if (d.typed_last.text) out.push(`          "${d.typed_last.text}"`);
  out.push("");
  out.push(`mission   ${d.mission ? d.mission.text : "(no prompt captured)"}`);
  out.push(`prompts   ${d.prompts.human} from a person, ${d.prompts.machine} from sessions or the harness; the last ${d.prompts.recent.length}:`);
  for (const p of d.prompts.recent) {
    out.push(`  #${p.seq} ${p.text}`);
    if (p.read_full) out.push(`      Read the whole prompt: ${p.read_full}`);
    if (p.images?.length) out.push(`      ↳ ${imageLine(p.images)}`);
  }
  if (d.images) {
    const shown = new Set(d.prompts.recent.filter((p) => p.images?.length).map((p) => p.seq));
    const older = d.images.by_prompt.filter((g) => g.seq === null || !shown.has(g.seq));
    const listed = d.images.prompts > d.images.by_prompt.length ? ` (the last ${d.images.by_prompt.length} listed)` : "";
    out.push(`images    ${d.images.count} attached to ${d.images.prompts} prompt(s)${listed} · ${d.images.folder}/${d.images.unmatched ? ` · ${d.images.unmatched} joined to no captured prompt` : ""}`);
    for (const g of older) {
      const label = g.text ? `"${clip(g.text, 120)}"` : `(prompt ${g.prompt_id ?? "?"})`;
      out.push(`  #${g.seq ?? "?"} ${g.at ?? "?"} ${label}${g.seq === null ? " · not a captured prompt of this session" : ""}`);
      out.push(`      ↳ ${imageLine(g.images)}`);
    }
  }
  out.push("");
  if (d.last_reply) {
    out.push(`last reply (${d.last_reply.chars} chars${d.last_reply.truncated ? ", middle cut" : ""}):`);
    for (const l of d.last_reply.text.split("\n")) out.push(`  ${l}`);
  } else out.push("last reply (none captured)");
  if (d.plans.length > 0) {
    out.push(`plans     ${d.plans.length} proposed; the last ${Math.min(d.plans.length, 3)}:`);
    for (const p of d.plans.slice(-3)) out.push(`  ${p.at ?? "?"} ${p.summary ?? "(untitled)"}${p.path ? ` · ${p.path}` : ""}`);
  }
  for (const t of d.todos ?? []) {
    out.push(`todos     ${t.list} (${t.harness}): ${t.calls} call${t.calls === 1 ? "" : "s"}, ends ${summarizeCounts(t.counts)}`);
    for (const o of t.open.slice(0, 5)) out.push(`  open: ${o}`);
    if (t.open.length > 5) out.push(`  … ${t.open.length - 5} more open`);
  }
  out.push("");
  out.push(`commits   ${d.commits.length}`);
  for (const c of d.commits) {
    const mark =
      c.on_origin === true ? "on origin" : c.patch_on_origin === true ? "rebased, change on origin" : c.on_origin === false ? "NOT ON ORIGIN" : "unchecked";
    out.push(`  ${c.sha} ${c.repo ?? c.dir ?? "?"}${c.branch ? ` [${c.branch}]` : ""}${c.kind && c.kind !== "committed" ? ` ${c.kind}` : ""} ${mark} · ${c.subject ?? "(no subject)"}${c.on_origin === true ? "" : ` (${c.how})`}`);
  }
  out.push(`pushes    ${d.pushes.length}`);
  for (const p of d.pushes) out.push(`  ${p.dir ?? "?"} → ${p.branch ?? "?"}${p.lines.length ? ` · ${p.lines.join(" · ")}` : ""}`);
  if (d.prs.length) {
    out.push(`prs       ${d.prs.length}`);
    for (const p of d.prs) out.push(`  #${p.number ?? "?"} ${p.action ?? ""} ${p.url ?? ""}`.trimEnd());
  }
  if (d.published.length) {
    out.push(`published ${d.published.length}`);
    for (const p of d.published) out.push(`  ${p.kind} ${p.url ?? "?"}${p.label ? ` · ${p.label}` : ""}`);
  }
  out.push(`created   ${d.creations.length} path(s)${d.files_written ? ` · files-written index: ${d.files_written.listed} listed, ${d.files_written.copied} copied (${Object.entries(d.files_written.by_tool).map(([t, n]) => `${t} ${n}`).join(", ")})` : ""}`);
  for (const c of d.creations) out.push(`  · ${c.path} ×${c.writes}${c.kinds ? ` ${c.kinds.join("/")}` : ""}${c.copy ? ` → ${c.copy}` : ""}`);
  if (d.memories.length) {
    out.push(`memory    ${d.memories.length} memory file(s) written · ${[...new Set(d.memories.map((m) => m.project))].join(", ")}`);
    for (const m of d.memories) {
      out.push(`  · ${m.file} ${m.kind ?? "?"} · ${m.index ? "index" : (m.type ?? "memory")}${m.description ? ` — ${clip(m.description, 140)}` : ""}${m.copy ? ` → ${m.copy}` : ""}`);
    }
  }
  out.push(`subagents ${d.subagent_replies} subagent repl${d.subagent_replies === 1 ? "y" : "ies"}`);
  return out;
}
