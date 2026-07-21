// Session-folder discovery for Miette plan perspectives.
//
// The ExitPlanMode hook pipeline writes plans and Miette's relational
// perspective into <sessiondata root>/<session_id>/plans/. Until now reaching a
// perspective meant knowing the session UUID and navigating by hand. This
// module turns a sessiondata root into typed records any consumer — an API
// route, a Telegram bot, a mobile shortcut — can list and lift into
// miadi.miette.perspective.ready events.

import * as fs from "node:fs";
import * as path from "node:path";

import {
  buildMiettePerspectiveReadyEvent,
  type PlanReviewEventEnvelope,
  type PlanReviewSource
} from "./plans";

export const PERSPECTIVE_FILENAME = "miette_perspective.md";

export type PlanPerspectiveRecord = {
  session_id: string;
  session_dir: string;
  perspective_path: string;
  /** All plan snapshots in the session's plans/ dir, oldest first. */
  plan_paths: string[];
  latest_plan_path?: string;
  /** Perspective file mtime, ISO 8601. */
  modified_at: string;
};

export function discoverPlanPerspectives(rootDir: string): PlanPerspectiveRecord[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(rootDir, { withFileTypes: true });
  } catch {
    return [];
  }

  const records: PlanPerspectiveRecord[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const sessionDir = path.join(rootDir, entry.name);
    const plansDir = path.join(sessionDir, "plans");
    const perspectivePath = path.join(plansDir, PERSPECTIVE_FILENAME);

    let perspectiveStat: fs.Stats;
    try {
      perspectiveStat = fs.statSync(perspectivePath);
    } catch {
      continue;
    }
    if (!perspectiveStat.isFile()) continue;

    let planPaths: string[] = [];
    try {
      planPaths = fs
        .readdirSync(plansDir)
        .filter((name) => name.startsWith("session_") && name.endsWith(".md"))
        .sort()
        .map((name) => path.join(plansDir, name));
    } catch {
      planPaths = [];
    }

    records.push({
      session_id: entry.name,
      session_dir: sessionDir,
      perspective_path: perspectivePath,
      plan_paths: planPaths,
      latest_plan_path: planPaths[planPaths.length - 1],
      modified_at: perspectiveStat.mtime.toISOString()
    });
  }

  return records.sort((a, b) => b.modified_at.localeCompare(a.modified_at));
}

export type PerspectiveReadyFromRecordOptions = {
  episode_key: string;
  source: PlanReviewSource;
  /** tmux pane that presented the plan, when known; defaults to "unknown". */
  plan_pane_id?: string;
  event_id?: string;
  occurred_at?: string;
};

// The session UUID doubles as the Langfuse trace id (pipeline convention), so a
// discovered record carries everything a perspective.ready event needs.
export function perspectiveReadyEventFromRecord(
  record: PlanPerspectiveRecord,
  options: PerspectiveReadyFromRecordOptions
): PlanReviewEventEnvelope {
  return buildMiettePerspectiveReadyEvent({
    episode_key: options.episode_key,
    source: options.source,
    event_id: options.event_id,
    occurred_at: options.occurred_at ?? record.modified_at,
    provenance: {
      source_session_id: record.session_id,
      trace_id: record.session_id,
      plan_pane_id: options.plan_pane_id ?? "unknown",
      plan_path: record.latest_plan_path ?? record.perspective_path,
      perspective_path: record.perspective_path,
      source_cwd: record.session_dir
    }
  });
}
