/**
 * PDE Webhook — Async fire-and-forget sender to Miadi webhook API
 * 
 * Sends StoredDecomposition payloads to the Miadi-18 PDE webhook endpoint.
 * Never blocks the calling client — errors are logged to stderr.
 * 
 * Environment variables:
 *   PDE_MIADI_WEBHOOK  — URL of the Miadi PDE webhook endpoint
 *   PDE_ROOT_KEY       — Redis key prefix for PDE storage (default: "pde:decompositions")
 *   PDE_WEBHOOK_TOKEN  — Optional Bearer token for authentication
 */

import type { StoredDecomposition } from './types.js';

export interface PdeWebhookPayload {
  /** The stored decomposition */
  decomposition: StoredDecomposition;
  /** Redis key prefix — server appends /{id} */
  rootKey: string;
  /** Working directory where .pde/ was created */
  workdir: string;
  /** Timestamp of the webhook send */
  sentAt: string;
}

/**
 * Send a stored decomposition to the Miadi webhook endpoint.
 * Fire-and-forget: resolves on success, rejects on failure.
 * The caller should .catch() to log but never await/block.
 */
export async function sendToMiadi(
  webhookUrl: string,
  stored: StoredDecomposition,
  workdir: string
): Promise<void> {
  const rootKey = process.env.PDE_ROOT_KEY || 'pde:decompositions';
  const token = process.env.PDE_WEBHOOK_TOKEN;

  const payload: PdeWebhookPayload = {
    decomposition: stored,
    rootKey,
    workdir,
    sentAt: new Date().toISOString(),
  };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${await res.text().catch(() => 'no body')}`);
    }

    console.error(`[pde-webhook] Sent decomposition ${stored.id} to ${webhookUrl}`);
  } finally {
    clearTimeout(timeout);
  }
}
