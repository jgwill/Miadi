/**
 * Miadi Platform Surfaces
 *
 * The single place miadi-code knows what the surrounding platform is made of.
 *
 * Before this module each consumer read its own env var for the same service —
 * `config.ts` read `MIADI_BACKEND_URL` while `stc/workspace-client.ts` read
 * `MIADI_API_URL`, both describing port 3335. Setting one silently left the
 * other on its default. Every surface now resolves through one resolver with an
 * explicit precedence chain, so a single env var moves every consumer.
 *
 * Adding a platform service means adding one entry to `describeSurfaces()`.
 */

import { existsSync } from 'fs';
import { resolveBinaryPath } from './engines/binary-resolver.js';
import { ENGINES } from './engines/features.js';
import type { Engine } from './types.js';

/** Kind of surface, which decides how `probeSurface` verifies it. */
export type SurfaceKind = 'http' | 'path' | 'value';

export interface PlatformSurface {
  /** Stable identifier, e.g. `miadi-backend`. */
  id: string;
  /** Human-readable name for the doctor report. */
  label: string;
  kind: SurfaceKind;
  /** Resolved location: a URL, a filesystem path, or an opaque value. */
  value?: string;
  /** Env vars consulted, in precedence order. */
  envKeys: string[];
  /** Which env var actually supplied the value (undefined = built-in default). */
  source?: string;
  /** A surface the agent can work without — reported but never fatal. */
  optional: boolean;
  /** Path appended to `value` when probing an http surface. */
  healthPath?: string;
}

/**
 * Read the first env var that carries a non-empty value.
 * Returns the key as well so the report can name where a value came from.
 */
function fromEnv(keys: string[]): { value?: string; source?: string } {
  for (const key of keys) {
    const raw = process.env[key];
    if (raw && raw.trim()) return { value: raw.trim(), source: key };
  }
  return {};
}

/**
 * Resolve one env-backed setting with a built-in fallback.
 * Exported because consumers (config, workspace-client) must agree on the
 * precedence rather than each re-implementing it.
 */
export function resolveSetting(keys: string[], fallback: string): string {
  return fromEnv(keys).value ?? fallback;
}

/** The Miadi backend / STC workspace API. Port 3335 is the single public surface. */
export const MIADI_BACKEND_ENV = ['MIADI_API_URL', 'MIADI_BACKEND_URL'];
export const MIADI_BACKEND_DEFAULT = 'http://localhost:3335';

/**
 * The chronicle medicine wheel. Reached over the gmtermux ssh tunnel on ilex;
 * `127.0.0.1` rather than `localhost` because the tunnel binds IPv4 loopback only.
 */
export const MIADI_MW_ENV = ['MIADI_CHRONICLE_MW_URL', 'MW_API_URL'];
export const MIADI_MW_DEFAULT = 'http://127.0.0.1:8040';

export function getMiadiBackendUrl(): string {
  return resolveSetting(MIADI_BACKEND_ENV, MIADI_BACKEND_DEFAULT);
}

export function getMedicineWheelUrl(): string {
  return resolveSetting(MIADI_MW_ENV, MIADI_MW_DEFAULT);
}

/**
 * Redis, as the Miadi platform actually reaches it: Upstash's REST protocol.
 * `app/api/**` reads `KV_REST_API_URL` first, so this list follows that order.
 * There is no default — an unset Redis is unset, not localhost, and pretending
 * otherwise is how miadi-code came to advertise a `redis://localhost:6379` it
 * had never once connected to.
 */
export const REDIS_REST_URL_ENV = ['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL'];
export const REDIS_REST_TOKEN_ENV = ['KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN'];

function surface(
  id: string,
  label: string,
  kind: SurfaceKind,
  envKeys: string[],
  fallback: string | undefined,
  optional: boolean,
  healthPath?: string,
): PlatformSurface {
  const { value, source } = fromEnv(envKeys);
  return { id, label, kind, envKeys, source, optional, healthPath, value: value ?? fallback };
}

/**
 * Every platform surface miadi-code can reach, resolved but not yet probed.
 * Pure — safe to call in tests without touching the network or the filesystem.
 */
export function describeSurfaces(): PlatformSurface[] {
  return [
    surface('miadi-backend', 'Miadi backend / STC workspace API', 'http',
      MIADI_BACKEND_ENV, MIADI_BACKEND_DEFAULT, false, '/api/health'),
    surface('medicine-wheel', 'Chronicle medicine wheel', 'http',
      MIADI_MW_ENV, MIADI_MW_DEFAULT, true, '/api/nodes'),
    surface('chronicle-root', 'Chronicle episode ledger', 'path',
      ['MIADI_CHRONICLE_ROOT'], '/srv/miadi/episodes/miadi-chronicle', true),
    surface('session-root', 'Session / conductor receipts', 'path',
      ['MIADI_SESSION_DIR', 'CONDUCTOR_SESSION_ROOT'], '/src/_sessiondata', true),
    // Derived from the backend rather than left blank: the receiver has been
    // live with no producer because one loose env var was never set.
    surface('pde-webhook', 'PDE decomposition webhook', 'http',
      ['MIADI_PDE_WEBHOOK', 'PDE_MIADI_WEBHOOK'],
      `${getMiadiBackendUrl().replace(/\/$/, '')}/api/pde/webhook`, true),
    surface('ollama', 'Ollama local models', 'http',
      ['OLLAMA_HOST'], 'http://localhost:11434', true, '/api/tags'),
    // Probed as HTTP because the platform's Redis IS an HTTP service. Its
    // reachability is now a fact the report can state rather than assume.
    surface('redis', 'Redis session store (platform)', 'http',
      REDIS_REST_URL_ENV, undefined, true),
    surface('langfuse', 'Langfuse tracing', 'value',
      ['LANGFUSE_HOST'], 'https://cloud.langfuse.com', true),
  ];
}

export type SurfaceStatus = 'ok' | 'unreachable' | 'missing' | 'unset' | 'declared';

export interface SurfaceReport extends PlatformSurface {
  status: SurfaceStatus;
  /** Short reason when the status is not `ok`. */
  detail?: string;
}

/**
 * Probe a single surface. Never throws and never hangs: an unreachable host
 * must degrade to a status line, not take the whole report down with it.
 */
export async function probeSurface(s: PlatformSurface, timeoutMs = 2000): Promise<SurfaceReport> {
  if (!s.value) {
    return { ...s, status: 'unset', detail: `set ${s.envKeys[0]}` };
  }

  if (s.kind === 'path') {
    return existsSync(s.value)
      ? { ...s, status: 'ok' }
      : { ...s, status: 'missing', detail: 'path does not exist' };
  }

  if (s.kind === 'value') {
    return { ...s, status: 'declared' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${s.value.replace(/\/$/, '')}${s.healthPath ?? ''}`, {
      signal: controller.signal,
    });
    // Any HTTP answer proves the listener is alive; 404 on a guessed health
    // path still means the service is up, which is what we are asking.
    return res.status >= 500
      ? { ...s, status: 'unreachable', detail: `HTTP ${res.status}` }
      : { ...s, status: 'ok', detail: `HTTP ${res.status}` };
  } catch (err) {
    const msg = err instanceof Error && err.name === 'AbortError'
      ? `no answer in ${timeoutMs}ms`
      : err instanceof Error ? err.message : String(err);
    return { ...s, status: 'unreachable', detail: msg };
  } finally {
    clearTimeout(timer);
  }
}

export interface EngineReport {
  engine: Engine;
  path: string;
  /** False when the resolver fell through to the bare name — spawning may ENOENT. */
  resolved: boolean;
}

/** Resolve every known engine binary and report which ones are actually present. */
export function describeEngines(): EngineReport[] {
  return ENGINES.map(engine => {
    // Ollama is an HTTP service, not a binary on PATH.
    if (engine === 'ollama') {
      return { engine, path: getMiadiOllamaHost(), resolved: true };
    }
    const path = resolveBinaryPath(engine);
    return { engine, path, resolved: path.startsWith('/') && existsSync(path) };
  });
}

function getMiadiOllamaHost(): string {
  return resolveSetting(['OLLAMA_HOST'], 'http://localhost:11434');
}

export interface CompanionReport {
  id: string;
  label: string;
  path: string;
  resolved: boolean;
  /** Env var the rest of the platform uses to point at this binary. */
  envKey: string;
  note: string;
}

/**
 * Companion CLIs miadi-code composes with rather than reimplements.
 *
 * `miaco` (published as mia-co) owns prompt decomposition for the whole stack:
 * app/api/pde/milestone-chain/route.ts shells out to it, and this package's own
 * binary-resolver already exports MIA_CODE_*_BIN specifically so miaco inherits
 * resolved engine paths. The relationship was always host-and-tool; the report
 * should say so out loud.
 *
 * MIADI_MIACO_BIN comes first because that is the variable the platform reads.
 */
export function describeCompanions(): CompanionReport[] {
  const companion = (
    id: string, label: string, envKey: string, binary: string, note: string,
  ): CompanionReport => {
    const path = resolveSetting([envKey], '') || resolveBinaryPath(binary);
    return { id, label, envKey, note, path, resolved: path.startsWith('/') && existsSync(path) };
  };

  return [
    companion('miaco', 'miaco (mia-co) — PDE decomposition', 'MIADI_MIACO_BIN', 'miaco',
      'owns milestone/issue PDE trees (.pde/<ts>--<uuid>/meta.json)'),
    companion('inquiry-weave', 'inquiry-weave — artefact/episode relations', 'MIADI_INQUIRY_WEAVE_BIN', 'inquiry-weave',
      'relate/register/lineage; never hand-edit the yaml'),
    companion('miadi-foundations', 'miadi-foundations — foundation packets', 'MIADI_FOUNDATIONS_BIN', 'miadi-foundations',
      'academic grounding packets, read via the CLI'),
  ];
}

export interface PlatformReport {
  surfaces: SurfaceReport[];
  engines: EngineReport[];
  companions: CompanionReport[];
}

/**
 * Credentials the report cannot read from env alone — they may live in the
 * config file, which `platform.ts` must not import (config imports this module).
 */
export interface PlatformCredentials {
  langfusePublicKey?: string;
  langfuseSecretKey?: string;
}

/**
 * Resolve the Langfuse line. A host URL alone proves nothing: the tracer stays
 * silent unless BOTH keys are present, so reporting the default host as
 * "configured" told the reader tracing was on when it was not.
 */
export function langfuseStatus(
  creds: PlatformCredentials,
): { status: SurfaceStatus; detail: string } {
  const hasPublic = Boolean(creds.langfusePublicKey?.trim());
  const hasSecret = Boolean(creds.langfuseSecretKey?.trim());
  if (hasPublic && hasSecret) return { status: 'declared', detail: 'public + secret key set' };
  if (hasPublic) return { status: 'unset', detail: 'secret key missing — tracing stays off' };
  if (hasSecret) return { status: 'unset', detail: 'public key missing — tracing stays off' };
  return { status: 'unset', detail: 'no keys — set langfusePublicKey + langfuseSecretKey' };
}

/** Probe every surface concurrently — one slow host must not serialize the rest. */
export async function probePlatform(
  timeoutMs = 2000,
  creds: PlatformCredentials = {},
): Promise<PlatformReport> {
  const probed = await Promise.all(
    describeSurfaces().map(s => probeSurface(s, timeoutMs)),
  );

  const langfuse = langfuseStatus({
    langfusePublicKey: creds.langfusePublicKey ?? process.env.LANGFUSE_PUBLIC_KEY,
    langfuseSecretKey: creds.langfuseSecretKey ?? process.env.LANGFUSE_SECRET_KEY,
  });
  const surfaces = probed.map(s =>
    s.id === 'langfuse' ? { ...s, status: langfuse.status, detail: langfuse.detail } : s,
  );

  // Ollama is the one engine whose availability is a network fact, not a file
  // on disk. `describeEngines` cannot know that, so reconcile it here rather
  // than reporting a dead daemon as a usable engine.
  const ollamaSurface = surfaces.find(s => s.id === 'ollama');
  const engines = describeEngines().map(e =>
    e.engine === 'ollama' && ollamaSurface
      ? { ...e, resolved: ollamaSurface.status === 'ok' }
      : e,
  );

  return { surfaces, engines, companions: describeCompanions() };
}
