// sessions — one join from an agent's session id to where it stands now: its
// live pane, its team, its episode and its inventory record (jgwill/Miadi#679
// F17, jgwill/Miadi#746). Before this module the same binding line was read by
// four separate readers: the witness service's threads.mjs, @miadi/voice's
// origin check, @miadi/episodic-memory-schema's episode projection, and this
// package's cwd-based `pane` heuristic.
//
// Three sources, each read for what it is:
//
//   <sessiondata>/data/terminal_bindings.jsonl
//       The binding line the session-observability hooks append: one JSON line
//       per session.start, .rename, .end or .observed, with the pane, team and
//       episode as they were at that moment (jgwill/miadi-orchestration-kit#56).
//       History, never "now".
//   ~/.claude/sessions/<pid>.json
//       The registry Claude Code keeps for each running session: its tmux pane
//       now, its status and its name. An entry counts only while its pid is
//       alive AND is the same process (`procStart` equals the start time in
//       /proc/<pid>/stat), so a reused pid never makes a dead session look live.
//   <inventory>/<session_id>.json
//       The witness team's inventory record, read as a dated snapshot. Its
//       `binding` is never used for the pane: on 2026-10-08, 13 of 16
//       inventoried live sessions sat in a different pane than their record said.
//
// The pane to steer or peek is `live.pane_id`. `recorded` stays beside it,
// dated, so a reader sees where the session was last recorded when it is not
// running here. A recorded pane is never promoted to a live one: after a tmux
// restore, another occupant may hold it.
//
// What never enters a join or an observation: argv, cwd, transcript_path and
// pid. They stay on the host.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { DEFAULT_SESSIONDATA_ROOT } from "./read";

/** Where the binding line sits under a sessiondata root. */
export const BINDING_LINE_RELATIVE_PATH = join("data", "terminal_bindings.jsonl");

/** The live registry of the user running this process. */
export const DEFAULT_LIVE_REGISTRY = join(homedir(), ".claude", "sessions");

export interface BindingLineInput {
  at?: unknown;
  event?: unknown;
  agent?: unknown;
  session_id?: unknown;
  name?: unknown;
  tmux?: unknown;
  team?: unknown;
  episode?: unknown;
  launch_alias?: unknown;
  host?: unknown;
  mission?: unknown;
  /** the ceremony the session was started for. Since 0.19.0. */
  ceremony?: unknown;
  /** read only for the parent of a `--resume <id> --fork-session` launch; never kept. Since 0.8.0. */
  argv?: unknown;
}

/**
 * The miadi-run mission that started a session: one pinned prompt version from the tracing
 * provider (jgwill/miadi-orchestration-kit skills/miadi-run). The capture writes it on the
 * binding line from the seat's first prompt that names the mission's prompt.md (`source:
 * "prompt"`), or from MIADI_RUN_MISSION (`source: "env"`). Since 0.5.0.
 */
export interface SessionMission {
  id: string;
  /** `miadi-tracing:<domain>/prompt/<name>@<version>` */
  prompt?: string;
  name?: string;
  version?: number;
  sha256?: string;
  /** `miadi-tracing:<domain>/trace/<id>` */
  trace?: string;
  episode?: string;
  source?: string;
}

/**
 * A ceremony a session was started for (jgwill/Miadi#1124). The capture writes it on the binding line from
 * `MIADI_CEREMONY` (`source: "env"`), the tmux option `@miadi-ceremony` (`"tmux"`) or the session's own earlier line
 * (`"binding"`). `participation` is there once the session has written its place in the ceremony; without it, the
 * ceremony was named and no place was written. Where the session is in it now is on the wheel, not here. Since 0.19.0.
 */
export interface SessionCeremony {
  id: string;
  /** `worker`, `witness`, `coordinator` or `companion` */
  role?: string;
  /** `<ceremony id>/p<n>` */
  participation?: string;
  source?: string;
}

/**
 * How a session belongs to a mission (jgwill/Miadi#868). `received`: the seat it was given to,
 * from its `session.mission` line or the record's seat. `signed`: it wrote one of the mission's
 * events. `fork-of`: a fork (`--resume … --fork-session`) of a session that belongs; `of` names
 * the parent. `named-after`: its name or tmux session begins with the prompt's name, the
 * convention of trace d87a4c11 (William, 2026-10-25: such a session belongs). Since 0.8.0.
 */
export type MissionLinkHow = "received" | "signed" | "fork-of" | "named-after";

export interface SessionMissionLink {
  /** the mission, `<prompt-name>.v<N>` */
  id: string;
  how: MissionLinkHow;
  of?: string;
}

/** What a host knows of a mission from its record (miadi-run's `mission.json`). Since 0.8.0. */
export interface MissionLinkInput {
  id: string;
  /** the prompt's name, `miadiRun-<yyMMddHHmm>-…` */
  promptName?: string;
  /** the sessions it was given to */
  seats?: readonly string[];
  /** the sessions that wrote its events */
  signers?: readonly string[];
}

export interface Labelled {
  id: string;
  source?: string;
}

/** The pane as the binding line last recorded it: a dated snapshot, not the live pane. */
export interface RecordedPane {
  /** `session:window.pane` */
  tmux?: string;
  pane_id?: string;
  /** when the line that recorded this pane was written */
  at: string;
}

/** A session running now, from the live registry. */
export interface LiveSession {
  session_id: string;
  name?: string;
  tmux_session?: string;
  pane_id?: string;
  status?: string;
  /** when the registry entry was last updated */
  updated_at?: string;
}

/** The episode an inventory record names. `folder` is its dated folder name. Since 0.6.0. */
export interface InventoryEpisode {
  folder?: string;
  number?: number;
  title?: string;
}

/** One entry of a record's list: its title, and whom it waits on when the record says. Since 0.6.0. */
export interface InventoryItem {
  title: string;
  waits_on?: string;
}

/** What a record's purpose stands on without changing it (`related`), as the record writes each ref. Since 0.10.0. */
export interface InventoryRelated {
  episodes?: string[];
  issues?: string[];
  circles?: string[];
  ceremonies?: string[];
  foundations?: string[];
  sessions?: string[];
}

/** One miadi-run mission a record names (`missions[]`): its id and how the session belongs to it. Since 0.10.0. */
export interface InventoryMission {
  id: string;
  how?: string;
  given_at?: string;
  episode?: string;
}

/** What a session did with a capability (`capabilities[]`), in the episode door's shape. Since 0.10.0. */
export interface InventoryCapability {
  /** `miadi-capability://<owner>/<repo>/<kind>/<name>`, or the record's words for one the registry does not read */
  capability: string;
  relation?: string;
  version?: string;
  evidence?: string[];
}

/** The inventory record, read as a dated snapshot and never written. */
export interface InventorySnapshot {
  path: string;
  status?: string;
  team?: string;
  team_fit?: unknown;
  disposition?: unknown;
  /** the record's own `date` field */
  date?: string;
  /** `owner/repo` of the repository the session worked in, as the record says. Since 0.7.0. */
  repo?: string;
  /** the tmux session the record names. Since 0.7.0. */
  tmux_session_name?: string;
  /** `links.evidence[].ref`: what the session started from, a Miadi review among them. Since 0.7.0. */
  evidence?: string[];
  /** `links.trace[].ref`: each commit the session made, `owner/repo@sha`. Since 0.10.0. */
  trace?: string[];
  related?: InventoryRelated;
  missions?: InventoryMission[];
  capabilities?: InventoryCapability[];
  /** What the record holds for a reader, by title only: the keeper's descriptions stay in the file. Since 0.6.0. */
  mission?: string;
  episode?: InventoryEpisode;
  work_completed?: InventoryItem[];
  held_decisions?: InventoryItem[];
  next_steps?: InventoryItem[];
  /** the file's modification time: the snapshot is no newer than this */
  modified_at: string;
}

export interface SessionJoin {
  session_id: string;
  agent?: string;
  name?: string;
  host?: string;
  team?: Labelled;
  /** the episode named by the newest line that named one it works in (never a `declared` fallback) */
  episode?: Labelled;
  /** every episode folder the line bound this session to, in first-seen order */
  episodes: string[];
  launch_alias?: string;
  /** the pinned tracing prompt that started it, when a miadi-run mission did. Since 0.5.0. */
  mission?: SessionMission;
  /** the ceremonies its lines name, in first-seen order. Since 0.19.0. */
  ceremonies?: SessionCeremony[];
  /** the session this one forked from (`--resume <id> --fork-session`). Since 0.8.0. */
  fork_of?: string;
  /** the missions it belongs to and how, when `missions` were given or a line names one. Since 0.8.0. */
  missions?: SessionMissionLink[];
  /** absent for a session the registry knows and the binding line does not */
  first_seen?: string;
  last_seen?: string;
  last_event?: string;
  /** the newest event recorded is a `session.end` */
  ended: boolean;
  /** how many binding lines this session has */
  events: number;
  recorded?: RecordedPane;
  /** null when the session is not running under the registries read */
  live: LiveSession | null;
  inventory: InventorySnapshot | null;
}

export interface EpisodeSessionObservation {
  session_id: string;
  agent?: string;
  /** The session's name as it was last set. */
  name?: string;
  /** `session:window.pane`, the last pane the line recorded; a dated snapshot, not the live pane. */
  tmux?: string;
  pane_id?: string;
  team?: Labelled;
  /** How the line knew the episode: `declared`, `cwd`, `add-dir`, … */
  episode_source?: string;
  launch_alias?: string;
  /** the pinned tracing prompt that started it, when a miadi-run mission did. Since 0.5.0. */
  mission?: SessionMission;
  /** the ceremonies its lines name, in first-seen order. Since 0.19.0. */
  ceremonies?: SessionCeremony[];
  host?: string;
  first_seen: string;
  last_seen: string;
  last_event: string;
  /** The last event recorded is a `session.end`. */
  ended: boolean;
  /** How many events the line holds for this session in this episode. */
  events: number;
}

// ---------- pure: the binding line ----------

const text = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

/** Parse a JSONL text tolerantly: a bad line is skipped, never a throw. */
export function parseBindingLines(jsonl: string): BindingLineInput[] {
  const out: BindingLineInput[] = [];
  for (const line of jsonl.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const value = JSON.parse(trimmed);
      if (typeof value === "object" && value !== null && !Array.isArray(value)) out.push(value as BindingLineInput);
    } catch {
      // a torn line while the writer appends; skip it
    }
  }
  return out;
}

function labelledOf(value: unknown): Labelled | undefined {
  if (typeof value === "string") return text(value) ? { id: text(value)! } : undefined;
  if (typeof value !== "object" || value === null) return undefined;
  const r = value as Record<string, unknown>;
  const id = text(r.id);
  if (!id) return undefined;
  const source = text(r.source);
  return source ? { id, source } : { id };
}

/**
 * The episode a line says the session works in. A `declared` episode is the
 * fallback to MIADI_CHRONICLE_PROD_EPISODE, which every shell exports: it names
 * the episode in production, not the session's, so it binds nothing. The kit
 * applies the same rule (`workedEpisode` in
 * claude/miadi-session-observability/scripts/miadi-fork.mjs). On 2026-10-10,
 * 699 of 939 lines on gaia carried that fallback.
 */
function workedEpisodeOf(value: unknown): Labelled | undefined {
  const episode = labelledOf(value);
  return episode && episode.source !== "declared" ? episode : undefined;
}

function nameOf(value: unknown): string | undefined {
  return typeof value === "object" && value !== null ? text((value as Record<string, unknown>).name) : text(value);
}

function tmuxOf(value: unknown): { tmux?: string; pane_id?: string } {
  if (typeof value !== "object" || value === null) return {};
  const r = value as Record<string, unknown>;
  const session = text(r.session);
  const window = typeof r.window === "number" ? r.window : undefined;
  const pane = typeof r.pane === "number" ? r.pane : undefined;
  const paneId = text(r.pane_id);
  return {
    ...(session ? { tmux: `${session}${window !== undefined ? `:${window}` : ""}${pane !== undefined ? `.${pane}` : ""}` } : {}),
    ...(paneId ? { pane_id: paneId } : {})
  };
}

/** One session folded from its lines, newest line winning field by field. */
type Fold = {
  session_id: string;
  agent?: string;
  name?: string;
  host?: string;
  team?: Labelled;
  episode?: Labelled;
  episodes: string[];
  launch_alias?: string;
  mission?: SessionMission;
  ceremonies?: SessionCeremony[];
  fork_of?: string;
  first_seen: string;
  last_seen: string;
  last_event: string;
  ended: boolean;
  events: number;
  tmux?: string;
  pane_id?: string;
  /** when the pane above was recorded */
  pane_at?: string;
};

/**
 * Add one line to a session's fold. Each field takes the newest line that
 * carries it, so a line that lacks a field (a `session.end` usually has no
 * pane) never erases what an earlier line recorded, and an older line arriving
 * late never rolls a newer value back.
 */
function missionOf(value: unknown): SessionMission | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const m = value as Record<string, unknown>;
  const id = text(m["id"]);
  if (!id) return undefined;
  const mission: SessionMission = { id };
  for (const key of ["prompt", "name", "sha256", "trace", "episode", "source"] as const) {
    const v = text(m[key]);
    if (v) mission[key] = v;
  }
  if (typeof m["version"] === "number") mission.version = m["version"] as number;
  return mission;
}

/** The ceremonies held so far with this line's: one entry per ceremony. A place once written stays, and so does how it was first named. */
function ceremoniesWith(held: SessionCeremony[] | undefined, value: unknown, newest: boolean): SessionCeremony[] | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return held;
  const c = value as Record<string, unknown>;
  const id = text(c["id"]);
  if (!id) return held;
  const said = defined<SessionCeremony>({ id, role: text(c["role"]), participation: text(c["participation"]), source: text(c["source"]) });
  if (!held?.some((one) => one.id === id)) return [...(held ?? []), said];
  return held.map((one) => (one.id !== id ? one : newest ? { ...one, ...said, ...(one.source ? { source: one.source } : {}) } : { ...said, ...one }));
}

/** The parent of a `--resume <id> --fork-session` launch; nothing else of argv is read. */
function forkOf(argv: unknown): string | undefined {
  if (!Array.isArray(argv) || !argv.includes("--fork-session")) return undefined;
  const i = argv.indexOf("--resume");
  return i >= 0 ? text(argv[i + 1]) : undefined;
}

function foldLine(current: Fold | undefined, line: BindingLineInput, sessionId: string, at: string): Fold {
  const event = text(line.event) ?? "unknown";
  const newest = !current || at >= current.last_seen;
  const pick = <T>(incoming: T | undefined, held: T | undefined): T | undefined =>
    incoming === undefined ? held : held === undefined || newest ? incoming : held;
  const pane = tmuxOf(line.tmux);
  const hasPane = pane.tmux !== undefined || pane.pane_id !== undefined;
  const takePane = hasPane && (!current?.pane_at || at >= current.pane_at);
  const episode = workedEpisodeOf(line.episode);
  const episodes = current ? current.episodes : [];
  return {
    session_id: sessionId,
    agent: pick(text(line.agent), current?.agent),
    name: pick(nameOf(line.name), current?.name),
    host: pick(text(line.host), current?.host),
    team: pick(labelledOf(line.team), current?.team),
    episode: pick(episode, current?.episode),
    episodes: episode && !episodes.includes(episode.id) ? [...episodes, episode.id] : episodes,
    launch_alias: pick(text(line.launch_alias), current?.launch_alias),
    mission: pick(missionOf(line.mission), current?.mission),
    ceremonies: ceremoniesWith(current?.ceremonies, line.ceremony, newest),
    fork_of: current?.fork_of ?? forkOf(line.argv),
    first_seen: current && current.first_seen < at ? current.first_seen : at,
    last_seen: newest ? at : current!.last_seen,
    last_event: newest ? event : current!.last_event,
    ended: newest ? event === "session.end" : current!.ended,
    events: (current?.events ?? 0) + 1,
    tmux: takePane ? pane.tmux : current?.tmux,
    pane_id: takePane ? pane.pane_id : current?.pane_id,
    pane_at: takePane ? at : current?.pane_at
  };
}

function foldLines(lines: readonly BindingLineInput[], keep: (line: BindingLineInput) => boolean): Map<string, Fold> {
  const byId = new Map<string, Fold>();
  for (const line of lines) {
    if (!keep(line)) continue;
    const sessionId = text(line.session_id);
    const at = text(line.at);
    if (!sessionId || !at) continue;
    byId.set(sessionId, foldLine(byId.get(sessionId), line, sessionId, at));
  }
  return byId;
}

/** Oldest first sighting first; a session never seen on the line sorts last. */
function byFirstSeen<T extends { first_seen?: string }>(a: T, b: T): number {
  if (a.first_seen === b.first_seen) return 0;
  if (a.first_seen === undefined) return 1;
  if (b.first_seen === undefined) return -1;
  return a.first_seen < b.first_seen ? -1 : 1;
}

/** Drop the keys whose value is undefined, so a record carries only what is known. */
function defined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}

/**
 * The sessions bound to `episodeFolder`, one record each, ordered by first
 * sighting, counting only the lines that name that episode as worked in, never
 * as the `declared` fallback (proposal "What an
 * Episode Holds", A5 and D4/O5; jgwill/Miadi#769). A folder is matched exactly;
 * an episode number alone is not an identity here (two folders may carry one
 * number). Moved here from @miadi/episodic-memory-schema so the binding line
 * has one reader.
 */
export function observeEpisodeSessions(lines: readonly BindingLineInput[], episodeFolder: string): EpisodeSessionObservation[] {
  const folds = foldLines(lines, (line) => workedEpisodeOf(line.episode)?.id === episodeFolder);
  return [...folds.values()]
    .map((f) =>
      defined<EpisodeSessionObservation>({
        session_id: f.session_id,
        agent: f.agent,
        name: f.name,
        tmux: f.tmux,
        pane_id: f.pane_id,
        team: f.team,
        episode_source: f.episode?.source,
        launch_alias: f.launch_alias,
        mission: f.mission,
        ceremonies: f.ceremonies,
        host: f.host,
        first_seen: f.first_seen,
        last_seen: f.last_seen,
        last_event: f.last_event,
        ended: f.ended,
        events: f.events
      })
    )
    .sort(byFirstSeen);
}

// ---------- pure: the live registry ----------

/** `name:@window.%pane`, the registry's tmux field. */
export function tmuxFromRegistry(value: unknown): { session: string; window: number; pane_id: string } | null {
  const match = typeof value === "string" ? value.match(/^(.*):@(\d+)\.(%\d+)$/) : null;
  return match ? { session: match[1], window: Number(match[2]), pane_id: match[3] } : null;
}

/** One registry entry as a live session. Liveness is the reader's check, not this one's. */
export function liveSessionOf(entry: unknown): LiveSession | null {
  if (typeof entry !== "object" || entry === null) return null;
  const r = entry as Record<string, unknown>;
  const sessionId = text(r.sessionId);
  if (!sessionId) return null;
  const tmux = tmuxFromRegistry(r.tmux);
  return defined<LiveSession>({
    session_id: sessionId,
    name: text(r.name),
    tmux_session: tmux?.session,
    pane_id: tmux?.pane_id,
    status: text(r.status),
    updated_at: typeof r.updatedAt === "number" ? new Date(r.updatedAt).toISOString() : undefined
  });
}

// ---------- pure: the join ----------

export interface JoinInput {
  lines: readonly BindingLineInput[];
  live?: readonly LiveSession[];
  inventory?: ReadonlyMap<string, InventorySnapshot>;
}

/**
 * Every session the binding line or the registry knows, joined by session id,
 * ordered by first sighting (a session only the registry knows comes last).
 */
export function joinSessions({ lines, live = [], inventory = new Map() }: JoinInput): SessionJoin[] {
  const folds = foldLines(lines, () => true);
  const liveById = new Map(live.map((s) => [s.session_id, s]));
  const ids = new Set([...folds.keys(), ...liveById.keys()]);
  return [...ids]
    .map((id) => {
      const f = folds.get(id);
      return defined<SessionJoin>({
        session_id: id,
        agent: f?.agent,
        name: liveById.get(id)?.name ?? f?.name,
        host: f?.host,
        team: f?.team,
        episode: f?.episode,
        episodes: f?.episodes ?? [],
        launch_alias: f?.launch_alias,
        mission: f?.mission,
        ceremonies: f?.ceremonies,
        fork_of: f?.fork_of,
        first_seen: f?.first_seen,
        last_seen: f?.last_seen,
        last_event: f?.last_event,
        ended: f?.ended ?? false,
        events: f?.events ?? 0,
        recorded: f?.pane_at ? defined<RecordedPane>({ tmux: f.tmux, pane_id: f.pane_id, at: f.pane_at }) : undefined,
        live: liveById.get(id) ?? null,
        inventory: inventory.get(id) ?? null
      });
    })
    .sort(byFirstSeen);
}

/**
 * Each session's missions, and how it belongs to each (jgwill/Miadi#868). Read over every session
 * of the line, before any filter, so a fork's parent is always in view. The order of strength:
 * received and signed (records), then fork-of (argv), then named-after (a naming convention). A
 * session named after two prompts, one the prefix of the other, takes the longer. Since 0.8.0.
 */
export function linkMissions(joins: SessionJoin[], missions: readonly MissionLinkInput[] = []): SessionJoin[] {
  const prompts = new Map<string, string>();
  for (const m of missions) if (m.promptName) prompts.set(m.id, m.promptName);
  for (const j of joins) if (j.mission?.id && j.mission.name && !prompts.has(j.mission.id)) prompts.set(j.mission.id, j.mission.name);

  const strong = new Map<string, SessionMissionLink[]>();
  const named = new Map<string, SessionMissionLink[]>();
  const forks = new Map<string, SessionMissionLink[]>();
  const has = (m: Map<string, SessionMissionLink[]>, sid: string, id: string) => (m.get(sid) ?? []).some((l) => l.id === id);
  const add = (m: Map<string, SessionMissionLink[]>, sid: string, link: SessionMissionLink) => {
    if (!has(m, sid, link.id)) m.set(sid, [...(m.get(sid) ?? []), link]);
  };

  for (const j of joins) if (j.mission?.id) add(strong, j.session_id, { id: j.mission.id, how: "received" });
  for (const m of missions) for (const sid of m.seats ?? []) add(strong, sid, { id: m.id, how: "received" });
  for (const m of missions) for (const sid of m.signers ?? []) if (!has(strong, sid, m.id)) add(strong, sid, { id: m.id, how: "signed" });

  for (const j of joins) {
    const names = [j.name, j.recorded?.tmux?.split(":")[0], j.live?.tmux_session].filter((n): n is string => !!n);
    let best: [string, string] | undefined;
    for (const [id, prompt] of prompts) {
      if (!names.some((n) => n === prompt || n.startsWith(`${prompt}-`))) continue;
      if (!best || prompt.length > best[1].length) best = [id, prompt];
    }
    if (best) add(named, j.session_id, { id: best[0], how: "named-after" });
  }

  const belongs = (sid: string) => [...(strong.get(sid) ?? []), ...(forks.get(sid) ?? []), ...(named.get(sid) ?? [])];
  for (let changed = true, rounds = 0; changed && rounds < 8; rounds += 1) {
    changed = false;
    for (const j of joins) {
      if (!j.fork_of) continue;
      for (const parent of belongs(j.fork_of)) {
        if (has(strong, j.session_id, parent.id) || has(forks, j.session_id, parent.id)) continue;
        add(forks, j.session_id, { id: parent.id, how: "fork-of", of: j.fork_of });
        changed = true;
      }
    }
  }

  return joins.map((j) => {
    const links: SessionMissionLink[] = [];
    for (const l of belongs(j.session_id)) if (!links.some((x) => x.id === l.id)) links.push(l);
    return links.length ? { ...j, missions: links } : j;
  });
}

// ---------- reading on this host ----------

export function bindingLinePath(root?: string): string {
  return join(root ?? process.env.MIADI_SESSIONDATA_ROOT ?? DEFAULT_SESSIONDATA_ROOT, BINDING_LINE_RELATIVE_PATH);
}

/**
 * A session's own copy of its binding lines, `<root>/<session_id>/_terminal_binding.jsonl`.
 * The capture writes every line to both files; this one travels with the session folder.
 */
export function sessionBindingLinePath(sessionId: string, root?: string): string | null {
  if (!/^[A-Za-z0-9_.-]+$/.test(sessionId) || sessionId === "." || sessionId === "..") return null;
  return join(root ?? process.env.MIADI_SESSIONDATA_ROOT ?? DEFAULT_SESSIONDATA_ROOT, sessionId, "_terminal_binding.jsonl");
}

/** The binding line's records; empty when the file is absent. */
export function readBindingLines(path: string = bindingLinePath()): BindingLineInput[] {
  return existsSync(path) ? parseBindingLines(readFileSync(path, "utf8")) : [];
}

/** Field 22 of /proc/<pid>/stat, the process start time; null where /proc cannot say. */
function procStartOf(pid: number): string | null {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    // field 2 (comm) may hold spaces and parentheses; the fields after it start at field 3
    return stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19] ?? null;
  } catch {
    return null;
  }
}

/** The registry entry's pid runs, and is the process that wrote the entry. */
export function isRegisteredProcess(pid: unknown, procStart: unknown): boolean {
  if (typeof pid !== "number" || !Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EPERM") return false;
  }
  if (procStart === undefined || procStart === null) return true;
  const actual = procStartOf(pid);
  return actual === null || actual === String(procStart);
}

export type IsRegisteredProcess = (pid: unknown, procStart: unknown) => boolean;

/** The sessions running now under the given registries; an unreadable registry reads as none. */
export function readLiveSessions(
  registries: readonly string[] = [DEFAULT_LIVE_REGISTRY],
  { alive = isRegisteredProcess }: { alive?: IsRegisteredProcess } = {}
): LiveSession[] {
  const out: LiveSession[] = [];
  for (const dir of registries) {
    let names: string[];
    try {
      names = readdirSync(dir).filter((name) => /^\d+\.json$/.test(name));
    } catch {
      continue;
    }
    for (const name of names) {
      let entry: Record<string, unknown>;
      try {
        entry = JSON.parse(readFileSync(join(dir, name), "utf8"));
      } catch {
        continue;
      }
      if (!alive(entry.pid, entry.procStart)) continue;
      const session = liveSessionOf(entry);
      if (session) out.push(session);
    }
  }
  return out;
}

/** A record's `episode`: an object with `dated_path`, a bare number, or a folder name. */
function inventoryEpisodeOf(value: unknown): InventoryEpisode | undefined {
  if (typeof value === "number" && Number.isInteger(value)) return { number: value };
  if (typeof value === "string") return text(value) ? { folder: text(value) } : undefined;
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const r = value as Record<string, unknown>;
  const episode = defined<InventoryEpisode>({
    folder: text(r.dated_path),
    number: typeof r.number === "number" && Number.isInteger(r.number) ? r.number : undefined,
    title: text(r.title)
  });
  return Object.keys(episode).length ? episode : undefined;
}

/**
 * A record's list (`work_completed`, `held_decisions`, `next_steps`) as titles. The keepers
 * wrote entries as strings or as objects with `title`, and who an entry waits on as
 * `decision_needed_from` (a held decision) or `owner` (a next step).
 */
function inventoryItemsOf(value: unknown): InventoryItem[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items: InventoryItem[] = [];
  for (const entry of value) {
    if (typeof entry === "string") {
      if (text(entry)) items.push({ title: text(entry)! });
      continue;
    }
    if (typeof entry !== "object" || entry === null) continue;
    const r = entry as Record<string, unknown>;
    const title = text(r.title) ?? text(r.id);
    if (title) items.push(defined<InventoryItem>({ title, waits_on: text(r.decision_needed_from) ?? text(r.owner) }));
  }
  return items.length ? items : undefined;
}

function linkRefsOf(links: unknown, kind: "evidence" | "trace"): string[] | undefined {
  const entries = (links as Record<string, unknown> | null)?.[kind];
  if (!Array.isArray(entries)) return undefined;
  const refs = entries.flatMap((e) => (typeof (e as { ref?: unknown })?.ref === "string" ? [(e as { ref: string }).ref] : []));
  return refs.length ? refs : undefined;
}

const stringsOf = (value: unknown): string[] | undefined => {
  if (!Array.isArray(value)) return undefined;
  const out = value.flatMap((v) => (text(v) ? [text(v)!] : []));
  return out.length ? out : undefined;
};

function inventoryRelatedOf(value: unknown): InventoryRelated | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const r = value as Record<string, unknown>;
  const related = defined<InventoryRelated>({
    episodes: stringsOf(r.episodes),
    issues: stringsOf(r.issues),
    circles: stringsOf(r.circles),
    ceremonies: stringsOf(r.ceremonies),
    foundations: stringsOf(r.foundations),
    sessions: stringsOf(r.sessions)
  });
  return Object.keys(related).length ? related : undefined;
}

function inventoryMissionsOf(value: unknown): InventoryMission[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: InventoryMission[] = [];
  for (const entry of value) {
    const r = (typeof entry === "object" && entry !== null ? entry : {}) as Record<string, unknown>;
    const id = text(r.id);
    if (id && !out.some((m) => m.id === id)) out.push(defined<InventoryMission>({ id, how: text(r.how), given_at: text(r.given_at), episode: text(r.episode) }));
  }
  return out.length ? out : undefined;
}

function inventoryCapabilitiesOf(value: unknown): InventoryCapability[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: InventoryCapability[] = [];
  for (const entry of value) {
    const r = (typeof entry === "object" && entry !== null ? entry : {}) as Record<string, unknown>;
    const capability = text(r.capability);
    if (capability) out.push(defined<InventoryCapability>({ capability, relation: text(r.relation), version: text(r.version), evidence: stringsOf(r.evidence) }));
  }
  return out.length ? out : undefined;
}

function inventorySnapshotOf(path: string, record: Record<string, unknown>, modified: Date): InventorySnapshot {
  return defined<InventorySnapshot>({
    path,
    status: text(record.status),
    team: text(record.team),
    team_fit: record.team_fit,
    disposition: record.disposition,
    date: text(record.date),
    repo: text(record.repo),
    tmux_session_name: text(record.tmux_session_name),
    evidence: linkRefsOf(record.links, "evidence"),
    trace: linkRefsOf(record.links, "trace"),
    related: inventoryRelatedOf(record.related),
    missions: inventoryMissionsOf(record.missions),
    capabilities: inventoryCapabilitiesOf(record.capabilities),
    mission: text(record.mission),
    episode: inventoryEpisodeOf(record.episode),
    work_completed: inventoryItemsOf(record.work_completed),
    held_decisions: inventoryItemsOf(record.held_decisions),
    next_steps: inventoryItemsOf(record.next_steps),
    modified_at: modified.toISOString()
  });
}

function readInventoryFile(path: string): InventorySnapshot | null {
  try {
    const record = JSON.parse(readFileSync(path, "utf8"));
    if (typeof record !== "object" || record === null || Array.isArray(record)) return null;
    return inventorySnapshotOf(path, record as Record<string, unknown>, statSync(path).mtime);
  } catch {
    return null;
  }
}

/** The inventory record of one session as a snapshot, or null when there is none. */
export function readInventoryRecord(dir: string, sessionId: string): InventorySnapshot | null {
  if (!/^[\w.-]+$/.test(sessionId)) return null;
  return readInventoryFile(join(dir, `${sessionId}.json`));
}

/**
 * Every record in the inventory directory, keyed by the session id its file is named for.
 * A file that is not `<id>.json` or does not parse is skipped. Since 0.6.0.
 */
export function readInventoryRecords(dir: string): Map<string, InventorySnapshot> {
  const out = new Map<string, InventorySnapshot>();
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of names) {
    const match = name.match(/^([\w.-]+)\.json$/);
    if (!match) continue;
    const snapshot = readInventoryFile(join(dir, name));
    if (snapshot) out.set(match[1], snapshot);
  }
  return out;
}

export interface SessionJoinOptions {
  /** sessiondata root holding `data/terminal_bindings.jsonl` */
  root?: string;
  /** live registries to read; default the current user's `~/.claude/sessions` */
  registries?: readonly string[];
  /** the inventory directory; without it no inventory record is read */
  inventoryDir?: string;
  /** only these sessions */
  sessionIds?: readonly string[];
  /**
   * only the sessions bound to this episode folder: by the binding line, or, with
   * `inventoryDir`, by an inventory record that names the folder (since 0.6.0). A record
   * reaches the sessions whose line carries only the `declared` fallback, and sessions
   * the line on this host never saw.
   */
  episode?: string;
  /** only the sessions running now */
  liveOnly?: boolean;
  /** the missions known from their records, to link sessions to them (`linkMissions`). Since 0.8.0. */
  missions?: readonly MissionLinkInput[];
}

/** Read the three sources on this host and join them. */
export function sessionJoins(options: SessionJoinOptions = {}): SessionJoin[] {
  let lines = readBindingLines(bindingLinePath(options.root));
  // A session asked for by id that the root's line does not hold (a folder copied from
  // another host, a root whose data/ was rotated) is read from its own copy. Since 0.5.0.
  if (options.sessionIds) {
    const held = new Set(lines.map((l) => (typeof l.session_id === "string" ? l.session_id : "")));
    for (const id of options.sessionIds) {
      if (held.has(id)) continue;
      const own = sessionBindingLinePath(id, options.root);
      if (own) lines = lines.concat(readBindingLines(own));
    }
  }
  const live = readLiveSessions(options.registries);
  const wanted = options.sessionIds ? new Set(options.sessionIds) : null;
  const keep = (j: SessionJoin) => (!wanted || wanted.has(j.session_id)) && (!options.liveOnly || j.live !== null);
  const linked = (joins: SessionJoin[]) => linkMissions(joins, options.missions);
  if (!options.inventoryDir) {
    return linked(joinSessions({ lines, live })).filter((j) => keep(j) && (!options.episode || j.episodes.includes(options.episode)));
  }
  const dir = options.inventoryDir;
  if (!options.episode) {
    return linked(joinSessions({ lines, live }))
      .filter(keep)
      .map((j) => ({ ...j, inventory: readInventoryRecord(dir, j.session_id) }));
  }
  const episode = options.episode;
  const inventory = readInventoryRecords(dir);
  const named = new Set([...inventory].filter(([, s]) => s.episode?.folder === episode).map(([id]) => id));
  const all = linked(joinSessions({ lines, live, inventory }));
  const joins = all.filter((j) => keep(j) && (j.episodes.includes(episode) || named.has(j.session_id)));
  // A record can name a session no line or registry here knows: it joins with what the record holds.
  const known = new Set(all.map((j) => j.session_id));
  const recordOnly = [...named]
    .filter((id) => !known.has(id))
    .map((id): SessionJoin => ({ session_id: id, episodes: [], ended: false, events: 0, live: null, inventory: inventory.get(id)! }))
    .filter(keep);
  return [...joins, ...recordOnly].sort(byFirstSeen);
}
