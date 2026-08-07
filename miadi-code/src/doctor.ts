/**
 * Platform Doctor
 *
 * Answers "what can this agent actually reach right now?" — the question that
 * previously required reading four source files and guessing which env var won.
 */

import chalk from 'chalk';
import { probePlatform, type SurfaceStatus, type SurfaceReport, type EngineReport } from './platform.js';
import { loadConfig, getConfigPath } from './config.js';
import { getEngineCapabilities } from './engines/features.js';
import { MiadiRedis, resolveRedisRest, type RedisRestConfig } from './redis.js';
import { resolveWebhookToken, PDE_WEBHOOK_TOKEN_ENV } from './pde-webhook.js';

/**
 * Ask Redis itself, not just its host. Exported for testing because the three
 * outcomes — unconfigured, configured-but-dead, alive — are what the reader
 * acts on and each used to render identically.
 */
export async function redisStatus(
  overrides: RedisRestConfig = {},
): Promise<{ status: SurfaceStatus; detail: string; value?: string }> {
  const cfg = resolveRedisRest(overrides);
  if (!cfg.url) {
    return { status: 'unset', detail: 'set KV_REST_API_URL + KV_REST_API_TOKEN' };
  }
  if (!cfg.token) {
    return { status: 'unset', value: cfg.url, detail: 'URL set but token missing' };
  }
  const alive = await new MiadiRedis(cfg, 3000).ping();
  return alive
    ? { status: 'ok', value: cfg.url, detail: 'PING ok — shared with the Miadi platform' }
    : { status: 'unreachable', value: cfg.url, detail: 'PING failed' };
}

const STATUS_MARK: Record<SurfaceReport['status'], string> = {
  ok: chalk.green('●'),
  unreachable: chalk.red('○'),
  missing: chalk.red('○'),
  unset: chalk.dim('·'),
  declared: chalk.yellow('◐'),
};

function surfaceLine(s: SurfaceReport): string {
  const origin = s.source ? chalk.dim(` [${s.source}]`) : '';
  const detail = s.detail ? chalk.dim(` — ${s.detail}`) : '';
  const value = s.value ? chalk.cyan(s.value) : chalk.dim('(unset)');
  return `  ${STATUS_MARK[s.status]} ${s.label.padEnd(36)} ${value}${origin}${detail}`;
}

function engineLine(e: EngineReport): string {
  const mark = e.resolved ? chalk.green('●') : chalk.red('○');
  const caps = getEngineCapabilities(e.engine);
  const flags = [
    caps.charts ? 'charts' : null,
    caps.mcp ? 'mcp' : null,
    caps.webUI ? 'webUI' : null,
    caps.multiChart ? 'multiChart' : null,
    caps.sessionPersistence ? 'sessions' : null,
  ].filter(Boolean).join(' ');
  const path = e.resolved ? chalk.cyan(e.path) : chalk.dim(`${e.path} (not found)`);
  return `  ${mark} ${e.engine.padEnd(10)} ${path}\n      ${chalk.dim(flags || 'no features')}`;
}

export interface DoctorOptions {
  json?: boolean;
  timeout?: number;
}

/**
 * Run the report. Resolves to the process exit code: non-zero only when a
 * surface marked non-optional is down, so it is usable as a health gate.
 */
export async function runDoctor(opts: DoctorOptions = {}): Promise<number> {
  const config = loadConfig();
  const probed = await probePlatform(opts.timeout ?? 2000, {
    langfusePublicKey: config.langfusePublicKey,
    langfuseSecretKey: config.langfuseSecretKey,
  });

  // An unauthenticated probe of the Upstash endpoint only proves a listener is
  // there. With a token we can ask the real question — does a PING come back —
  // which is the difference between "the host answers" and "we have Redis".
  const redis = await redisStatus({ url: config.redisRestUrl, token: config.redisRestToken });

  // Name the credential the webhook would actually present. A 401 used to say
  // only "unauthorized", leaving an operator to diff env vars by length to
  // discover a bespoke name had won over the tiered ones.
  const token = resolveWebhookToken();
  const tokenNote = token.source
    ? `auth: ${token.source} (tier ${token.tier})${token.deprecated ? ' — DEPRECATED name' : ''}`
    : `auth: no token — set ${PDE_WEBHOOK_TOKEN_ENV[0]}`;

  const report = {
    ...probed,
    surfaces: probed.surfaces.map(s => {
      if (s.id === 'redis') return { ...s, ...redis };
      if (s.id === 'pde-webhook') {
        return { ...s, detail: s.detail ? `${s.detail} · ${tokenNote}` : tokenNote };
      }
      return s;
    }),
  };
  const broken = report.surfaces.filter(s => !s.optional && s.status !== 'ok' && s.status !== 'declared');

  if (opts.json) {
    console.log(JSON.stringify({
      configPath: getConfigPath(),
      engine: config.engine,
      model: config.model,
      surfaces: report.surfaces,
      engines: report.engines,
      healthy: broken.length === 0,
    }, null, 2));
    return broken.length === 0 ? 0 : 1;
  }

  console.log(chalk.bold('\n🌌 miadi-code platform doctor\n'));
  console.log(chalk.dim(`  config   ${getConfigPath()}`));
  console.log(chalk.dim(`  active   ${config.engine} / ${config.model}`));

  console.log(chalk.bold('\n  Surfaces'));
  for (const s of report.surfaces) console.log(surfaceLine(s));

  console.log(chalk.bold('\n  Engines'));
  for (const e of report.engines) console.log(engineLine(e));

  console.log(chalk.bold('\n  Companions'));
  for (const c of report.companions) {
    const mark = c.resolved ? chalk.green('●') : chalk.red('○');
    const path = c.resolved ? chalk.cyan(c.path) : chalk.dim(`${c.path} (not found)`);
    console.log(`  ${mark} ${c.label.padEnd(36)} ${path}`);
    console.log(`      ${chalk.dim(c.note)}`);
  }

  if (broken.length > 0) {
    console.log(chalk.red(`\n  ✗ ${broken.length} required surface(s) unreachable: ${broken.map(s => s.id).join(', ')}`));
  } else {
    console.log(chalk.green('\n  ✓ all required surfaces reachable'));
  }
  console.log(chalk.dim('\n  ● reachable  ◐ configured, not probed  ○ down  · unset\n'));

  return broken.length === 0 ? 0 : 1;
}
