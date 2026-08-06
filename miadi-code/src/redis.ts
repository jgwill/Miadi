/**
 * Miadi Platform Redis
 *
 * The Miadi platform (app/api/**, packages/voice) reaches Redis through
 * Upstash's REST protocol, reading `KV_REST_API_URL` / `KV_REST_API_TOKEN`.
 * miadi-code declared `redisUrl: redis://localhost:6379` and an `ioredis`
 * dependency it never imported — a different protocol pointed at a different
 * instance, so "the Redis session store" shared nothing with the platform.
 *
 * This speaks the same REST wire protocol against the same instance. It is
 * deliberately dependency-free: the protocol is a POSTed JSON command array,
 * and adding a client library would buy nothing but a version to keep in step.
 */

import { resolveSetting, REDIS_REST_URL_ENV, REDIS_REST_TOKEN_ENV } from './platform.js';

export { REDIS_REST_URL_ENV, REDIS_REST_TOKEN_ENV };

export interface RedisRestConfig {
  url?: string;
  token?: string;
}

/**
 * Resolve REST credentials. Explicit config wins over env so a saved
 * miadi-code config can point at a different instance than the shell.
 */
export function resolveRedisRest(overrides: RedisRestConfig = {}): RedisRestConfig {
  const url = overrides.url?.trim() || resolveSetting(REDIS_REST_URL_ENV, '');
  const token = overrides.token?.trim() || resolveSetting(REDIS_REST_TOKEN_ENV, '');
  return { url: url || undefined, token: token || undefined };
}

/** True only when both halves are present — a URL without a token cannot connect. */
export function isRedisConfigured(cfg: RedisRestConfig = resolveRedisRest()): boolean {
  return Boolean(cfg.url && cfg.token);
}

export class RedisUnavailableError extends Error {}

/**
 * Minimal Upstash REST client.
 *
 * Every method resolves rather than throws on a transport failure, because
 * every caller here treats Redis as a mirror of durable local state: losing
 * the network must not lose the session.
 */
export class MiadiRedis {
  private readonly url?: string;
  private readonly token?: string;
  private readonly timeout: number;

  constructor(cfg: RedisRestConfig = resolveRedisRest(), timeoutMs = 5000) {
    this.url = cfg.url?.replace(/\/$/, '');
    this.token = cfg.token;
    this.timeout = timeoutMs;
  }

  get configured(): boolean {
    return Boolean(this.url && this.token);
  }

  /**
   * Send one Redis command. Returns the `result` field, or throws
   * RedisUnavailableError — callers decide whether that is fatal.
   */
  async command<T = unknown>(args: (string | number)[]): Promise<T> {
    if (!this.configured) {
      throw new RedisUnavailableError('Redis REST credentials not configured');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);
    try {
      const res = await fetch(this.url!, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(args.map(String)),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new RedisUnavailableError(`Redis REST returned HTTP ${res.status}`);
      }
      const body = await res.json() as { result?: T; error?: string };
      if (body.error) throw new RedisUnavailableError(body.error);
      return body.result as T;
    } catch (err) {
      if (err instanceof RedisUnavailableError) throw err;
      const msg = err instanceof Error && err.name === 'AbortError'
        ? `no answer in ${this.timeout}ms`
        : err instanceof Error ? err.message : String(err);
      throw new RedisUnavailableError(msg);
    } finally {
      clearTimeout(timer);
    }
  }

  async ping(): Promise<boolean> {
    try {
      await this.command(['PING']);
      return true;
    } catch {
      return false;
    }
  }

  async get(key: string): Promise<string | null> {
    return await this.command<string | null>(['GET', key]);
  }

  /** SET with an optional TTL in seconds. */
  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    const args: (string | number)[] = ['SET', key, value];
    if (ttlSeconds && ttlSeconds > 0) args.push('EX', ttlSeconds);
    await this.command(args);
  }

  async del(key: string): Promise<void> {
    await this.command(['DEL', key]);
  }
}

/**
 * Key namespace for miadi-code state inside the shared platform instance.
 * Prefixed so terminal-agent state is legible next to the platform's own
 * `pde:*` and `session:*` keys without colliding with them.
 */
export const SESSION_KEY_PREFIX = 'miadi-code:session';
export const SESSION_INDEX_KEY = 'miadi-code:sessions';

export function sessionKey(id: string): string {
  return `${SESSION_KEY_PREFIX}:${id}`;
}
