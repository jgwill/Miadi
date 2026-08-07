/**
 * Portal error normalization.
 *
 * WHY THIS EXISTS. A missing Redis key used to reach the agent as a thrown
 * stack trace ("Error: Failed to retrieve memory: API Error (404): No value
 * found for key: …"), which reads like the server fell over when in fact it
 * answered correctly: the key is not there. Worse, the portal's own 404 bodies
 * carry the answer the agent needs — `availablePersonas`, `availableTopics`,
 * `validActions` — and the old string-only error dropped every one of them.
 *
 * Everything here keeps that payload attached and hands the tool layer enough
 * structure to decide between "this is a normal empty answer" and "this failed".
 */

export class MiadiApiError extends Error {
  /** Duck-typing marker — see isMiadiApiError below for why identity is not enough. */
  readonly isMiadiApiError = true;
  readonly status?: number;
  readonly data?: any;
  readonly endpoint?: string;
  readonly method?: string;

  constructor(message: string, init: { status?: number; data?: any; endpoint?: string; method?: string } = {}) {
    super(message);
    this.name = 'MiadiApiError';
    this.status = init.status;
    this.data = init.data;
    this.endpoint = init.endpoint;
    this.method = init.method;
  }
}

/**
 * Recognize a portal error WITHOUT `instanceof`.
 *
 * This repository is reachable through two real paths (a symlinked checkout),
 * and the bundler resolved some imports through one and some through the other
 * — so the bundle carried two copies of this class and `instanceof` was false
 * for errors that crossed between them. Every 404 arrived looking like an
 * unexpected failure. A marker property survives that; class identity does not.
 */
export function isMiadiApiError(error: any): error is MiadiApiError {
  return !!error && (error.isMiadiApiError === true || error.name === 'MiadiApiError');
}

/** True when the portal answered "there is nothing here" rather than failing. */
export function isNotFound(error: any): boolean {
  return isMiadiApiError(error) && error.status === 404;
}

/** True when the credential tier is the reason, not the request. */
export function isUnauthorized(error: any): boolean {
  return isMiadiApiError(error) && (error.status === 401 || error.status === 403);
}

/**
 * A Next.js route that does not exist answers with an HTML 404 page rather than
 * JSON. Detect that so the agent is told "no such endpoint" instead of being
 * handed a document head.
 */
export function isHtmlBody(data: any): boolean {
  return typeof data === 'string' && /^\s*<!DOCTYPE html/i.test(data);
}

export interface ToolFailure {
  ok: false;
  operation: string;
  status?: number;
  error: string;
  message: string;
  endpoint?: string;
  details?: any;
  hint?: string;
}

/**
 * Turn any thrown value into a structured, self-explaining failure the agent can
 * act on. Never throws; never returns a bare string.
 */
export function toFailure(error: any, operation: string): ToolFailure {
  const apiError = isMiadiApiError(error) ? error : null;
  const status = apiError?.status;
  const rawData = apiError?.data;
  const htmlBody = isHtmlBody(rawData);
  const details = htmlBody ? undefined : rawData;

  let message: string = error?.message || String(error);
  let hint: string | undefined;

  if (status === 404 && htmlBody) {
    message = `No such endpoint on the Miadi portal: ${apiError?.method ?? 'GET'} ${apiError?.endpoint ?? '(unknown)'}`;
    hint = 'The route is absent from the portal build. Check app/api/ for the real path before retrying.';
  } else if (status === 401 || status === 403) {
    hint = 'The portal refused the credential tier. Writes need MIADI_API_TOKEN_WRITER; MIADI_API_TOKEN_READER opens reads only.';
  } else if (status === 400) {
    hint = 'The portal rejected the arguments. `details` carries what it expected.';
  } else if (status === 503) {
    hint = 'The dependency behind this route is unavailable. The route itself is healthy.';
  } else if (!status) {
    hint = 'No HTTP response — the portal may be down or MIADI_MCP_API_URL may point somewhere unreachable.';
  }

  return {
    ok: false,
    operation,
    ...(status !== undefined ? { status } : {}),
    error: apiError?.name ?? (error?.name || 'Error'),
    message,
    ...(apiError?.endpoint ? { endpoint: `${apiError.method ?? 'GET'} ${apiError.endpoint}` } : {}),
    ...(details !== undefined ? { details } : {}),
    ...(hint ? { hint } : {}),
  };
}

/**
 * Same normalization for the tool modules that call the portal with raw fetch:
 * a non-2xx response becomes a MiadiApiError carrying the status and the
 * server's parsed body, instead of `new Error('HTTP 401: {…}')` — a string that
 * every caller then had to re-parse, and mostly didn't.
 */
export async function fromFetchResponse(response: Response): Promise<MiadiApiError> {
  const raw = await response.text();
  let data: any = raw;
  try { data = JSON.parse(raw); } catch { /* keep the text */ }
  const message = (data && typeof data === 'object' && (data.message || data.error))
    || (isHtmlBody(raw) ? `No such endpoint: ${response.url}` : raw.slice(0, 200))
    || `HTTP ${response.status}`;
  return new MiadiApiError(String(message), {
    status: response.status,
    data,
    endpoint: response.url,
  });
}

/** A normal, non-error "nothing stored under that name" answer. */
export function notFoundResult(kind: string, identifier: string | undefined, extra?: Record<string, any>) {
  return {
    ok: true,
    found: false,
    kind,
    ...(identifier ? { key: identifier } : {}),
    message: `No ${kind} found${identifier ? ` for: ${identifier}` : ''}`,
    ...(extra ?? {}),
  };
}

/**
 * A capability the portal genuinely does not expose. Stated once, plainly, with
 * whatever does exist — so an agent stops retrying a route that will never answer.
 */
export function unsupportedResult(operation: string, reason: string, alternatives: string[] = []) {
  return {
    ok: false,
    supported: false,
    operation,
    message: reason,
    ...(alternatives.length ? { alternatives } : {}),
  };
}
