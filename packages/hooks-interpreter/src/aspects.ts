// RISE aspect emission — the Interpreter's first output.
//
// NOT AN LLM CALL. Every aspect here is assembled deterministically from
// SessionProjection, the same way lib/plan-insight/generatePerspective.ts
// assembles its Mia/Miette synthesis from plan structure. Same input, same
// bytes out, no network, no key, no model. If an LLM pass is ever wired in it
// belongs above this module, not inside it — a caller can rewrite an aspect's
// prose, but the facts an aspect stands on must stay measurable.
//
// The four frames are RISE: Reverse Engineering · Intent · Specifications ·
// Exportation. Each aspect is capped at ASPECT_WORD_LIMIT words of RENDERED
// text (title plus body), and the cap is enforced by construction — the
// assembler adds a detail only while it fits — as well as checked by
// validateAspect(), which the test suite runs over every aspect of a real
// session.
//
// Creative orientation: each aspect names the DESIRED STATE the work advances
// toward. It does not describe a shortfall, and it does not rank the session.

import type { SessionProjection } from "./project";

export const ASPECT_WORD_LIMIT = 55;

export type RiseFrame =
  | "reverse-engineering"
  | "intent"
  | "specifications"
  | "exportation";

export type RiseLetter = "R" | "I" | "S" | "E";

export type Aspect = {
  frame: RiseFrame;
  letter: RiseLetter;
  title: string;
  body: string;
  /** words in `render(aspect)` — title and body together. */
  word_count: number;
  session_id: string;
  /** the canonical events this aspect was folded from. */
  derived_from: string[];
};

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function render(aspect: Aspect): string {
  return `${aspect.title}: ${aspect.body}`;
}

export type AspectValidation = { ok: boolean; word_count: number; reason?: string };

export function validateAspect(
  aspect: Aspect,
  limit: number = ASPECT_WORD_LIMIT
): AspectValidation {
  const count = countWords(render(aspect));
  if (count > limit) {
    return {
      ok: false,
      word_count: count,
      reason: `aspect "${aspect.title}" is ${count} words, over the ${limit}-word limit`
    };
  }
  if (aspect.body.trim().length === 0) {
    return { ok: false, word_count: count, reason: `aspect "${aspect.title}" has no body` };
  }
  return { ok: true, word_count: count };
}

/**
 * Fill a word budget: the desired-state sentence is guaranteed, details are
 * added only while they fit. This is why an aspect can never exceed the limit —
 * it is not truncated afterwards, it is never overfilled.
 */
function assemble(limit: number, desired: string, details: string[]): string {
  const reserved = countWords(desired);
  const kept: string[] = [];
  for (const detail of details) {
    const candidate = countWords([...kept, detail].join(" ")) + reserved;
    if (candidate <= limit) kept.push(detail);
  }
  return [...kept, desired].join(" ");
}

function shortPath(path: string, max = 3): string {
  const parts = path.split("/").filter(Boolean);
  return parts.length <= max ? path : `…/${parts.slice(-max).join("/")}`;
}

function topEntries(counts: Record<string, number>, n: number): string[] {
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name, count]) => `${name}×${count}`);
}

const READ_TOOLS = ["Read", "Grep", "Glob", "WebFetch", "WebSearch", "read_file", "search_file_content"];
const EXPORT_TOOL_HINTS = ["git ", "gh ", "npm publish", "npm run", "docker", "curl", "ssh"];

export function emitAspects(
  projection: SessionProjection,
  limit: number = ASPECT_WORD_LIMIT
): Aspect[] {
  const sessionId = projection.session_id;
  const budget = (title: string) => limit - countWords(`${title}:`);

  // ── R — Reverse Engineering ────────────────────────────────────────────────
  const readCount = READ_TOOLS.reduce(
    (sum, tool) => sum + (projection.tool_counts[tool] ?? 0),
    0
  );
  const readTargets = projection.tool_runs
    .filter((run) => READ_TOOLS.includes(run.tool) && run.target)
    .slice(0, 3)
    .map((run) => shortPath(run.target as string));
  const rTitle = "R · Reverse Engineering";
  const rAspect: Aspect = buildAspect(
    "reverse-engineering",
    "R",
    rTitle,
    assemble(
      budget(rTitle),
      "Desired state: the ground it builds on is read from the source, so current reality is named rather than recalled.",
      [
        `${readCount} reading call(s) across ${projection.agents.join(", ") || "one agent"}.`,
        readTargets.length > 0 ? `Touched ${readTargets.join(", ")}.` : ""
      ].filter(Boolean)
    ),
    sessionId,
    ["tool.before", "tool.after"]
  );

  // ── I — Intent ─────────────────────────────────────────────────────────────
  const mission = projection.mission?.text ?? null;
  const missionLine = mission ? `Mission: "${clip(mission, 18)}"` : "No captured prompt yet.";
  const iTitle = "I · Intent";
  const iAspect: Aspect = buildAspect(
    "intent",
    "I",
    iTitle,
    assemble(
      budget(iTitle),
      `Desired state: the human's aim stays legible while the run is long, steerable at ${projection.state.status}.`,
      [
        missionLine,
        projection.prompts.length > 1 ? `${projection.prompts.length} prompts in the turn.` : "",
        // The aspect carries the confidence with the number, in one word, or it
        // does not carry the number at all. "3 human redirections" and "3
        // ledger-flagged turns" are different claims about the human.
        projection.corrections.length > 0
          ? projection.classification.corrections.floor === "ledger-filename-only"
            ? `${projection.corrections.length} ledger-flagged turn(s), evidence weak.`
            : `${projection.corrections.length} human redirection(s) recorded.`
          : ""
      ].filter(Boolean)
    ),
    sessionId,
    ["prompt.submit", "feedback.corrective"]
  );

  // ── S — Specifications ─────────────────────────────────────────────────────
  const created = projection.creations.slice(0, 3).map((c) => shortPath(c.path, 2));
  const sTitle = "S · Specifications";
  const sAspect: Aspect = buildAspect(
    "specifications",
    "S",
    sTitle,
    assemble(
      budget(sTitle),
      "Desired state: intention becomes a written artefact a second reader can act on unaided.",
      [
        projection.plans_proposed.length > 0
          ? `${projection.plans_proposed.length} plan proposal(s) surfaced before code.`
          : "",
        projection.creations.length > 0
          ? `${projection.creations.length} file(s) written: ${created.join(", ")}.`
          : "No files written in this stream."
      ].filter(Boolean)
    ),
    sessionId,
    ["plan_or_pde.proposed", "tool.after"]
  );

  // ── E — Exportation ────────────────────────────────────────────────────────
  const exportRuns = projection.tool_runs.filter(
    (run) =>
      run.target !== null &&
      EXPORT_TOOL_HINTS.some((hint) => (run.target as string).startsWith(hint))
  );
  const eTitle = "E · Exportation";
  const eAspect: Aspect = buildAspect(
    "exportation",
    "E",
    eTitle,
    assemble(
      budget(eTitle),
      "Desired state: what was made here leaves the session as something the circle can use.",
      [
        `${projection.stops} response boundar(ies), ${topEntries(projection.tool_counts, 2).join(", ") || "no tools"}.`,
        // The publication index (0.5.0) names what actually left: pages, issues, commits.
        (projection.publications ?? []).length > 0
          ? `Published: ${topEntries(
              (projection.publications ?? []).reduce<Record<string, number>>((acc, p) => {
                acc[p.kind] = (acc[p.kind] ?? 0) + 1;
                return acc;
              }, {}),
              3
            ).join(", ")}.`
          : "",
        exportRuns.length > 0 ? `${exportRuns.length} outward call(s) observed.` : "",
        projection.state.status === "session-closed" ? "Session closed." : ""
      ].filter(Boolean)
    ),
    sessionId,
    ["assistant.stop", "tool.after", "session.end"]
  );

  return [rAspect, iAspect, sAspect, eAspect];
}

function clip(text: string, words: number): string {
  const parts = text.replace(/\s+/g, " ").trim().split(" ");
  return parts.length <= words ? parts.join(" ") : `${parts.slice(0, words).join(" ")}…`;
}

function buildAspect(
  frame: RiseFrame,
  letter: RiseLetter,
  title: string,
  body: string,
  sessionId: string,
  derivedFrom: string[]
): Aspect {
  const aspect: Aspect = {
    frame,
    letter,
    title,
    body,
    word_count: 0,
    session_id: sessionId,
    derived_from: derivedFrom
  };
  aspect.word_count = countWords(render(aspect));
  return aspect;
}
