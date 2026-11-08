// Launch/output correlation for dispatched subagents.
//
// Layout, as the harness actually writes it:
//   <session>/agents/<agent_id>.launch.json    the dispatch manifest (prompt, type, cwd)
//   <session>/agents/<agent_id>.output.md      the returned report, YAML frontmatter first
//   <session>/agents/<agent_id>.prompt.txt     the prompt as sent (not always present)
//   <session>/agents/<agent_id>.transcript.jsonl the lane's own stream (not always present)
//
// MEASURED 2026-08-15 across /src/_sessiondata (re-measured; the brief's figures
// were a day stale and the tree is live):
//   813 launch manifests · 1,728 outputs · 586 prompt files · 804 transcripts
//   924 outputs with NO manifest · 9 manifests with NO output
//
// So MOST returned agent work has no dispatch record. That is the interesting
// half, not an error to filter: an output without a manifest is a lane whose
// brief was never written down. It is surfaced as `orphan_outputs`, a named
// field, and it is never dropped silently.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { resolveSessionDir } from "./read";

export type AgentLaunch = {
  agent_id: string;
  description: string | null;
  prompt: string | null;
  subagent_type: string | null;
  status: string | null;
  run_in_background: boolean | null;
  output_file: string | null;
  launched_at: string | null;
  cwd: string | null;
  manifest_path: string;
  /** true when the JSON could not be parsed; the file is still reported. */
  unreadable: boolean;
};

export type AgentOutput = {
  agent_id: string;
  agent_type: string | null;
  description: string | null;
  completed_at: string | null;
  session_id: string | null;
  transcript: string | null;
  /** everything after the frontmatter block. */
  body: string;
  body_bytes: number;
  output_path: string;
  frontmatter: Record<string, string>;
};

export type AgentPairState =
  | "launched-and-returned"
  | "launched-no-output"
  | "output-without-manifest";

export type AgentPair = {
  agent_id: string;
  state: AgentPairState;
  launch: AgentLaunch | null;
  output: AgentOutput | null;
  prompt_file: string | null;
  transcript_file: string | null;
};

export type AgentCorrelation = {
  session_id: string;
  agents_dir: string;
  exists: boolean;
  /** manifest + output, joined on agent_id. */
  pairs: AgentPair[];
  /** an output whose dispatch manifest does not exist. NEVER dropped. */
  orphan_outputs: AgentPair[];
  /** a manifest whose output has not landed. */
  pending_launches: AgentPair[];
  counts: {
    manifests: number;
    outputs: number;
    paired: number;
    orphan_outputs: number;
    pending_launches: number;
  };
};

/**
 * Minimal YAML frontmatter reader — `key: value` lines between `---` fences.
 * Deliberately not a YAML parser: these blocks are machine-written and flat, and
 * a real parser would be a dependency for six keys. Nested or multi-line values
 * are kept as their raw right-hand side rather than guessed at.
 */
export function parseFrontmatter(text: string): {
  frontmatter: Record<string, string>;
  body: string;
} {
  if (!text.startsWith("---")) return { frontmatter: {}, body: text };
  const lines = text.split("\n");
  let end = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === "---") {
      end = i;
      break;
    }
  }
  if (end === -1) return { frontmatter: {}, body: text };

  const frontmatter: Record<string, string> = {};
  for (const line of lines.slice(1, end)) {
    const m = /^([A-Za-z0-9_.-]+):\s*(.*)$/.exec(line);
    if (!m) continue;
    let value = m[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length > 1) ||
      (value.startsWith("'") && value.endsWith("'") && value.length > 1)
    ) {
      value = value.slice(1, -1);
    }
    frontmatter[m[1]] = value;
  }
  return { frontmatter, body: lines.slice(end + 1).join("\n") };
}

function readLaunch(path: string, agentId: string): AgentLaunch {
  let raw: Record<string, unknown> = {};
  let unreadable = false;
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      raw = parsed as Record<string, unknown>;
    } else {
      unreadable = true;
    }
  } catch {
    unreadable = true;
  }
  const s = (key: string): string | null => {
    const value = raw[key];
    return typeof value === "string" && value.length > 0 ? value : null;
  };
  const background = raw["run_in_background"];
  return {
    agent_id: s("agent_id") ?? agentId,
    description: s("description"),
    prompt: s("prompt"),
    subagent_type: s("subagent_type"),
    status: s("status"),
    run_in_background:
      typeof background === "boolean"
        ? background
        : typeof background === "string"
          ? /^true$/i.test(background)
          : null,
    output_file: s("output_file"),
    launched_at: s("launched_at"),
    cwd: s("cwd"),
    manifest_path: path,
    unreadable
  };
}

function readOutput(path: string, agentId: string): AgentOutput {
  let text = "";
  try {
    text = readFileSync(path, "utf8");
  } catch {
    text = "";
  }
  const { frontmatter, body } = parseFrontmatter(text);
  const fm = (key: string): string | null => frontmatter[key] ?? null;
  return {
    agent_id: fm("agent_id") ?? agentId,
    agent_type: fm("agent_type"),
    description: fm("description"),
    completed_at: fm("completed_at"),
    session_id: fm("session_id"),
    transcript: fm("transcript"),
    body,
    body_bytes: Buffer.byteLength(body, "utf8"),
    output_path: path,
    frontmatter
  };
}

export type AgentCounts = {
  manifests: number;
  outputs: number;
  paired: number;
  orphan_outputs: number;
  pending_launches: number;
};

/**
 * Counts only, from filenames alone — no file is opened.
 *
 * `correlateAgents` reads every `.output.md` and every manifest to build the
 * pairs, which is right for one session and wrong for a fleet: across the root
 * there are 1,728 output files, and a cross-session view that only needs
 * "how many orphans" should not pay to parse all of them. The join is on the
 * filename stem either way, so the counts are identical — this is the same
 * arithmetic without the reads.
 */
export function countAgents(idOrDir: string, root?: string): AgentCounts {
  const empty: AgentCounts = {
    manifests: 0,
    outputs: 0,
    paired: 0,
    orphan_outputs: 0,
    pending_launches: 0
  };
  const agentsDir = join(resolveSessionDir(idOrDir, root), "agents");
  if (!existsSync(agentsDir)) return empty;

  let names: string[];
  try {
    names = readdirSync(agentsDir);
  } catch {
    return empty;
  }

  const launches = new Set<string>();
  const outputs = new Set<string>();
  for (const name of names) {
    if (name.endsWith(".launch.json")) launches.add(name.slice(0, -".launch.json".length));
    else if (name.endsWith(".output.md")) outputs.add(name.slice(0, -".output.md".length));
  }
  let paired = 0;
  for (const id of outputs) if (launches.has(id)) paired += 1;

  return {
    manifests: launches.size,
    outputs: outputs.size,
    paired,
    orphan_outputs: outputs.size - paired,
    pending_launches: launches.size - paired
  };
}

export function correlateAgents(idOrDir: string, root?: string): AgentCorrelation {
  const sessionDir = resolveSessionDir(idOrDir, root);
  const agentsDir = join(sessionDir, "agents");
  const sessionId = sessionDir.split("/").filter(Boolean).pop() ?? sessionDir;

  const empty: AgentCorrelation = {
    session_id: sessionId,
    agents_dir: agentsDir,
    exists: false,
    pairs: [],
    orphan_outputs: [],
    pending_launches: [],
    counts: {
      manifests: 0,
      outputs: 0,
      paired: 0,
      orphan_outputs: 0,
      pending_launches: 0
    }
  };
  if (!existsSync(agentsDir)) return empty;

  let names: string[] = [];
  try {
    names = readdirSync(agentsDir).sort();
  } catch {
    return empty;
  }

  const launches = new Map<string, AgentLaunch>();
  const outputs = new Map<string, AgentOutput>();
  const promptFiles = new Map<string, string>();
  const transcriptFiles = new Map<string, string>();

  for (const name of names) {
    if (name.endsWith(".launch.json")) {
      const id = name.slice(0, -".launch.json".length);
      launches.set(id, readLaunch(join(agentsDir, name), id));
    } else if (name.endsWith(".output.md")) {
      const id = name.slice(0, -".output.md".length);
      outputs.set(id, readOutput(join(agentsDir, name), id));
    } else if (name.endsWith(".prompt.txt")) {
      promptFiles.set(name.slice(0, -".prompt.txt".length), join(agentsDir, name));
    } else if (name.endsWith(".transcript.jsonl")) {
      transcriptFiles.set(name.slice(0, -".transcript.jsonl".length), join(agentsDir, name));
    }
  }

  const ids = [...new Set([...launches.keys(), ...outputs.keys()])].sort();
  const pairs: AgentPair[] = [];
  const orphans: AgentPair[] = [];
  const pending: AgentPair[] = [];

  for (const id of ids) {
    const launch = launches.get(id) ?? null;
    const output = outputs.get(id) ?? null;
    const state: AgentPairState =
      launch && output
        ? "launched-and-returned"
        : launch
          ? "launched-no-output"
          : "output-without-manifest";
    const pair: AgentPair = {
      agent_id: id,
      state,
      launch,
      output,
      prompt_file: promptFiles.get(id) ?? null,
      transcript_file: transcriptFiles.get(id) ?? null
    };
    pairs.push(pair);
    if (state === "output-without-manifest") orphans.push(pair);
    if (state === "launched-no-output") pending.push(pair);
  }

  return {
    session_id: sessionId,
    agents_dir: agentsDir,
    exists: true,
    pairs,
    orphan_outputs: orphans,
    pending_launches: pending,
    counts: {
      manifests: launches.size,
      outputs: outputs.size,
      paired: pairs.filter((p) => p.state === "launched-and-returned").length,
      orphan_outputs: orphans.length,
      pending_launches: pending.length
    }
  };
}
