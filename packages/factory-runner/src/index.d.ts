export * from "./brief.js";
import type { BriefBlock } from "./brief.js";

export interface Launcher {
  command: string;
  agent: "claude" | "other";
  steps: string[];
  settleSec?: number;
}
export interface RunnerConfig {
  file: string;
  factoryDir: string;
  queueDir: string;
  ledger: string;
  briefsDir: string;
  defaultCwd: string;
  defaultProvider: string;
  launchers: Record<string, Launcher>;
  remoteControl: boolean;
  paneGuard: string | null;
  claudeDir: string;
  staleAfterHours: number;
  readyTimeoutSec: number;
  sources: Record<string, string>;
}
export declare const REMOTE_CONTROL_ENV: "MIADI_CONNECTOR_CLAUDE_REMOTE_CONTROL";
export declare const DEFAULT_FACTORY_DIR: "/srv/miadi/factory";
export declare function factoryDir(env?: NodeJS.ProcessEnv): string;
export declare function configPath(env?: NodeJS.ProcessEnv): string;
export declare function expandHome(path: string, env?: NodeJS.ProcessEnv): string;
export declare function loadConfig(opts?: { env?: NodeJS.ProcessEnv; file?: string }): RunnerConfig;

export declare const DEFAULT_LAUNCHERS: Readonly<Record<string, Launcher>>;
export declare const KNOWN_STEPS: readonly string[];
export declare function mergeLaunchers(defaults: Record<string, Launcher>, overrides?: Record<string, Partial<Launcher>>): Record<string, Launcher>;
export declare function isClaudeCommand(command: string): boolean;
export interface ResolvedLauncher extends Launcher {
  provider: string;
  settleSec: number;
  from: string;
}
export declare function resolveLauncher(attrs: Record<string, string>, cfg: RunnerConfig): ResolvedLauncher | { error: string };
/** Providers a connector brief launches only with its requester's own authorization (jgwill/Miadi#926). */
export declare const CHOICE_PROVIDERS: readonly string[];
/** Null when the brief may start this launcher, else why not (jgwill/Miadi#926). */
export declare function providerGuard(attrs: Record<string, string>, launcher: ResolvedLauncher | { error: string }): string | null;
/** Why a brief may not name its model on this launcher, or null: a model is a Claude Code model. */
export declare function modelGuard(attrs: Record<string, string>, launcher: ResolvedLauncher | { error: string }): string | null;
/** `--model <name>` for the launch line, or null. */
export declare function modelFlag(launcher: ResolvedLauncher, attrs?: Record<string, string>): string | null;
export declare function remoteControlLine(name: string, launcher: ResolvedLauncher, cfg: RunnerConfig, attrs?: Record<string, string>): string | null;
/** `--remote-control <name>` for the launch line, or null under the same rules as remoteControlLine. */
export declare function remoteControlFlag(name: string, launcher: ResolvedLauncher, cfg: RunnerConfig, attrs?: Record<string, string>): string | null;

export interface GateResult {
  send: boolean;
  why: string;
  [extra: string]: unknown;
}
export type Gate = (block: BriefBlock) => GateResult | Promise<GateResult>;
export interface DeliveryResult {
  line?: number;
  file?: string;
  to?: string;
  sent: boolean;
  why?: string;
  pane?: string;
  session_id?: string;
  [extra: string]: unknown;
}
export interface TmuxAdapter {
  exists(name: string): boolean;
  newSession(name: string, cwd: string): void;
  firstPane(name: string): string;
  capture(pane: string): string;
  type(pane: string, text: string): void;
  enter(pane: string): void;
}
export declare const tmux: TmuxAdapter;
export declare const SHELL_PROMPT: RegExp;
export declare function waitShellPrompt(pane: string, opts?: { t?: TmuxAdapter; timeoutMs?: number; stepMs?: number }): Promise<boolean>;
export declare function agentRecord(name: string, claudeDir: string): Record<string, unknown> | null;
export declare function waitIdle(name: string, claudeDir: string, timeoutMs?: number, stepMs?: number): Promise<Record<string, unknown> | null>;
export declare function transcriptExists(sessionId: string | undefined, claudeDir: string): boolean;
/** The session's record once it is idle with a bridgeSessionId (Remote Control connected), or null at the timeout. */
export declare function waitRemoteControl(name: string, claudeDir: string, timeoutMs?: number, stepMs?: number, sinceMs?: number): Promise<Record<string, unknown> | null>;
/** Where a typed line landed since sinceMs: as the person's prompt, as a slash command's arguments, or not yet. */
export declare function lineInTranscript(sessionId: string | undefined, claudeDir: string, text: string, sinceMs?: number): "prompt" | "command" | null;

export declare function blockKey(file: string, block: BriefBlock): string;
export declare function readLedger(path: string): Map<string, Record<string, unknown>>;
export declare function appendLedger(entry: Record<string, unknown>, path: string): void;
export declare function writeBrief(cfg: RunnerConfig, key: string, block: BriefBlock, file: string): string;
export declare function handoffLine(briefPath: string): string;
export declare const sendGate: Gate;
export declare function submitLine(name: string, pane: string, text: string, opts: { cfg: RunnerConfig; t?: TmuxAdapter; tries?: number; waitMs?: number }): Promise<{ submitted: boolean; swallowed?: boolean; enters: number; session_id?: string }>;
export declare function deliverToExisting(opts: { name: string; briefPath: string; line: (briefPath: string) => string; cfg: RunnerConfig; t?: TmuxAdapter; readyTimeoutMs?: number }): Promise<DeliveryResult>;
export declare function openNew(opts: { name: string; cwd: string; launcher: ResolvedLauncher; attrs?: Record<string, string>; briefPath: string; line: (briefPath: string) => string; cfg: RunnerConfig; t?: TmuxAdapter; remoteControlTimeoutMs?: number }): Promise<DeliveryResult>;
export declare function deliverFile(opts: { file: string; cfg: RunnerConfig; gate?: Gate; line?: (briefPath: string) => string; dry?: boolean; t?: TmuxAdapter; doorFor?: (account: string) => AccountDoor; briefFor?: (account: string, path: string) => string }): Promise<DeliveryResult[]>;

/** Another local account's tmux server, through the host's door (jgwill/Miadi#1282, #1301). */
export interface AccountDoor {
  account: string;
  panes(name: string): string[];
  pane(id: string): { command?: string; cwd?: string } | null;
  newSession(name: string): void;
  screen(pane: string, lines?: number): string;
  transcript(pane: string, limit?: number): { agent: { status?: string; session_id?: string } | null; entries: Array<Record<string, unknown>> };
  type(pane: string, text: string): void;
  enter(pane: string): void;
}
/** A session name the door opens in another account: no dot, and it starts with a letter or a digit. */
export declare const ACCOUNT_SESSION_NAME: RegExp;
export declare function accountDoor(user: string): AccountDoor;
export declare function openInAccount(opts: { name: string; cwd: string; launcher: ResolvedLauncher; attrs?: Record<string, string>; briefPath: string; line: (briefPath: string) => string; cfg: RunnerConfig; door: AccountDoor; stepMs?: number; tries?: number; waitMs?: number; remoteControlTimeoutMs?: number }): Promise<DeliveryResult>;
export declare function deliverQueue(opts: { cfg: RunnerConfig; dir?: string; gate?: Gate; line?: (briefPath: string) => string; dry?: boolean; now?: number; log?: (line: string) => void; t?: TmuxAdapter }): Promise<DeliveryResult[]>;

export declare const WAKE_LINE: string;
/** Give an idle seat with a steering correction waiting one prompt; its own hook presents the words (jgwill/Miadi#930). */
export declare function wakeIdleSteers(args: { cfg: RunnerConfig; root?: string; dry?: boolean; log?: (line: string) => void; [key: string]: unknown }): Promise<Array<{ session_id: string; pane?: string; sent: boolean; waiting?: number; why?: string }>>;
