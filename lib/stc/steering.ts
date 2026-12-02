/**
 * STC Steering — Mino-Bimaadizi-Daa
 *
 * Content received by any means (GitHub webhook via .github-hooks/stc, a direct
 * API call, or the console UI) is rendered through an editable prompt set and
 * handed to the agent living in a tmux session. The agent's triage lands in the
 * `stc:triage:*` namespace, which is deliberately separate from the passive
 * `stc:mention:*` firehose the webhook already fills.
 *
 * Config lives on disk at config/stc-steering.json and is editable at runtime.
 * Saves validate, then back up, then write (the convention in
 * app/api/admin/config/modes/route.ts) rather than the bare overwrite in
 * workspace-resolver.ts.
 *
 * Why not @miadi/tide's sendKeys(): that transport addresses a single pane id
 * (`%56`), caps a message at 2000 chars, and is fronted by requireSteerGate,
 * which needs an interactive TTY or a global TIDE_ALLOW_NON_INTERACTIVE_RUN=1.
 * Steering is driven by webhooks that have no TTY, addresses a session by NAME
 * so the pane can be replaced without reconfiguration, and sends longer prompts.
 * Turning that gate off process-wide to fit would weaken a protection that
 * exists deliberately, so this module keeps its own session-addressed dispatch —
 * same execFile arg-array discipline, no shell.
 *
 * Ref: jgwill/Miadi#549
 */

import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';

import { readForgeOpen } from '../forge-state';
import { PANE_FORMAT, panesHolding, parsePaneListing, pickPane } from './agent-pane';
import { holdSteer, listHeld } from './held-steers';
import { chartForSteer } from './steer-charts';
import { resolveWorkspace } from './workspace-resolver';

const execFileAsync = promisify(execFile);

export type SteerBotName = 'stc' | 'stcgoal' | 'stcissue' | 'stcmastery' | 'stckin';

export const STEER_BOTS: readonly SteerBotName[] = ['stc', 'stcgoal', 'stcissue', 'stcmastery', 'stckin'];

export interface SteerTemplate {
  label: string;
  enabled: boolean;
  direction: string;
  stateVai: string;
  stcFile: string;
  prompt: string;
}

export interface SteerTarget {
  kind: 'tmux';
  session: string;
  sendEnter: boolean;
  enterDelayMs: number;
  flattenNewlines: boolean;
  maxChars: number;
  /** Which pane in the session holds the agent, by its running command
   *  (`pane_current_command`, or a process below it, e.g. "claude"). `tmux send-keys -t <session>`
   *  addresses whatever pane happens to be ACTIVE — in a seat that also keeps
   *  editors open, a steer can land in nvim and be silently typed into a
   *  buffer. Naming the command pins dispatch to the agent regardless of focus.
   *  Omit to keep the plain session-addressed behaviour. */
  paneCommand?: string;
}

export interface SteeringConfig {
  version: string;
  enabled: boolean;
  description?: string;
  target: SteerTarget;
  /** Named seats a steer can be routed to besides the default target — keys
   *  are seat names ("mia"), values full targets. A steer naming a seat that
   *  is not here is REFUSED, never sent to the default: landing routed work on
   *  the default seat is exactly the overload seat routing exists to end. */
  seats?: Record<string, SteerTarget>;
  /** Routes a work class to a named seat ("architecture" → "mia"). The triage
   *  verdict's delegate_to is expressed through this map. */
  classRoutes?: Record<string, string>;
  defaults: {
    dryRun: boolean;
    triageKeyPrefix: string;
    triageTtlSeconds: number;
    triageHelper: string;
  };
  preamble: string;
  postamble: string;
  templates: Record<string, SteerTemplate>;
}

/** Anything a received mention can carry. Every field is optional so that a
 *  partial payload still steers rather than failing. */
export interface SteerInput {
  bot: string;
  repository?: string;
  issueNumber?: number | string;
  issueTitle?: string;
  issueUrl?: string;
  prNumber?: number | string;
  /** THE SUBJECT — what surface carried this matter. A seat receives a matter;
   *  a GitHub issue is one surface it can arrive on, a commit is another.
   *  `issueNumber` / `issueTitle` above are the issue-shaped special case kept
   *  for every existing caller; when a subject is given it is authoritative. */
  subjectKind?: 'issue' | 'pull_request' | 'commit' | 'comment' | 'member' | string;
  /** Identity within the surface: issue number, short sha. */
  subjectId?: string;
  /** Canonical identity: issue number, full 40-char sha. */
  subjectRef?: string;
  subjectTitle?: string;
  subjectUrl?: string;
  commentBody?: string;
  author?: string;
  eventType?: string;
  action?: string;
  context?: string;
  mentionId?: string;
  /** Chart this steer belongs to. When absent and a workspace resolves, the
   *  dispatch drafts one — the chartId is born in the pipeline, not in a seat. */
  chartId?: string;
  /** Work class for routing (e.g. "architecture"), resolved via config.classRoutes. */
  class?: string;
  /** Explicit named seat target from config.seats. Wins over class routing. */
  seat?: string;
  /** Render only — never touch tmux. */
  dryRun?: boolean;
  /** Where this content came from, for the log: webhook | api | ui | practice */
  source?: string;
}

export interface SteerResult {
  success: boolean;
  bot: SteerBotName;
  dryRun: boolean;
  rendered: string;
  sentText?: string;
  dispatched: boolean;
  triageKey: string;
  /** The chart this steer travels with — drafted by the pipeline when absent. */
  chartId?: string;
  /** The named seat this steer was routed to, when routing applied. */
  seat?: string;
  target: { kind: string; session: string; alive: boolean; pane?: string };
  unresolved: string[];
  warnings: string[];
  dispatchId: string;
  timestamp: string;
  source: string;
  /** The id this steer is held under while the fire is banked (lib/stc/held-steers.ts). */
  held?: string;
  error?: string;
}

export interface DispatchRecord {
  dispatchId: string;
  timestamp: string;
  bot: SteerBotName;
  repository: string;
  issueNumber: string;
  /** What kind of surface carried this matter ('issue', 'commit', …). Absent on
   *  records written before commit-borne mentions existed. */
  subjectKind?: string;
  /** The typed discriminator this dispatch was identified by — the same string
   *  that ends the triage key. This is what the debounce compares. */
  subjectId?: string;
  source: string;
  /** The GitHub action and derived context that caused this dispatch.
   *  Without them the log cannot distinguish a dispatch caused by someone
   *  assigning an issue to a seat from one caused by a comment — steer()
   *  already receives both, they were simply never written down. */
  action?: string;
  context?: string;
  dryRun: boolean;
  dispatched: boolean;
  triageKey: string;
  chartId?: string;
  seat?: string;
  session: string;
  chars: number;
  unresolved: string[];
  /** Held while the fire was banked, under this id. */
  held?: string;
  error?: string;
}

const CONFIG_PATH = path.join(process.cwd(), 'config', 'stc-steering.json');
const BACKUP_DIR = path.join(process.cwd(), 'config', 'backups');
const LOG_DIR = path.join(process.cwd(), '.stc');
/** Each host appends to its own ledger. A single shared dispatches.jsonl was
 *  appended to by every host running the server, so every pull between hosts
 *  conflicted on it. A host only steers its own tmux seat, so the debounce and
 *  the recent-dispatch list only ever need that host's records. The shared
 *  file is left in place as the history written before the split. */
const HOST_NAME = os.hostname().split('.')[0].replace(/[^A-Za-z0-9_-]/g, '_') || 'unknown-host';
const LOG_PATH = path.join(LOG_DIR, `dispatches.${HOST_NAME}.jsonl`);

const FALLBACK_TARGET: SteerTarget = {
  kind: 'tmux',
  session: 'stcbot',
  sendEnter: true,
  enterDelayMs: 400,
  flattenNewlines: true,
  maxChars: 6000,
};

/** Used when config/stc-steering.json is missing or unreadable. Steering is
 *  disabled in that state so a broken file never silently sends anything. */
export function fallbackConfig(): SteeringConfig {
  return {
    version: '0.0.0',
    enabled: false,
    description: 'config/stc-steering.json missing or unreadable — steering disabled',
    target: { ...FALLBACK_TARGET },
    defaults: {
      dryRun: true,
      triageKeyPrefix: 'stc:triage',
      triageTtlSeconds: 604800,
      triageHelper: 'scripts/stc-triage-key.sh',
    },
    preamble: '',
    postamble: '',
    templates: {},
  };
}

export function loadSteeringConfig(): SteeringConfig {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as SteeringConfig;
    return {
      ...fallbackConfig(),
      ...parsed,
      target: { ...FALLBACK_TARGET, ...(parsed.target || {}) },
      defaults: { ...fallbackConfig().defaults, ...(parsed.defaults || {}) },
      templates: parsed.templates || {},
    };
  } catch {
    return fallbackConfig();
  }
}

/** Validate before writing so the UI cannot persist a config that would break
 *  dispatch. Returns the list of problems; empty means good. */
export function validateSteeringConfig(candidate: unknown): string[] {
  const problems: string[] = [];
  const c = candidate as Partial<SteeringConfig>;

  if (!c || typeof c !== 'object') return ['config must be an object'];
  if (typeof c.enabled !== 'boolean') problems.push('enabled must be a boolean');
  if (!c.target || typeof c.target !== 'object') {
    problems.push('target is required');
  } else {
    if (c.target.kind !== 'tmux') problems.push('target.kind must be "tmux" (the only implemented transport)');
    if (!c.target.session || typeof c.target.session !== 'string') problems.push('target.session must be a non-empty string');
    else if (!/^[A-Za-z0-9_.:-]+$/.test(c.target.session)) problems.push('target.session may only contain letters, digits, and _ . : -');
    const max = c.target.maxChars;
    if (typeof max !== 'number' || max < 200 || max > 50000) problems.push('target.maxChars must be a number between 200 and 50000');
    const paneCommand = c.target.paneCommand;
    if (paneCommand !== undefined) {
      if (typeof paneCommand !== 'string' || !paneCommand.trim()) {
        problems.push('target.paneCommand, when set, must be a non-empty string (a pane_current_command, e.g. "claude")');
      } else if (!/^[A-Za-z0-9_.-]+$/.test(paneCommand)) {
        problems.push('target.paneCommand may only contain letters, digits, and _ . -');
      }
    }
  }
  if (!c.templates || typeof c.templates !== 'object') {
    problems.push('templates is required');
  } else {
    for (const [name, tpl] of Object.entries(c.templates)) {
      if (!STEER_BOTS.includes(name as SteerBotName)) {
        problems.push(`unknown template "${name}" — expected one of ${STEER_BOTS.join(', ')}`);
        continue;
      }
      if (!tpl || typeof tpl.prompt !== 'string' || !tpl.prompt.trim()) {
        problems.push(`templates.${name}.prompt must be a non-empty string`);
      }
    }
  }
  if (c.defaults && typeof c.defaults.triageKeyPrefix === 'string' && !c.defaults.triageKeyPrefix.startsWith('stc:triage')) {
    problems.push('defaults.triageKeyPrefix must start with "stc:triage" so triage stays out of the stc:mention namespace');
  }
  if (c.seats !== undefined) {
    if (typeof c.seats !== 'object' || c.seats === null) {
      problems.push('seats, when set, must be an object of named targets');
    } else {
      for (const [name, t] of Object.entries(c.seats)) {
        if (!/^[A-Za-z0-9_-]+$/.test(name)) problems.push(`seat name "${name}" may only contain letters, digits, _ -`);
        if (!t || t.kind !== 'tmux') problems.push(`seats.${name}.kind must be "tmux" (the only implemented transport)`);
        else if (!t.session || typeof t.session !== 'string' || !/^[A-Za-z0-9_.:-]+$/.test(t.session)) {
          problems.push(`seats.${name}.session must be a non-empty string of letters, digits, and _ . : -`);
        }
      }
    }
  }
  if (c.classRoutes !== undefined) {
    if (typeof c.classRoutes !== 'object' || c.classRoutes === null) {
      problems.push('classRoutes, when set, must map a class name to a seat name');
    } else {
      for (const [klass, seatName] of Object.entries(c.classRoutes)) {
        if (typeof seatName !== 'string' || !(c.seats && c.seats[seatName])) {
          problems.push(`classRoutes.${klass} names seat "${String(seatName)}" which is not defined in seats`);
        }
      }
    }
  }
  return problems;
}

/** Validate, back up the current file, then write. The backup is what makes a
 *  bad edit from the console recoverable. */
export function saveSteeringConfig(config: SteeringConfig): { backup: string | null } {
  const problems = validateSteeringConfig(config);
  if (problems.length) throw new Error(`invalid steering config: ${problems.join('; ')}`);

  fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });

  let backup: string | null = null;
  if (fs.existsSync(CONFIG_PATH)) {
    try {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
      const stamp = new Date().toISOString().replace(/:/g, '-');
      backup = path.join(BACKUP_DIR, `stc-steering.${stamp}.json`);
      fs.copyFileSync(CONFIG_PATH, backup);
    } catch {
      backup = null;
    }
  }

  // Write to a sibling then rename so a crash mid-write cannot leave a truncated
  // config that would disable steering on the next read.
  const tmp = `${CONFIG_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(config, null, 2) + '\n', 'utf-8');
  fs.renameSync(tmp, CONFIG_PATH);

  return { backup };
}

export function normalizeBot(bot: string): SteerBotName | null {
  const b = (bot || '').trim().toLowerCase().replace(/^@/, '');
  return STEER_BOTS.includes(b as SteerBotName) ? (b as SteerBotName) : null;
}

function slug(value: string): string {
  return (value || '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'unknown';
}

/**
 * Rendered wherever a field was not supplied.
 *
 * THE RULE THIS ENFORCES: never build a path, a URL, or a key out of a
 * placeholder, and never report the result of inspecting something built that
 * way. If a field is absent, say it is absent.
 *
 * What it cost to learn: a seat-to-seat steer carrying no `repository` used to
 * default to the literal "unknown/unknown". That string then split into
 * owner="unknown"/repo="unknown", joined into /workspace/repos/unknown/unknown,
 * got fs.existsSync'd, and the receiving agent was handed
 * "workspace /workspace/repos/unknown/unknown (exists: false)" — which it read,
 * correctly, as a finding, and reported onward as "that directory still does not
 * exist". A missing input had become a false statement about the filesystem.
 *
 * Why a sentinel here and an empty string elsewhere: `issueNumber` and
 * `issueTitle` already render absent-as-empty (see below), and a blank slot
 * after "#" or between quotes reads as absent to a human. "repo " and "by "
 * do not — they read as a truncated line, i.e. as a bug in the renderer rather
 * than as a fact about the message. `repository` additionally becomes a triage
 * key segment and a dispatch-log field, where blank is indistinguishable from a
 * write that went wrong. The sentinel contains a space and parentheses, so it
 * can never be mistaken for a repository, a login, or a path, and anything that
 * does paste it into a path fails visibly instead of resolving to a lie.
 */
export const ABSENT = '(none given)';

/** A repository is only usable for deriving a path, a URL, or an owner/repo
 *  pair when it actually has both halves. "notarepo" and "" do not, and the old
 *  destructuring default silently supplied "unknown" for whichever half was
 *  missing. Returns null rather than guessing. */
export function parseRepository(value: string | undefined | null): { owner: string; repo: string } | null {
  const [owner, repo, ...rest] = (value || '').trim().split('/');
  if (!owner || !repo || rest.length) return null;
  return { owner, repo };
}

export function buildTriageKey(
  prefix: string,
  repository: string,
  bot: SteerBotName,
  discriminator: string,
): string {
  return [prefix, slug(repository), bot, slug(discriminator)].join(':');
}

/**
 * The last key segment, TYPED.
 *
 * The old rule was `realIssue || realPr || mentionId` — a bare number with no
 * statement of what kind of thing it numbered. Issue #7 and PR #7 in the same
 * repository therefore wrote the SAME triage key and destroyed each other's
 * answer, and a commit had no number at all so it fell through to a mentionId
 * that changes on every delivery — a key nobody could ever look up twice.
 *
 * The convention is the one this file already uses when drafting a chart
 * (`issue-${n}` / `pr-${n}` in steer() below): `<kind>-<id>`.
 *
 * THE ONE EXCEPTION IS LOAD-BEARING: an issue keeps the BARE NUMBER it has
 * always had. Every key already written is an issue key, so nothing is
 * rewritten, nothing migrates, and a lookup by issue number still finds its
 * history. The read-side rule is simply: a bare numeric discriminator MEANS
 * `issue-<n>`.
 */
export function subjectDiscriminator(
  kind: string | undefined,
  id: string | undefined,
  fallback: string,
): string {
  const cleanId = (id || '').trim();
  if (!cleanId) return fallback;
  const k = (kind || '').trim().toLowerCase();
  // Bare number for an issue — the format every existing key is already in.
  if (!k || k === 'issue') return cleanId;
  if (k === 'pull_request' || k === 'pr') return `pr-${cleanId}`;
  return `${k}-${cleanId}`;
}

/** The variables a prompt template may interpolate. Exported so the UI can
 *  show an accurate reference list rather than a hand-maintained one. */
export const STEER_VARIABLES = [
  'bot', 'botLabel', 'direction', 'stateVai', 'stcFile',
  'repository', 'owner', 'repo',
  'issueNumber', 'issueTitle', 'issueUrl', 'prNumber', 'number', 'subject',
  'subjectKind', 'subjectId', 'subjectRef', 'subjectTitle', 'subjectUrl',
  'commentBody', 'author', 'eventType', 'action', 'context',
  'workspacePath', 'workspaceExists', 'workspaceClause',
  'mentionId', 'triageKey', 'triageHelper', 'triageTtl', 'timestamp',
  'chartId', 'chartClause',
] as const;

export function buildVariables(
  input: SteerInput,
  bot: SteerBotName,
  tpl: SteerTemplate,
  config: SteeringConfig,
): Record<string, string> {
  // DECISION: a steer with no repository is ACCEPTED and rendered honestly — it is
  // not a 400. Seat-to-seat steering is a first-class caller here and genuinely has
  // no originating repository; refusing it would delete a working use to fix a
  // rendering bug. What was wrong was never the missing field, it was the invention
  // that filled the hole. So: keep accepting the input, and stop lying about it.
  const givenRepository = (input.repository || '').trim();
  const parsedRepo = parseRepository(givenRepository);
  // Display the repository VERBATIM when one was given — even a malformed one, so
  // the operator sees what they actually sent — and the sentinel when none was.
  // Never a synthesised owner/repo pair.
  const repository = givenRepository || ABSENT;
  const owner = parsedRepo?.owner ?? ABSENT;
  const repo = parsedRepo?.repo ?? ABSENT;
  const issueNumber = input.issueNumber != null ? String(input.issueNumber) : '';
  const prNumber = input.prNumber != null ? String(input.prNumber) : '';
  const mentionId = input.mentionId || `steer_${Date.now()}_${bot}`;

  // Three states, kept distinct on purpose. `workspaceExists` used to be seeded
  // 'false' and only overwritten on success, so EVERY failure to resolve — a null
  // return, a thrown path.join on a half-missing repo — rendered as the definite
  // claim "exists: false". A non-answer was being reported as a negative finding.
  // 'unchecked' is now the only thing written when nothing was stat'd, and 'false'
  // is written only after fs actually answered.
  let workspacePath = ABSENT;
  let workspaceExists = 'unchecked';
  let workspaceClause: string;
  if (!parsedRepo) {
    workspaceClause = givenRepository
      ? `workspace not resolved — repository "${givenRepository}" is not owner/repo, so no path was built and nothing was checked`
      : 'workspace not resolved — no repository was given, so no path was built and nothing was checked';
  } else {
    let resolutionError: string | null = null;
    try {
      const resolved = resolveWorkspace(givenRepository);
      if (resolved) {
        workspacePath = resolved.workspace.localPath;
        workspaceExists = resolved.exists ? 'true' : 'false';
      } else {
        resolutionError = 'no workspace mapping and no auto-clone path could be derived';
      }
    } catch (error) {
      // Resolution is a convenience for the prompt; never fail a dispatch on it.
      // But a swallowed error must not leave behind a confident-looking default.
      resolutionError = error instanceof Error ? error.message : String(error);
    }
    workspaceClause = resolutionError
      ? `workspace not resolved for ${givenRepository} (${resolutionError}) — nothing was checked`
      : `workspace ${workspacePath} (exists: ${workspaceExists})`;
  }

  // "0" means "absent" here, not "issue zero": the webhook hooks default a
  // missing number to 0 with jq's `// 0`. Treating it as a real number gave
  // every pull_request event the same key — one triage slot that each new PR
  // silently overwrote. Fall through to the mention id, which is unique.
  const realIssue = issueNumber && issueNumber !== '0' ? issueNumber : '';
  const realPr = prNumber && prNumber !== '0' ? prNumber : '';

  // THE SUBJECT. An explicit one from the caller wins; otherwise it is derived
  // from the issue/PR numbers exactly as before, so every existing caller keeps
  // producing the values it always produced.
  const subjectKind =
    input.subjectKind || (realIssue ? 'issue' : realPr ? 'pull_request' : '');
  const subjectId = input.subjectId || realIssue || realPr || '';
  const subjectRef = input.subjectRef || subjectId;
  const subjectTitle = input.subjectTitle || input.issueTitle || '';
  // A bare number identifies nothing without a repository — "issue 42" of WHAT.
  // With the old "unknown/unknown" segment, every repository-less steer about an
  // issue 42, from any seat, wrote the SAME key stc:triage:unknown-unknown:stc:42
  // and destroyed the previous answer. Same reasoning as the `0` case above: when
  // the value cannot identify, fall through to the mention id, which is unique.
  const discriminator = parsedRepo
    ? subjectDiscriminator(subjectKind, subjectId, mentionId)
    : mentionId;
  // 'no-repo' rather than a slugged sentinel: it is a deliberate namespace for
  // steers that have no repository, not a stand-in for one we failed to learn.
  const triageKey = buildTriageKey(
    config.defaults.triageKeyPrefix,
    parsedRepo ? givenRepository : 'no-repo',
    bot,
    discriminator,
  );

  const helper = config.defaults.triageHelper;
  const triageHelper = path.isAbsolute(helper) ? helper : path.join(/*turbopackIgnore: true*/ process.cwd(), helper);

  return {
    bot,
    botLabel: tpl.label || bot,
    direction: tpl.direction || '',
    stateVai: tpl.stateVai || '',
    stcFile: tpl.stcFile || '',
    repository,
    owner,
    repo,
    // Render the absent case as absent. `0` reached the prompt as "issue #0",
    // which reads as a real issue that does not exist rather than as a missing
    // number — the key builder below already knew better; the display did not.
    issueNumber: realIssue,
    // The headline of whatever arrived. For an issue this is the issue title,
    // unchanged. For a commit it is the commit's first line — which is what the
    // preamble's title slot should show, rather than a blank where a GitHub
    // issue's title would have gone.
    issueTitle: subjectTitle,
    // Only synthesise a URL from a repository that exists as a repository. With
    // the old default this produced https://github.com/unknown/unknown/issues/42
    // — well-formed, clickable, fetchable, and pointing at nothing. An agent
    // cannot tell a fabricated URL from a real one by looking at it. Empty is the
    // established way this file renders "nothing to show" for a link.
    issueUrl:
      input.subjectUrl ||
      input.issueUrl ||
      (!parsedRepo
        ? ''
        : realIssue
          ? `https://github.com/${givenRepository}/issues/${realIssue}`
          : realPr
            ? `https://github.com/${givenRepository}/pull/${realPr}`
            : ''),
    prNumber: realPr,
    /** Whichever identity this event is actually about. Use this in prompts:
     *  a pull_request event has no issue number, an issues event has no PR
     *  number, and a commit has neither — it has a sha. A template naming only
     *  one of them is wrong most of the time. */
    number: realIssue || realPr || subjectId,
    /** What KIND of thing arrived, so a prompt can say what it received rather
     *  than calling everything an issue. "mention" remains the honest answer
     *  when the surface is genuinely unknown. */
    subject: realIssue
      ? 'issue'
      : realPr
        ? 'pull request'
        : subjectKind
          ? subjectKind.replace(/_/g, ' ')
          : 'mention',
    subjectKind: subjectKind || '',
    subjectId: subjectId || '',
    subjectRef: subjectRef || '',
    subjectTitle,
    subjectUrl: input.subjectUrl || '',
    commentBody: (input.commentBody || '').trim(),
    // "by unknown" reads as an attribution to someone; it is not one. Likewise
    // "manual/" asserted that a human typed this, when the truth was simply that
    // the sender did not say. `source` already records how it arrived and is not
    // guessed — these two are, so they say so.
    author: input.author || ABSENT,
    eventType: input.eventType || ABSENT,
    action: input.action || '',
    context: input.context || '',
    workspacePath,
    workspaceExists,
    workspaceClause,
    mentionId,
    triageKey,
    triageHelper,
    triageTtl: String(config.defaults.triageTtlSeconds),
    timestamp: new Date().toISOString(),
    // Same discipline as the workspace clause: a chart either exists by id or
    // its absence is stated — never a fabricated identifier.
    chartId: input.chartId || '',
    chartClause: input.chartId
      ? `chart ${input.chartId} — update THIS chart; do not create another for this mention`
      : 'no chart was drafted for this steer (no workspace resolved, or drafting failed) — if you chart it yourself, say so in the triage',
  };
}

export interface RenderOutput {
  text: string;
  unresolved: string[];
}

/** Substitute {{name}} placeholders. Unknown names render empty and are
 *  reported rather than left as literal braces in an agent's prompt. */
export function renderTemplate(template: string, vars: Record<string, string>): RenderOutput {
  const unresolved = new Set<string>();
  const text = (template || '').replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (_m, name: string) => {
    if (Object.prototype.hasOwnProperty.call(vars, name)) return vars[name];
    unresolved.add(name);
    return '';
  });
  return { text, unresolved: Array.from(unresolved) };
}

export function composePrompt(
  config: SteeringConfig,
  bot: SteerBotName,
  input: SteerInput,
): { rendered: string; unresolved: string[]; vars: Record<string, string>; tpl: SteerTemplate } {
  const tpl = config.templates[bot];
  if (!tpl) throw new Error(`no template configured for "${bot}"`);
  const vars = buildVariables(input, bot, tpl, config);
  const parts = [config.preamble, tpl.prompt, config.postamble].filter((p) => p && p.trim());
  const unresolved = new Set<string>();
  const rendered = parts
    .map((part) => {
      const out = renderTemplate(part, vars);
      out.unresolved.forEach((u) => unresolved.add(u));
      return out.text.trim();
    })
    .join('\n\n');
  return { rendered, unresolved: Array.from(unresolved), vars, tpl };
}

/** The target pane holds an interactive agent whose composer submits on Enter,
 *  so a multi-line prompt would fire off in fragments. Collapse to one line and
 *  keep the readable version in the log. */
export function prepareForTmux(text: string, target: SteerTarget): { sendText: string; warnings: string[] } {
  const warnings: string[] = [];
  let out = text;
  if (target.flattenNewlines) {
    out = out.replace(/\r/g, '').replace(/\n{2,}/g, ' — ').replace(/\n/g, ' ').replace(/\s{2,}/g, ' ').trim();
  } else if (/\n/.test(out)) {
    warnings.push('prompt contains newlines and flattenNewlines is off — the target composer may submit it in fragments');
  }
  if (out.length > target.maxChars) {
    out = out.slice(0, target.maxChars - 3) + '...';
    warnings.push(`prompt truncated to target.maxChars (${target.maxChars})`);
  }
  return { sendText: out, warnings };
}

/** A session target that names exactly `session`. tmux matches `-t name` as a
 *  prefix, so a seat named `stcbot` was "alive" while only `stcbot-OFFLINE`
 *  existed, and its steers were typed into whatever conversation ran there
 *  (2026-10-07, jgwill/Miadi#725). `=` asks for the exact name. */
export function exactSession(session: string): string {
  return session.startsWith('=') ? session : `=${session}`;
}

export async function tmuxSessionAlive(session: string): Promise<boolean> {
  try {
    await execFileAsync('tmux', ['has-session', '-t', exactSession(session)], { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

/** Find the pane in `session` that holds `paneCommand`: its current command,
 *  or a process below it when the agent was started through a shell function
 *  or wrapper (lib/stc/agent-pane.ts says why). Returns a pane id (`%118`) to
 *  address, or the reason none was found. An active match wins over an
 *  inactive one; otherwise the first listed. */
export async function resolveTmuxPane(
  session: string,
  paneCommand: string,
): Promise<{ pane: string } | { reason: 'unreachable' | 'no-match'; detail?: string }> {
  try {
    const { stdout } = await execFileAsync(
      'tmux',
      ['list-panes', '-s', '-t', exactSession(session), '-F', PANE_FORMAT],
      { timeout: 5000 },
    );
    const panes = parsePaneListing(stdout);
    const matches = await panesHolding(panes, paneCommand, async () =>
      (await execFileAsync('ps', ['-e', '-o', 'pid=,ppid=,comm='], { timeout: 5000 })).stdout,
    );
    const pane = pickPane(matches);
    if (!pane) {
      return { reason: 'no-match', detail: `its panes run: ${panes.map((p) => p.command).join(', ') || 'nothing'}` };
    }
    return { pane };
  } catch (error) {
    // "tmux could not be asked" and "tmux answered, nothing matched" had the same
    // return value, so a caller could not tell an unknown from a no. The warning
    // downstream then asserted a fact nobody had established.
    return { reason: 'unreachable', detail: error instanceof Error ? error.message : String(error) };
  }
}

export async function tmuxPaneAlive(pane: string): Promise<boolean> {
  try {
    const { stdout } = await execFileAsync('tmux', ['list-panes', '-a', '-F', '#{pane_id}'], {
      timeout: 5000,
    });
    return stdout.split('\n').some((line) => line.trim() === pane);
  } catch {
    return false;
  }
}

/** Send literal text to the target, then Enter as a separate keystroke.
 *  `target` is a session name or a pane id — tmux `-t` accepts both.
 *  execFile (not a shell) keeps arbitrary comment bodies from being interpreted. */
export async function sendToTmux(
  target: string,
  text: string,
  opts: { sendEnter: boolean; enterDelayMs: number },
): Promise<void> {
  await execFileAsync('tmux', ['send-keys', '-t', target, '-l', '--', text], { timeout: 15000 });
  if (opts.sendEnter) {
    if (opts.enterDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, Math.min(opts.enterDelayMs, 5000)));
    }
    await execFileAsync('tmux', ['send-keys', '-t', target, 'Enter'], { timeout: 5000 });
  }
}

export function recordDispatch(record: DispatchRecord): void {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    fs.appendFileSync(LOG_PATH, JSON.stringify(record) + '\n', 'utf-8');
  } catch {
    // The log is a convenience; losing a line must never fail a dispatch.
  }
}

/** How long an identical (bot, repository, issue) dispatch suppresses the next.
 *  One GitHub action fans out into several events — issue #12 of
 *  jgwill/miadi-passages produced three dispatches in 1.6 seconds (assigned,
 *  assigned again 15ms later, then opened), all writing the SAME triage key.
 *  The seat was asked three times and only the last answer survived; the other
 *  two were destroyed before anyone read them. */
const DEBOUNCE_MS = Number.parseInt(process.env.STC_DISPATCH_DEBOUNCE_MS || '120000', 10);

/** Has an identical dispatch already gone out inside the window?
 *  Identity is (bot, repository, SUBJECT) — deliberately NOT the action, because
 *  the whole point is that one act produces several actions that share a key.
 *
 *  The third argument is now the TYPED discriminator (`562`, `pr-7`,
 *  `commit-2b3091e`), not a bare issue number. It was the bare number, and a
 *  commit has none: every commit-borne mention compared as `''`, so two
 *  unrelated commits pushed to the same repository inside the window were
 *  judged the same steer and the second was refused as coalesced. That failure
 *  mode is worse than the one this whole change repairs — "told about the first
 *  one only" looks like a working feature. jgwill/binscripts took four pushes in
 *  about 65 minutes on 2026-08-11, two of them three minutes apart.
 *
 *  Old records carry `issueNumber` and no `subjectId`; the comparison below
 *  falls back to it, and for an issue the two values are identical anyway. */
export function recentlyDispatched(
  bot: string,
  repository: string,
  discriminator: string,
  nowMs: number,
): DispatchRecord | null {
  if (!(DEBOUNCE_MS > 0)) return null;
  // Identity requires a repository. Two unrelated steers that both lack one are
  // not the same steer — but they used to compare equal, because both carried the
  // same invented "unknown/unknown". Coalescing on a placeholder would suppress a
  // real message on the strength of a value nobody supplied. Refusing to suppress
  // is the recoverable direction: a duplicate wake costs a turn, a destroyed steer
  // costs the message.
  if (!parseRepository(repository)) return null;
  for (const r of readDispatches(60)) {
    if (!r.dispatched || r.dryRun) continue;
    if (r.bot !== bot || r.repository !== repository) continue;
    if ((r.subjectId || r.issueNumber || '') !== (discriminator || '')) continue;
    const t = Date.parse(r.timestamp);
    if (Number.isFinite(t) && nowMs - t < DEBOUNCE_MS) return r;
  }
  return null;
}

/** Webhook steers this process has let through and not yet finished recording.
 *
 *  `recentlyDispatched` reads the ledger, and the ledger line is written only
 *  after `sendToTmux` returns. Deliveries that arrive together all read the
 *  ledger before any of them has written to it. jgwill/Miadi#714 had four
 *  assignees, so GitHub sent four `issues.assigned` events. All four were
 *  dispatched between 14:13:54.988Z and 14:13:55.295Z on 2026-10-02. The
 *  `opened` event one second later was coalesced, because by then the lines
 *  existed.
 *
 *  The reservation is checked and set in one synchronous step, so the first
 *  delivery takes it and the ones still in flight are refused. It is released
 *  when nothing was sent, so a later delivery can still reach the seat. */
const inflightSteers = new Map<string, number>();

function reserveSteer(key: string, nowMs: number): boolean {
  for (const [k, t] of inflightSteers) {
    if (!(nowMs - t < DEBOUNCE_MS)) inflightSteers.delete(k);
  }
  if (inflightSteers.has(key)) return false;
  inflightSteers.set(key, nowMs);
  return true;
}

export function readDispatches(limit = 50): DispatchRecord[] {
  try {
    const lines = fs.readFileSync(LOG_PATH, 'utf-8').trim().split('\n').filter(Boolean);
    return lines
      .slice(-Math.max(1, Math.min(limit, 500)))
      .map((line) => {
        try {
          return JSON.parse(line) as DispatchRecord;
        } catch {
          return null;
        }
      })
      .filter((r): r is DispatchRecord => r !== null)
      .reverse();
  } catch {
    return [];
  }
}

/**
 * The single funnel. Render the configured prompt for this bot and hand it to
 * the target session.
 */
export async function steer(input: SteerInput): Promise<SteerResult> {
  const config = loadSteeringConfig();
  const timestamp = new Date().toISOString();
  const dispatchId = `steer_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const source = input.source || 'api';

  const bot = normalizeBot(input.bot);
  if (!bot) {
    throw new Error(`unknown bot "${input.bot}" — expected one of ${STEER_BOTS.join(', ')}`);
  }

  const tpl = config.templates[bot];
  const warnings: string[] = [];

  // Seat routing: an explicit seat wins, then the class route. A named seat
  // that is not configured is a REFUSAL, not a fallback — landing routed work
  // on the default seat is precisely the overload seat routing exists to end.
  const seatName = input.seat || (input.class ? config.classRoutes?.[input.class] : undefined);
  let target = config.target;
  let seatError: string | undefined;
  if (seatName) {
    const seatTarget = config.seats?.[seatName];
    if (seatTarget) {
      target = { ...FALLBACK_TARGET, ...seatTarget };
    } else {
      seatError =
        `seat "${seatName}" is not defined in config.seats — nothing was sent; ` +
        `the default seat is not a stand-in for a named one`;
    }
  }

  const alive = await tmuxSessionAlive(target.session);

  // A webhook event steers only while the forge is open (Forge:Open = 1). A
  // steer sent by hand from the console or the API is not held by it. A closed
  // forge holds back only the send: the chart is still drafted and noted, as
  // everything the webhook stores still is, without naming a seat it never reached.
  let forgeClosed: string | undefined;
  if (source === 'webhook') {
    const forge = await readForgeOpen();
    if (!forge.open) {
      forgeClosed = forge.error
        ? `the forge state could not be read (${forge.error}), so the forge counts as closed — nothing was sent`
        : 'the fire is banked (Forge:Open is not 1) — webhook events do not steer while it is, nothing was sent';
    }
  }

  // The chartId is born in the pipeline, not in a seat's hands. Drafting
  // failure never fails a dispatch — and is never papered over either: the
  // prompt's chartClause states plainly that no chart exists.
  if (!input.chartId && input.repository && parseRepository(input.repository) && !(input.dryRun ?? config.defaults.dryRun)) {
    const issueStr = input.issueNumber != null ? String(input.issueNumber) : '';
    const prStr = input.prNumber != null ? String(input.prNumber) : '';
    // A commit gets `commit-2b3091e` here, the same shape the issue and PR cases
    // already used. Without this it fell through to the mentionId, which changes
    // on every delivery — so a redelivered push drafted a brand new chart.
    const kindStr = (input.subjectKind || '').toLowerCase() === 'pull_request'
      ? 'pr'
      : (input.subjectKind || '').toLowerCase();
    const subject =
      issueStr && issueStr !== '0' ? `issue-${issueStr}`
      : prStr && prStr !== '0' ? `pr-${prStr}`
      : kindStr && input.subjectId ? `${kindStr}-${input.subjectId}`
      : input.mentionId || dispatchId;
    try {
      // An issue steer hands the seat the issue's own chart (P3).
      const issueNumber = issueStr && issueStr !== '0' && /^\d+$/.test(issueStr) ? Number(issueStr) : null;
      const drafted = await chartForSteer(input.repository.trim(), {
        bot,
        discriminator: subject,
        issueNumber,
        issueTitle: input.issueTitle,
        commentBody: input.commentBody,
        eventType: input.eventType,
        author: input.author,
        seat: seatError || forgeClosed ? null : target.session,
      });
      if (drafted) {
        input.chartId = drafted.chartId;
      } else {
        warnings.push('chart drafting returned nothing — the steer goes out without a chartId and the prompt says so');
      }
    } catch (error) {
      warnings.push(
        `chart drafting failed (${error instanceof Error ? error.message : String(error)}) — the steer goes out without a chartId`,
      );
    }
  }

  // Resolve the agent's pane before dispatch. Falling back to the bare session
  // is the old behaviour and still works — but it is recorded as a warning, so
  // "it went to whatever pane had focus" never passes silently as a clean send.
  let sendTo = target.session;
  let resolvedPane: string | undefined;
  // REFUSAL, not a fallback. Falling back to the bare session sends the text to
  // whichever pane currently HAS FOCUS — and on 2026-07-29 the focused pane in
  // this herd was a shell logged in as a different user. The caller named a pane
  // by its command; sending somewhere else violates the instruction and used to
  // return success: true with the truth demoted to a warning nobody surfaced.
  //
  // This matters more since the controller lease was opened: a send now genuinely
  // presses Enter, so an unresolved target must stop rather than land nearby.
  let unresolvedTarget: string | undefined;
  if (alive && target.paneCommand) {
    const resolution = await resolveTmuxPane(target.session, target.paneCommand);
    if ('pane' in resolution) {
      sendTo = resolution.pane;
      resolvedPane = resolution.pane;
    } else if (resolution.reason === 'unreachable') {
      unresolvedTarget =
        `could not establish which pane runs "${target.paneCommand}" in session ` +
        `"${target.session}" (${resolution.detail ?? 'no detail'}). Nothing was sent — ` +
        `nothing is known about where it would have landed.`;
    } else {
      unresolvedTarget =
        `no pane running "${target.paneCommand}" in session "${target.session}"` +
        `${resolution.detail ? ` (${resolution.detail})` : ''}. ` +
        `Nothing was sent: the session's active pane is whatever has focus, which is ` +
        `not the target that was named.`;
    }
  }

  const base = {
    bot,
    dispatchId,
    timestamp,
    source,
    target: { kind: target.kind, session: target.session, alive, pane: resolvedPane },
  };

  if (!tpl) {
    const err = `no template configured for "${bot}"`;
    return {
      ...base, success: false, dryRun: true, rendered: '', dispatched: false,
      triageKey: '', unresolved: [], warnings, error: err,
    };
  }

  const { rendered, unresolved, vars } = composePrompt(config, bot, input);
  // The typed identity this dispatch is known by — the same string that ends the
  // triage key. `562` for an issue (unchanged), `pr-7`, `commit-2b3091e`.
  const debounceDiscriminator = subjectDiscriminator(vars.subjectKind, vars.subjectId, '');
  const steerKey = `${bot}|${vars.repository}|${debounceDiscriminator}`;
  const dryRun = input.dryRun ?? config.defaults.dryRun;
  const { sendText, warnings: prepWarnings } = prepareForTmux(rendered, target);
  warnings.push(...prepWarnings);
  if (unresolved.length) {
    warnings.push(`template referenced unknown variables: ${unresolved.join(', ')}`);
  }

  const result: SteerResult = {
    ...base,
    success: false,
    dryRun,
    rendered,
    sentText: sendText,
    dispatched: false,
    triageKey: vars.triageKey,
    chartId: input.chartId || undefined,
    seat: seatName || undefined,
    unresolved,
    warnings,
  };

  if (!config.enabled) {
    result.error = 'steering is disabled in config/stc-steering.json';
  } else if (!tpl.enabled) {
    result.error = `template "${bot}" is disabled`;
  } else if (forgeClosed) {
    result.error = forgeClosed;
    // Nothing is sent, but the prompt is kept for the seat to take when a
    // person asks it to (lib/stc/held-steers.ts). A failed hold never fails the
    // webhook: it is said in the refusal.
    if (!dryRun && !seatError) {
      const held = await holdSteer(
        {
          id: dispatchId,
          heldAt: timestamp,
          bot,
          repository: vars.repository,
          subjectKind: vars.subjectKind || undefined,
          subjectId: debounceDiscriminator || undefined,
          subject: `${vars.subject} ${vars.number}`.trim(),
          title: vars.issueTitle !== ABSENT ? vars.issueTitle : undefined,
          author: vars.author !== ABSENT ? vars.author : undefined,
          eventType: input.eventType || undefined,
          action: input.action || undefined,
          mentionId: input.mentionId || undefined,
          triageKey: vars.triageKey,
          chartId: input.chartId || undefined,
          steerKey,
          prompt: sendText,
        },
        DEBOUNCE_MS,
      );
      if (held.held) {
        result.held = held.id;
        result.error = `${forgeClosed}; held as ${held.id} for the seat to take (scripts/stc-held.sh list)`;
      } else if (held.coalescedWith) {
        result.error = `${forgeClosed}; the same subject is already held as ${held.coalescedWith}`;
      } else {
        result.error = `${forgeClosed}; it could not be held either (${held.error})`;
      }
    }
  } else if (seatError) {
    result.error = seatError;
  } else if (dryRun) {
    result.success = true;
  } else if (!alive) {
    result.error = `tmux session "${target.session}" is not running — nothing was sent`;
  } else if (
    source === 'webhook' &&
    (recentlyDispatched(bot, vars.repository, debounceDiscriminator, Date.parse(timestamp)) ||
      (DEBOUNCE_MS > 0 &&
        !!parseRepository(vars.repository) &&
        !reserveSteer(steerKey, Date.parse(timestamp))))
  ) {
    // Refused, not failed. The seat already holds this one; waking it again
    // would overwrite an answer it has not finished giving.
    const prior = recentlyDispatched(bot, vars.repository, debounceDiscriminator, Date.parse(timestamp));
    result.error =
      `coalesced — @${bot} was already steered on ${vars.repository} ${vars.subject} ` +
      `${debounceDiscriminator || '(no subject)'} ` +
      (prior ? `at ${prior.timestamp}` : 'by a dispatch still in flight') +
      ` (within ${DEBOUNCE_MS}ms). Same triage key; nothing was sent.`;
  } else if (unresolvedTarget) {
    inflightSteers.delete(steerKey);
    result.error = unresolvedTarget;
    result.success = false;
    result.dispatched = false;
  } else {
    try {
      await sendToTmux(sendTo, sendText, {
        sendEnter: target.sendEnter,
        enterDelayMs: target.enterDelayMs,
      });
      result.dispatched = true;
      result.success = true;
    } catch (error) {
      inflightSteers.delete(steerKey);
      result.error = `tmux dispatch failed: ${error instanceof Error ? error.message : String(error)}`;
    }
  }

  recordDispatch({
    dispatchId,
    timestamp,
    bot,
    repository: vars.repository,
    issueNumber: vars.issueNumber || vars.prNumber || '',
    subjectKind: vars.subjectKind || undefined,
    subjectId: debounceDiscriminator || undefined,
    source,
    action: input.action || undefined,
    context: input.context || undefined,
    dryRun,
    dispatched: result.dispatched,
    triageKey: result.triageKey,
    chartId: input.chartId || undefined,
    seat: seatName || undefined,
    session: resolvedPane ? `${target.session}:${resolvedPane}` : target.session,
    chars: sendText.length,
    unresolved,
    held: result.held,
    error: result.error,
  });

  return result;
}

export async function steeringStatus() {
  const config = loadSteeringConfig();
  const alive = await tmuxSessionAlive(config.target.session);
  // Show where a steer would land right now, so the console answers "which pane
  // gets this?" before a mention arrives rather than after it went astray.
  // resolveTmuxPane now returns a discriminated result, so `Boolean(resolution)`
  // would be true for a FAILURE object — which would have made this endpoint
  // report paneResolved: true while nothing resolved. Narrow it explicitly.
  const resolution =
    alive && config.target.paneCommand
      ? await resolveTmuxPane(config.target.session, config.target.paneCommand)
      : null;
  const pane = resolution && 'pane' in resolution ? resolution.pane : null;
  const paneUnresolvedReason =
    resolution && !('pane' in resolution) ? resolution.reason : undefined;
  const forge = await readForgeOpen();
  const heldCount = await listHeld().then((h) => h.length).catch(() => null);
  return {
    enabled: config.enabled,
    version: config.version,
    // Webhook events steer only while this is open (see steer()). While it is
    // banked they are held, and `held` counts what waits for the seat.
    forge: { open: forge.open, ...(forge.error ? { error: forge.error } : {}) },
    held: heldCount,
    target: {
      ...config.target,
      alive,
      pane: pane ?? undefined,
      paneResolved: pane !== null,
      // Present only when resolution was attempted and did not produce a pane, so
      // a reader can tell "tmux was unreachable" from "nothing matched".
      ...(paneUnresolvedReason ? { paneUnresolvedReason } : {}),
    },
    defaults: config.defaults,
    seats: Object.keys(config.seats || {}),
    classRoutes: config.classRoutes || {},
    bots: STEER_BOTS.map((bot) => ({
      bot,
      configured: Boolean(config.templates[bot]),
      enabled: Boolean(config.templates[bot]?.enabled),
      label: config.templates[bot]?.label || '',
      direction: config.templates[bot]?.direction || '',
    })),
    variables: [...STEER_VARIABLES],
    recent: readDispatches(20),
  };
}
