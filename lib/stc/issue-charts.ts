/**
 * One chart per GitHub issue, written through coaia-narrative's own writer.
 *
 * Until 2026-09-28 every issue event became one line appended to the current
 * reality of a single chart per repository (addChartObservation, by hand), so a
 * repository's chart read as a webhook log: 653 lines in jgwill-Miadi.jsonl, and
 * not a chart anything could project. Now each issue is its own chart, found again
 * by the issue it records, with its task list as action steps; closing resolves it.
 * The mapping belongs to the package (coaia-narrative/writer), so every service
 * that records issues records them the same way.
 *
 * The charts go to a file of their own beside the workspace's legacy chart:
 *   <workspace>/.coaia/<owner>-<repo>.issues.coaia-narrative.jsonl
 * so a repository's issue charts can be read, checked and projected without the
 * log-shaped chart the other bots still write to. Only this module writes it.
 *
 * Ref: jgwill/Miadi#679 (point 14), miadisabelle/asterion#9
 */

import path from 'path';
import fs from 'fs';
import {
  KnowledgeGraphManager,
  githubIssueEventFromPayload,
  githubSubIssueEventFromPayload,
  recordGithubIssueEvent,
  recordGithubSubIssueEvent,
  recordable,
  type GithubIssueEventResult,
  type GithubSubIssueEventResult,
} from 'coaia-narrative/writer';
import { resolveWorkspace } from './workspace-resolver';

export const ISSUE_CHARTS_SUFFIX = '.issues.coaia-narrative.jsonl';

export function issueChartsPath(workspacePath: string, repository: string): string {
  return path.join(workspacePath, '.coaia', `${repository.replace('/', '-')}${ISSUE_CHARTS_SUFFIX}`);
}

// Webhook deliveries for one repository can arrive together (opened and milestoned
// fire at once). Each write loads and saves the whole file, so writes to one file
// run one after another in this process. The /stc-config panel's edits
// (app/api/stc/chart-memory) queue here too, keyed by the same path.
const queues = new Map<string, Promise<unknown>>();
export function serialised<T>(key: string, work: () => Promise<T>): Promise<T> {
  const previous = queues.get(key) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(work);
  queues.set(key, next);
  const forget = () => { if (queues.get(key) === next) queues.delete(key); };
  next.then(forget, forget);
  return next;
}

export type IssueEventOutcome =
  | ({ success: true; chartPath: string } & GithubIssueEventResult)
  | { success: false; error: string; status: number };

/**
 * Record one GitHub issue event for a repository with an STC workspace.
 * payload: the webhook body, in GitHub's shape or Miadi's ETL shape.
 * action/subject/actor override what the payload carries (hooks pass them from their env).
 */
export async function recordIssueEvent(
  repository: string,
  payload: unknown,
  overrides: { action?: string; subject?: string | null; actor?: string | null } = {}
): Promise<IssueEventOutcome> {
  const resolved = resolveWorkspace(repository);
  if (!resolved || !resolved.exists) {
    return { success: false, error: `No STC workspace for ${repository}`, status: 404 };
  }
  const event = githubIssueEventFromPayload(payload, overrides.action);
  if (!event) {
    return { success: false, error: 'Not an issue event (or a pull request)', status: 422 };
  }
  if (event.repository.toLowerCase() !== repository.toLowerCase()) {
    return { success: false, error: `The payload is about ${event.repository}, not ${repository}`, status: 422 };
  }
  if (overrides.subject) event.subject = overrides.subject;
  if (overrides.actor) event.actor = overrides.actor;
  // A comment's words go into the chart only when the repository is public: the
  // thread is already readable by anyone there, and a chart file can travel further
  // (Asterion projects registered files to public sites). Private threads keep
  // who and when, never what. GitHub says `private`, Miadi's ETL says `isPrivate`.
  const repo = (payload as any)?.repository;
  const isPublic = repo?.private === false || repo?.isPrivate === false;

  const chartPath = issueChartsPath(resolved.workspace.localPath, repository);
  fs.mkdirSync(path.dirname(chartPath), { recursive: true });
  return serialised(chartPath, async () => {
    const manager = new KnowledgeGraphManager(chartPath);
    const result = await recordGithubIssueEvent(manager, event, { commentText: isPublic ? 'include' : 'author-only' });
    return { success: true as const, chartPath, ...result };
  });
}

export type SubIssueEventOutcome =
  | ({ success: true; chartPath: string } & GithubSubIssueEventResult)
  | { success: false; error: string; status: number };

/**
 * Record a GitHub sub-issue link for the repository the event was delivered to:
 * the sub-issue's chart is telescoped under its parent's chart in that repository's
 * issue charts file. GitHub sends each link twice (sub_issue_* to the parent's
 * repository, parent_issue_* to the child's); only the sub_issue_* half is recorded.
 */
export async function recordSubIssueEvent(
  repository: string,
  payload: unknown,
  action?: string
): Promise<SubIssueEventOutcome> {
  const resolved = resolveWorkspace(repository);
  if (!resolved || !resolved.exists) {
    return { success: false, error: `No STC workspace for ${repository}`, status: 404 };
  }
  const event = githubSubIssueEventFromPayload(payload, action);
  if (!event) return { success: false, error: 'Not a sub-issue event', status: 422 };
  if (!event.action.startsWith('sub_issue_')) {
    return { success: false, error: 'The parent_issue_* half of a link is recorded from its sub_issue_* half', status: 202 };
  }
  const chartPath = issueChartsPath(resolved.workspace.localPath, repository);
  fs.mkdirSync(path.dirname(chartPath), { recursive: true });
  return serialised(chartPath, async () => {
    const manager = new KnowledgeGraphManager(chartPath);
    const result = await recordGithubSubIssueEvent(manager, event);
    return { success: true as const, chartPath, ...result };
  });
}

export interface SteerNote {
  bot: string;
  issueNumber: number;
  issueTitle?: string | null;
  author?: string | null;
  eventType?: string | null;
  /** The tmux session the steer goes to, when one was resolved. */
  seat?: string | null;
}

/**
 * The chart a steer on an issue hands its seat: that issue's own chart (P3). The
 * steer adds one dated line naming the bot and who asked. What was said is not
 * copied: the comment is already on this chart from the issue_comment hook, with
 * its words only for a public repository. When this file holds no chart for the
 * issue yet (it predates the webhook writes), one is made from what the steer
 * knows and marked a stub, so the issue's next event fills in its title and task
 * list. Ref: jgwill/Miadi#679
 */
export async function noteSteerOnIssueChart(
  repository: string,
  note: SteerNote
): Promise<{ chartId: string; chartPath: string; created: boolean } | null> {
  const resolved = resolveWorkspace(repository);
  if (!resolved || !resolved.exists) return null;
  const [owner, repo] = repository.split('/');
  if (!owner || !repo || !Number.isInteger(note.issueNumber) || note.issueNumber <= 0) return null;
  const chartPath = issueChartsPath(resolved.workspace.localPath, repository);
  fs.mkdirSync(path.dirname(chartPath), { recursive: true });
  return serialised(chartPath, async () => {
    const manager = new KnowledgeGraphManager(chartPath);
    const ref = `${repository}#${note.issueNumber}`;
    const day = new Date().toISOString().slice(0, 10);
    let chartId = await manager.findChartByGithubIssue(owner, repo, note.issueNumber);
    let created = false;
    if (!chartId) {
      const title = recordable((note.issueTitle || '').trim()).slice(0, 300) || `Issue ${ref}`;
      ({ chartId } = await manager.createStructuralTensionChart(
        title,
        `${ref} is known here through a steer of @${note.bot} on ${day}; its own events fill in the rest.`,
        new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
        [],
        undefined,
        ref,
        { orientation: 'flag' }
      ));
      await manager.updateChartMetadata(chartId, { stub: true });
      created = true;
    }
    const who = note.author ? ` by @${note.author.replace(/^@/, '')}` : '';
    const what = note.eventType ? ` (${note.eventType})` : '';
    const seat = note.seat ? `; the steer went to ${note.seat}` : '';
    await manager.updateCurrentReality(chartId, [`${day}: @${note.bot} was asked${who}${what}${seat}.`]);
    return { chartId, chartPath, created };
  });
}
