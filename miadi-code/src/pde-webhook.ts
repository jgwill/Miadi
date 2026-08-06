/**
 * PDE Webhook — sender for the Miadi PDE receiver.
 *
 * Lives outside src/mcp-pde/ deliberately. The forked decomposition engine is
 * being retired in favour of `miaco`; this sender is the one original piece
 * worth keeping, so it must not go down with the tree it grew in.
 *
 * The receiver is `app/api/pde/webhook/route.ts` — POST, Bearer auth, storing
 * under `PDE_ROOT_KEY/{id}` in the platform Redis.
 *
 * The variable is `MIADI_PDE_WEBHOOK`. It was `PDE_MIADI_WEBHOOK`, which put
 * the product name second and matched nothing else in the platform's env; that
 * spelling is still read so existing shells keep working.
 */

import { resolveSetting, getMiadiBackendUrl } from './platform.js';

/** New name first; the old spelling is accepted and reported as deprecated. */
export const PDE_WEBHOOK_ENV = ['MIADI_PDE_WEBHOOK', 'PDE_MIADI_WEBHOOK'];

/** Path of the receiver on the Miadi backend. */
export const PDE_WEBHOOK_PATH = '/api/pde/webhook';

/**
 * Token names in the order the receiver accepts them. The route documents
 * `MIADI_API_TOKEN_READER` with "writer also accepted", so a process holding a
 * writer token never has to think about tiers.
 */
export const PDE_WEBHOOK_TOKEN_ENV = [
  'PDE_WEBHOOK_TOKEN',
  'MIADI_API_TOKEN_WRITER',
  'MIADI_API_TOKEN_READER',
];

/**
 * Where decompositions are posted.
 *
 * Derived from the backend URL when unset, rather than left blank. The old
 * code read one loose env var and silently did nothing when it was absent —
 * which is how the receiver ended up live with no producer for months.
 */
export function getPdeWebhookUrl(): string {
  return resolveSetting(PDE_WEBHOOK_ENV, `${getMiadiBackendUrl().replace(/\/$/, '')}${PDE_WEBHOOK_PATH}`);
}

/** True when a shell still uses the old spelling, so the doctor can say so. */
export function usesDeprecatedWebhookEnv(): boolean {
  return !process.env.MIADI_PDE_WEBHOOK?.trim() && Boolean(process.env.PDE_MIADI_WEBHOOK?.trim());
}

export function getPdeWebhookToken(): string | undefined {
  return resolveSetting(PDE_WEBHOOK_TOKEN_ENV, '') || undefined;
}

export interface PdeWebhookPayload {
  /** The decomposition record, in whatever shape its producer writes. */
  decomposition: unknown;
  /** Redis key prefix — the receiver appends /{id}. */
  rootKey: string;
  /** Directory whose .pde/ holds the record. */
  workdir: string;
  sentAt: string;
}

export interface SendResult {
  ok: boolean;
  url: string;
  status?: number;
  error?: string;
}

/**
 * Post one decomposition to the receiver.
 *
 * Resolves with a result rather than throwing: a decomposition that reached
 * disk is not lost because the platform was down, and the caller decides
 * whether an unreachable receiver is worth interrupting the human over.
 */
export async function sendToMiadi(
  decomposition: unknown,
  workdir: string,
  options: { url?: string; token?: string; timeoutMs?: number } = {},
): Promise<SendResult> {
  const url = options.url ?? getPdeWebhookUrl();
  const token = options.token ?? getPdeWebhookToken();
  const rootKey = process.env.PDE_ROOT_KEY || 'pde:decompositions';

  const payload: PdeWebhookPayload = {
    decomposition,
    rootKey,
    workdir,
    sentAt: new Date().toISOString(),
  };

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 10_000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      const body = await res.text().catch(() => 'no body');
      return { ok: false, url, status: res.status, error: `HTTP ${res.status}: ${body}` };
    }
    return { ok: true, url, status: res.status };
  } catch (err) {
    const msg = err instanceof Error && err.name === 'AbortError'
      ? `no answer in ${options.timeoutMs ?? 10_000}ms`
      : err instanceof Error ? err.message : String(err);
    return { ok: false, url, error: msg };
  } finally {
    clearTimeout(timer);
  }
}
