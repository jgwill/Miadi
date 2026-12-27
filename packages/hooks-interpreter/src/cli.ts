#!/usr/bin/env node
// miadi-hooks-interpret — read another agent's session and say what it is
// becoming.
//
// runCli is pure (injectable streams) so it is testable; direct invocation is
// guarded so importing this module has no side effects.

import { join } from "node:path";
import { promptTextOf } from "./classify";
import { correlateAgents } from "./agents";
import { render, validateAspect } from "./aspects";
import { renderFleet, scanFleet } from "./fleet";
import { interpretSession } from "./interpret";
import { renderMemoryScan, scanMemory } from "./memory";
import { renderSearch, searchSessions, type SearchMomentKind } from "./search";
import { activityOf, renderActivity } from "./activity";
import { buildDigest, ceremonyLine, renderDigest } from "./digest";
import { readTmuxDraft } from "./draft";
import { TIMELINE_KINDS, TIMELINE_LIMITS, isOwnCapturePath, readTimeline, renderTimeline, type TimelineKind } from "./timeline";
import { buildTodoTimeline, renderTodoTimeline } from "./todos";
import { correlatePane, renderPane } from "./pane";
import { sessionJoins } from "./sessions";
import { projectSession } from "./project";
import { readSession, resolveSessionDir } from "./read";
import type { ReadSessionOptions } from "./read";
import { watchSession } from "./watch";

const USAGE = [
  "usage: miadi-hooks-interpret <command> [<target>] [options]",
  "",
  "one draft:",
  "  draft <uri>     read a saved Tide draft by miadi-tmux URI as its owner",
  "",
  "one session:",
  "  session <id>    projection: mission, tools, creations, corrections, state",
  "  aspects <id>    RISE aspects, <=55 words each, plus the ceremony entry",
  "  agents <id>     launch/output correlation, orphans named explicitly",
  "  ceremony <id>   the ceremony entry alone (built, never written)",
  "  watch <id>      poll and print ONLY what is new since the last emission",
  "  pane <id>       best-effort tmux correlation, confidence and candidates",
  "  todos <id>...   each TODO list the agent kept and every call that changed it:",
  "                  added, reworded, status moves, deletions, the list as it ended",
  "                  (Task tools, TodoWrite, Codex update_plan). --items prints the",
  "                  whole list after each call",
  "  timeline <id>... the session as one document in order of time: the opening",
  "                  prompt, each steering, each change of a TODO list, the files",
  "                  written and the commits, each joined to the words it answers.",
  "                  Markdown, or --json. Only a session of the account that asks",
  "  digest <id>...  what an inventory needs, bounded: human prompts, the last",
  "                  main reply, commits checked against origin, pushes, files",
  "                  written, when a person last typed. Several ids in one call.",
  "  activity <id>... when each session was last active: the last text typed in",
  "                  and the agent's last reply, from the transcript. A start or",
  "                  a resume is not activity. --idle-over <days> keeps the idle.",
  "",
  "many sessions:",
  "  fleet           one line per session across the whole capture root",
  "  join [<id>...]  each session id joined to its live pane, team, episode and",
  "                  inventory record: the binding line, the live registry, and",
  "                  the inventory read as a dated snapshot",
  "  memory [<key>]  what Claude memorized: the newest copy of each memory file",
  "                  any session wrote, by project; <key> keeps the projects",
  "                  whose key contains it",
  "  search <words>  which sessions said, wrote, ran or committed it: words in a",
  "                  person's prompts and the agent's replies, a command, a file",
  "                  written, a commit, a push, an owner/repo#n or a repository;",
  "                  each session with its matching moments, newest first",
  "",
  "options:",
  "  --json                  machine-readable output",
  "  --root <dir>            sessiondata root (default $MIADI_SESSIONDATA_ROOT",
  "                          or /src/_sessiondata)",
  "  --include-aggregate     also read _<agent>_hooks_all.jsonl (a superset)",
  "  --include-transcripts   also read _transcript_final.jsonl",
  "  --no-dedupe             keep byte-identical records from aliased ledgers",
  "  --max-bytes <n>         per-file read cap (default 67108864)",
  "",
  "watch options:",
  "  --interval <ms>         poll period (default 3000)",
  "  --once-on-change        exit after the first tick that carries a change",
  "  --quiet                 print only state transitions and corrections",
  "  --ticks <n>             stop after n polls (default: run until interrupted)",
  "",
  "timeline options:",
  `  --limit <n>             most entries to list (default ${TIMELINE_LIMITS.entries}); the words are kept`,
  "                          first, and each gap says what was left out",
  "  --since, --until <t>    a duration back from now (2h, 3d), a date or an ISO time",
  "  --kind <k,...>          prompt, steering, todo, file, commit",
  "  --full                  every typed text whole",
  "  --all-files             list the writes under temp folders too",
  "  --no-git                do not check commits against the tree's remotes",
  "",
  "digest options:",
  "  --prompt <seq>          read one captured prompt whole from an owned capture",
  "  --no-git                do not check commits against the tree's remotes",
  "",
  "join options:",
  "  --episode <folder>      only sessions the binding line bound to this episode",
  "  --live                  only sessions running now",
  "  --inventory <dir>       read each session's inventory record from <dir>",
  "  --registry <dir>        a live registry to read (repeatable; default",
  "                          ~/.claude/sessions of the current user)",
  "",
  "fleet options:",
  "  --since <duration>      only sessions active within e.g. 45m, 2h, 3d",
  "  --limit <n>             how many to read and project (default 25)",
  "",
  "search options:",
  "  --since, --until <t>    a duration back from now (2h, 3d), a date or an ISO time",
  "  --team <id>             only sessions the binding line put in this team (T8)",
  "  --session <id>          only this session (repeatable, or comma-separated)",
  "  --kind <k,...>          prompt, message, reply, command, file, commit, push,",
  "                          publication",
  "  --limit <n>             sessions to return (default 10, at most 100)",
  "  --moments <n>           moments per session (default 5, at most 50)",
  "  --budget <ms>           stop reading after this long and name what was not read"
].join("\n");

export type CliStreams = {
  stdout?: (line: string) => void;
  stderr?: (line: string) => void;
};

type ParsedArgs = {
  command: string | null;
  target: string | null;
  /** every positional after the command; `digest` takes several */
  targets: string[];
  json: boolean;
  /** digest */
  checkGit: boolean;
  /** todos: print the whole list after each call */
  todoItems?: boolean;
  /** timeline */
  full?: boolean;
  allFiles?: boolean;
  options: ReadSessionOptions;
  /** watch */
  intervalMs?: number;
  onceOnChange: boolean;
  quiet: boolean;
  ticks?: number;
  /** fleet */
  since?: string;
  limit?: number;
  idleOver?: number;
  /** search */
  until?: string;
  team?: string;
  sessions: string[];
  kinds: string[];
  moments?: number;
  budgetMs?: number;
  /** join */
  episode?: string;
  liveOnly: boolean;
  inventoryDir?: string;
  registries: string[];
  promptSeq?: number;
  error?: string;
};

export function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = {
    command: null,
    target: null,
    targets: [],
    json: false,
    checkGit: true,
    onceOnChange: false,
    quiet: false,
    liveOnly: false,
    registries: [],
    sessions: [],
    kinds: [],
    options: {}
  };
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case "--prompt": {
        const seq = argv[++i];
        if (!seq || !/^\d+$/.test(seq) || !Number.isSafeInteger(Number(seq))) {
          return { ...parsed, error: "--prompt requires a non-negative sequence number" };
        }
        parsed.promptSeq = Number(seq);
        break;
      }
      case "--json":
        parsed.json = true;
        break;
      case "--no-dedupe":
        parsed.options.dedupe = false;
        break;
      case "--include-aggregate":
        parsed.options.includeAggregateLedgers = true;
        break;
      case "--include-transcripts":
        parsed.options.includeTranscripts = true;
        break;
      case "--root": {
        const value = argv[++i];
        if (!value) parsed.error = "--root needs a directory";
        else parsed.options.root = value;
        break;
      }
      case "--max-bytes": {
        const value = Number(argv[++i]);
        if (!Number.isFinite(value) || value <= 0) parsed.error = "--max-bytes needs a positive number";
        else parsed.options.maxBytesPerFile = value;
        break;
      }
      case "--items":
        parsed.todoItems = true;
        break;
      case "--full":
        parsed.full = true;
        break;
      case "--all-files":
        parsed.allFiles = true;
        break;
      case "--no-git":
        parsed.checkGit = false;
        break;
      case "--once-on-change":
        parsed.onceOnChange = true;
        break;
      case "--quiet":
        parsed.quiet = true;
        break;
      case "--interval": {
        const value = Number(argv[++i]);
        if (!Number.isFinite(value) || value <= 0) parsed.error = "--interval needs a positive number of ms";
        else parsed.intervalMs = value;
        break;
      }
      case "--ticks": {
        const value = Number(argv[++i]);
        if (!Number.isInteger(value) || value <= 0) parsed.error = "--ticks needs a positive integer";
        else parsed.ticks = value;
        break;
      }
      case "--since": {
        const value = argv[++i];
        if (!value) parsed.error = "--since needs a duration like 45m, 2h, 3d";
        else parsed.since = value;
        break;
      }
      case "--limit": {
        const value = Number(argv[++i]);
        if (!Number.isInteger(value) || value <= 0) parsed.error = "--limit needs a positive integer";
        else parsed.limit = value;
        break;
      }
      case "--idle-over": {
        const value = Number(argv[++i]);
        if (!Number.isFinite(value) || value < 0) parsed.error = "--idle-over needs a number of days";
        else parsed.idleOver = value;
        break;
      }
      case "--until": {
        const value = argv[++i];
        if (!value) parsed.error = "--until needs a duration, a date or an ISO time";
        else parsed.until = value;
        break;
      }
      case "--team": {
        const value = argv[++i];
        if (!value) parsed.error = "--team needs a team id";
        else parsed.team = value;
        break;
      }
      case "--session": {
        const value = argv[++i];
        if (!value) parsed.error = "--session needs a session id";
        else parsed.sessions.push(...value.split(",").map((v) => v.trim()).filter(Boolean));
        break;
      }
      case "--kind": {
        const value = argv[++i];
        if (!value) parsed.error = "--kind needs a moment kind";
        else parsed.kinds.push(...value.split(",").map((v) => v.trim()).filter(Boolean));
        break;
      }
      case "--moments": {
        const value = Number(argv[++i]);
        if (!Number.isInteger(value) || value <= 0) parsed.error = "--moments needs a positive integer";
        else parsed.moments = value;
        break;
      }
      case "--budget": {
        const value = Number(argv[++i]);
        if (!Number.isFinite(value) || value <= 0) parsed.error = "--budget needs a positive number of ms";
        else parsed.budgetMs = value;
        break;
      }
      case "--episode": {
        const value = argv[++i];
        if (!value) parsed.error = "--episode needs an episode folder name";
        else parsed.episode = value;
        break;
      }
      case "--live":
        parsed.liveOnly = true;
        break;
      case "--inventory": {
        const value = argv[++i];
        if (!value) parsed.error = "--inventory needs a directory";
        else parsed.inventoryDir = value;
        break;
      }
      case "--registry": {
        const value = argv[++i];
        if (!value) parsed.error = "--registry needs a directory";
        else parsed.registries.push(value);
        break;
      }
      default:
        if (arg.startsWith("--")) parsed.error = `unknown option ${arg}`;
        else positional.push(arg);
    }
  }
  parsed.command = positional[0] ?? null;
  parsed.target = positional[1] ?? null;
  parsed.targets = positional.slice(1);
  return parsed;
}

function line(value: string): string {
  return value;
}

export async function runCli(argv: string[], streams: CliStreams = {}): Promise<number> {
  const out = streams.stdout ?? ((text: string) => process.stdout.write(`${text}\n`));
  const err = streams.stderr ?? ((text: string) => process.stderr.write(`${text}\n`));

  if (argv.length === 0 || argv[0] === "--help" || argv[0] === "-h" || argv[0] === "help") {
    out(USAGE);
    return 0;
  }

  if (argv.slice(1).some((arg) => arg === "--help" || arg === "-h")) {
    const verb = argv[0];
    const lines = USAGE.split("\n");
    const start = lines.findIndex((entry) => entry.startsWith(`  ${verb} `));
    if (start >= 0) {
      out(`usage: miadi-hooks-interpret ${lines[start].trim().split(/ {2,}/)[0]} [options]`);
      out(lines[start].trim().split(/ {2,}/).slice(1).join(" "));
      for (let i = start + 1; lines[i]?.startsWith("                  "); i += 1) out(lines[i].trim());
      const options = lines.indexOf(`${verb} options:`);
      if (options >= 0) {
        for (let i = options + 1; lines[i]; i += 1) out(lines[i]);
      }
      if (verb === "todos") out("  --items                 include the whole list after each call");
      out("See miadi-hooks-interpret --help for shared options.");
      return 0;
    }
  }

  const args = parseArgs(argv);
  if (args.error) {
    err(`miadi-hooks-interpret: ${args.error}`);
    err(USAGE);
    return 2;
  }
  // `fleet`, `join`, `memory` and `search` answer across sessions, so they take no session id.
  const needsTarget = !["fleet", "join", "memory", "search"].includes(args.command ?? "");
  if (!args.command || (needsTarget && !args.target)) {
    err(USAGE);
    return 2;
  }
  const target = args.target ?? "";
  if (args.promptSeq !== undefined && (args.command !== "digest" || args.targets.length !== 1)) {
    err("--prompt requires digest and exactly one capture");
    return 2;
  }

  switch (args.command) {
    case "draft": {
      if (args.targets.length !== 1) {
        err("usage: miadi-hooks-interpret draft <miadi-tmux-uri> [--json]");
        return 2;
      }
      try {
        const draft = await readTmuxDraft(target);
        out(args.json ? JSON.stringify(draft, null, 2) : draft.text);
        return 0;
      } catch (error) {
        err(`miadi-hooks-interpret: ${error instanceof Error ? error.message : String(error)}`);
        return 1;
      }
    }
    case "session": {
      const { projection } = await interpretSession(target, args.options);
      if (args.json) {
        out(JSON.stringify(projection, null, 2));
        return 0;
      }
      const r = projection.read;
      out(line(`session   ${projection.session_id}`));
      out(line(`dir       ${projection.session_dir}`));
      out(line(`agents    ${projection.agents.join(", ") || "(none)"}`));
      if (projection.binding) {
        const b = projection.binding;
        const parts = [
          b.name,
          b.team ? `team ${b.team.id}` : null,
          b.episode ? `episode ${b.episode.id}` : null,
          b.recorded?.tmux ? `pane ${b.recorded.tmux}` : null,
          b.host,
          `${b.events} binding line(s)${b.ended ? ", ended" : ""}`
        ].filter(Boolean);
        out(line(`binding   ${parts.join(" · ")}`));
        for (const c of b.ceremonies ?? []) out(line(`ceremony  ${ceremonyLine(c)}`));
        if (b.mission) {
          out(line(`launched  by miadi-run mission ${b.mission.id} · prompt ${b.mission.prompt ?? "?"} · trace ${b.mission.trace ?? "?"} (seen in the ${b.mission.source ?? "?"})`));
        }
      }
      out(line(`state     ${projection.state.status} — ${projection.state.detail}`));
      out(line(`window    ${projection.first_at ?? "?"} → ${projection.last_at ?? "?"}`));
      out(line(`          ${projection.time_note}`));
      out(line(""));
      out(line(`mission   ${projection.mission ? truncate(projection.mission.text, 300) : "(no prompt captured)"}`));
      out(line(`prompts   ${projection.prompts.length}`));
      if (projection.images.length) {
        const withImages = projection.prompts.filter((p) => p.images?.length);
        const unmatched = projection.images.filter((im) => im.prompt_seq === null).length;
        out(line(`images    ${projection.images.length} attached · ${withImages.length} captured prompt(s) carry them · ${projection.session_dir}/images/${unmatched ? ` · ${unmatched} joined to no captured prompt` : ""}`));
        for (const p of withImages.slice(-5)) {
          out(line(`  #${p.seq} ${p.images?.length} image(s) · ${truncate(p.text.trim(), 100)}`));
        }
      }
      out(line(`plans     ${projection.plans_proposed.length} proposed (derived from tool.before on a plan tool)`));
      // A bare integer beside an unknown rejected tool is the exact defect 0.2.0
      // is closing: the confidence travels WITH the number, never under it.
      const cls = projection.classification.corrections;
      out(
        line(
          `corrections ${projection.corrections.length} counted` +
            (cls.floor ? ` · weakest evidence: ${cls.floor}` : "") +
            (projection.corrections_disputed.length > 0
              ? ` · ${projection.corrections_disputed.length} excluded`
              : "")
        )
      );
      out(line(`          ${projection.corrections_note}`));
      for (const correction of projection.corrections.slice(0, 3)) {
        out(
          line(
            `  ↳ ${correction.rejected_tool ?? "(no tool named)"}: ${truncate(correction.text ?? "(no text)", 160)}`
          )
        );
        out(line(`     evidence: ${correction.confidence} — ${correction.evidence.join(", ")}`));
      }
      for (const correction of projection.corrections_disputed.slice(0, 3)) {
        out(line(`  ⚐ EXCLUDED: ${truncate(correction.text ?? "(no text)", 140)}`));
        out(line(`     ${correction.reason}`));
      }
      out(line(`stops     ${projection.stops}`));
      out(line(""));
      out(line(`tools     ${formatCounts(projection.tool_counts)}`));
      out(
        line(
          `created   ${projection.creations.length} path(s)` +
            (projection.files_written.length > 0
              ? ` · files-written index: ${projection.files_written.length} line(s)`
              : " · no files-written index (write tools' inputs only)") +
            (projection.memories.length > 0 ? ` · memory: ${projection.memories.length} file(s)` : "")
        )
      );
      for (const creation of projection.creations.slice(0, 8)) {
        out(
          line(
            `  · ${creation.path} (${creation.tools.join("/")} ×${creation.writes}` +
              `${creation.kinds?.length ? `, ${creation.kinds.join("/")}` : ""})` +
              `${creation.copy ? ` → ${creation.copy}` : ""}`
          )
        );
      }
      if (projection.publications.length > 0) {
        out(line(`published ${projection.publications.length}`));
        for (const pub of projection.publications.slice(-8)) {
          out(line(`  ✦ ${pub.kind} ${pub.url ?? pub.repo ?? "?"}`));
        }
      }
      out(line(""));
      out(line(`read      ${r.records_parsed} records from ${r.files_read.length} file(s), ${r.lines_seen} lines, order=${r.ordering}`));
      out(line(`          ${r.malformed_skipped} malformed line(s) skipped, ${r.multiline_recovered} pretty-printed record(s) recovered${r.glued_recovered ? `, ${r.glued_recovered} split from glued lines` : ""}`));
      out(line(`          ${r.duplicates_collapsed} duplicate record(s) collapsed, ${r.files_skipped.length} file(s) skipped`));
      if (r.truncated_files.length > 0) {
        out(line(`          TRUNCATED: ${r.truncated_files.join(", ")} — tail not read`));
      }
      const sides = Object.entries(r.side_ledgers ?? {});
      if (sides.length > 0) {
        out(line(`          side ledgers: ${sides.map(([k, v]) => `${k}×${v}`).join(", ")}`));
      }
      const unmapped = Object.entries(r.unmapped_native_events).sort((a, b) => b[1] - a[1]);
      if (unmapped.length > 0) {
        out(line(`          unmapped native events: ${unmapped.slice(0, 6).map(([k, v]) => `${k}×${v}`).join(", ")}`));
      }
      return 0;
    }

    case "join": {
      const joins = sessionJoins({
        root: args.options.root,
        registries: args.registries.length > 0 ? args.registries : undefined,
        inventoryDir: args.inventoryDir,
        sessionIds: args.targets.length > 0 ? args.targets : undefined,
        episode: args.episode,
        liveOnly: args.liveOnly
      });
      if (args.json) {
        out(JSON.stringify(joins, null, 2));
        return 0;
      }
      for (const j of joins) {
        const where = j.live
          ? `live ${j.live.pane_id ?? "?"} ${j.live.tmux_session ?? ""} ${j.live.status ?? ""}`.trim()
          : j.recorded
            ? `was ${j.recorded.pane_id ?? "?"} at ${j.recorded.at}`
            : "no pane";
        out(line(`${j.session_id}  ${where}`));
        out(
          line(
            `  ${j.name ?? "(no name)"} · team ${j.team?.id ?? "?"} · episode ${j.episode?.id ?? "-"}` +
              (j.ceremonies ? ` · ceremony ${j.ceremonies.map((c) => c.id).join(", ")}` : "") +
              (j.inventory ? ` · inventory ${j.inventory.status ?? "?"} (${j.inventory.modified_at})` : "")
          )
        );
      }
      return 0;
    }

    case "activity": {
      const found = [];
      for (const id of args.targets) {
        const { events } = await readSession(id, args.options);
        found.push(activityOf(id, events));
      }
      const kept = args.idleOver == null ? found : found.filter((a) => a.idle_days != null && a.idle_days >= (args.idleOver as number));
      if (args.json) {
        out(JSON.stringify(kept, null, 2));
        return 0;
      }
      for (const a of kept) out(line(renderActivity(a)));
      return 0;
    }

    case "todos": {
      const timelines = [];
      for (const id of args.targets) {
        const { events } = await readSession(id, args.options);
        timelines.push(buildTodoTimeline(events));
      }
      if (args.json) {
        out(JSON.stringify(timelines.length === 1 ? timelines[0] : timelines, null, 2));
        return 0;
      }
      timelines.forEach((t, i) => {
        if (i > 0) out(line("────────"));
        for (const l of renderTodoTimeline(t, { items: args.todoItems })) out(line(l));
      });
      return 0;
    }

    case "timeline": {
      const unknown = args.kinds.filter((k) => !(TIMELINE_KINDS as readonly string[]).includes(k));
      if (unknown.length) {
        err(`miadi-hooks-interpret: timeline has no kind ${unknown.join(", ")}; it has ${TIMELINE_KINDS.join(", ")}`);
        return 2;
      }
      const views = [];
      try {
        for (const id of args.targets) {
          views.push(
            await readTimeline(id, {
              ...args.options,
              limit: args.limit,
              since: args.since,
              until: args.until,
              kinds: args.kinds as TimelineKind[],
              full: args.full,
              allFiles: args.allFiles,
              checkGit: args.checkGit
            })
          );
        }
      } catch (error) {
        err(`miadi-hooks-interpret: ${String(error instanceof Error ? error.message : error)}`);
        return 1;
      }
      if (args.json) {
        out(JSON.stringify(views.length === 1 ? views[0] : views, null, 2));
        return 0;
      }
      views.forEach((view, i) => {
        if (i > 0) out("\n---\n");
        for (const l of renderTimeline(view)) out(l);
      });
      return 0;
    }

    case "digest": {
      if (args.promptSeq !== undefined) {
        try {
          const dir = resolveSessionDir(target, args.options.root);
          if (isOwnCapturePath(dir) !== true) throw new Error("the capture must exist and belong to this account");
          const { events } = await readSession(target, {
            ...args.options,
            fileFilter: (name) => {
              // Skipping a ledger could renumber the events shown in the digest.
              if (isOwnCapturePath(join(dir, name)) === false) throw new Error("the capture contains a ledger belonging to another account");
              return true;
            }
          });
          const event = events.find((entry) => entry.seq === args.promptSeq && entry.canonical_event === "prompt.submit");
          const value = event && promptTextOf(event.payload);
          if (!value) throw new Error(`no captured prompt #${args.promptSeq}`);
          out(args.json ? JSON.stringify({ seq: args.promptSeq, text: value, chars: value.length }) : value);
          return 0;
        } catch (error) {
          err(`miadi-hooks-interpret: ${String(error instanceof Error ? error.message : error)}`);
          return 1;
        }
      }
      const promptReadFlags = [
        args.options.includeAggregateLedgers && "--include-aggregate",
        args.options.includeTranscripts && "--include-transcripts",
        args.options.dedupe === false && "--no-dedupe",
        args.options.maxBytesPerFile !== undefined && `--max-bytes ${args.options.maxBytesPerFile}`
      ].filter(Boolean).map((flag) => ` ${flag}`).join("");
      const digests = [];
      for (const id of args.targets) {
        const { events, report } = await readSession(id, args.options);
        digests.push(buildDigest(projectSession(events, report), events, { checkGit: args.checkGit, promptReadFlags }));
      }
      if (args.json) {
        out(JSON.stringify(digests.length === 1 ? digests[0] : digests, null, 2));
        return 0;
      }
      digests.forEach((digest, i) => {
        if (i > 0) out(line("────────"));
        for (const l of renderDigest(digest)) out(line(l));
      });
      return 0;
    }

    case "aspects": {
      const { aspects, ceremony } = await interpretSession(target, args.options);
      if (args.json) {
        out(JSON.stringify({ aspects, ceremony }, null, 2));
        return 0;
      }
      for (const aspect of aspects) {
        const check = validateAspect(aspect);
        out(line(`${render(aspect)}`));
        out(line(`   [${check.word_count}/55 words${check.ok ? "" : " — OVER LIMIT"}] from ${aspect.derived_from.join(", ")}`));
        out(line(""));
      }
      out(line(`ceremony  observes session:${ceremony.implementer_session_id} · store hint ${ceremony.store_hint} · written=${ceremony.written}`));
      return aspects.every((a) => validateAspect(a).ok) ? 0 : 1;
    }

    case "agents": {
      const correlation = correlateAgents(target, args.options.root);
      if (args.json) {
        out(JSON.stringify(correlation, null, 2));
        return 0;
      }
      out(line(`session   ${correlation.session_id}`));
      out(line(`agents/   ${correlation.exists ? correlation.agents_dir : "(no agents directory)"}`));
      out(line(`counts    ${correlation.counts.manifests} manifest(s), ${correlation.counts.outputs} output(s), ${correlation.counts.paired} paired`));
      out(line(`orphans   ${correlation.counts.orphan_outputs} output(s) with NO dispatch manifest`));
      out(line(`pending   ${correlation.counts.pending_launches} manifest(s) with no output yet`));
      out(line(""));
      for (const pair of correlation.pairs) {
        const label =
          pair.launch?.description ?? pair.output?.description ?? "(no description)";
        const when = pair.launch?.launched_at ?? pair.output?.completed_at ?? "?";
        out(line(`  ${pair.state.padEnd(24)} ${pair.agent_id}  ${when}  ${truncate(label, 60)}`));
      }
      return 0;
    }

    case "ceremony": {
      const { ceremony } = await interpretSession(target, args.options);
      out(JSON.stringify(ceremony, null, 2));
      return 0;
    }

    case "watch": {
      return watchSession(target, {
        ...args.options,
        intervalMs: args.intervalMs,
        onceOnChange: args.onceOnChange,
        quiet: args.quiet,
        json: args.json,
        maxTicks: args.ticks,
        onLine: out
      });
    }

    case "fleet": {
      let scan;
      try {
        scan = await scanFleet({
          ...args.options,
          since: args.since,
          limit: args.limit
        });
      } catch (error) {
        err(`miadi-hooks-interpret: ${String(error instanceof Error ? error.message : error)}`);
        return 2;
      }
      if (args.json) {
        out(JSON.stringify(scan, null, 2));
        return 0;
      }
      for (const l of renderFleet(scan)) out(l);
      return 0;
    }

    case "memory": {
      let scan;
      try {
        scan = scanMemory({ root: args.options.root, project: args.target ?? undefined });
      } catch (error) {
        err(`miadi-hooks-interpret: ${String(error instanceof Error ? error.message : error)}`);
        return 2;
      }
      if (args.json) {
        out(JSON.stringify(scan, null, 2));
        return 0;
      }
      for (const l of renderMemoryScan(scan)) out(l);
      return 0;
    }

    case "search": {
      const query = args.targets.join(" ").trim();
      if (!query) {
        err("miadi-hooks-interpret: search needs words to look for");
        return 2;
      }
      let search;
      try {
        search = await searchSessions({
          ...args.options,
          query,
          since: args.since,
          until: args.until,
          team: args.team,
          sessions: args.sessions.length ? args.sessions : undefined,
          kinds: args.kinds.length ? (args.kinds as SearchMomentKind[]) : undefined,
          limit: args.limit,
          moments: args.moments,
          budgetMs: args.budgetMs
        });
      } catch (error) {
        err(`miadi-hooks-interpret: ${String(error instanceof Error ? error.message : error)}`);
        return 2;
      }
      if (args.json) {
        out(JSON.stringify(search, null, 2));
        return 0;
      }
      for (const l of renderSearch(search)) out(l);
      return 0;
    }

    case "pane": {
      const correlation = await correlatePane(target, args.options);
      if (args.json) {
        out(JSON.stringify(correlation, null, 2));
        return 0;
      }
      for (const l of renderPane(correlation)) out(l);
      // A correlation that names no pane is a successful, honest answer — not a
      // failure. Exit 0 in every case except a tmux that could not be reached.
      return correlation.confidence === "tmux-unavailable" ? 1 : 0;
    }

    default:
      err(`miadi-hooks-interpret: unknown command "${args.command}"`);
      err(USAGE);
      return 2;
  }
}

function truncate(text: string, max: number): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

function formatCounts(counts: Record<string, number>): string {
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) return "(none)";
  return entries.map(([name, count]) => `${name}×${count}`).join(" ");
}

if (require.main === module) {
  // `… | head` closes the pipe early. That is a reader that has enough, not a failure, and a
  // stack trace in its place is noise for the agent that piped it.
  process.stdout.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code === "EPIPE") process.exit(0);
    throw error;
  });
  runCli(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error: unknown) => {
      process.stderr.write(`miadi-hooks-interpret: ${String(error)}\n`);
      process.exitCode = 1;
    });
}
