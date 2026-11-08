/**
 * A transport over HTTP routes the host names. It reads one envelope rule —
 * a JSON body carrying `error` (and optionally `message`) is a failure — and
 * nothing else about the host's API. Every URL and every extra body field
 * comes from the host; this module holds no token and knows no route.
 */

import type {
  AnnotateDocument,
  AnnotateTransport,
  DeliverOutcome,
  MarkOutcome,
  MarkRequest,
  StoredMark,
} from "./types.js";

export interface HttpAnnotateOptions {
  urls: {
    load: string;
    mark: string;
    marks: (docId: string) => string;
    deliver?: string;
  };
  /** Extra fields for the request bodies, such as which pane or which file. */
  bodies?: {
    load?: Record<string, unknown>;
    deliver?: (submit: boolean) => Record<string, unknown>;
  };
  /** Extra headers on every request, such as an authorization header. */
  headers?: () => Record<string, string>;
  /** Map the load response to a document. Default: `id` (or `doc`), `text`, `blocks`, `reopened`, `note`. */
  toDocument?: (body: Record<string, unknown>) => AnnotateDocument;
  /** The fetch to use. Default: the global one. */
  fetch?: typeof fetch;
}

export class AnnotateHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AnnotateHttpError";
  }
}

function defaultDocument(body: Record<string, unknown>): AnnotateDocument {
  const id = typeof body.id === "string" ? body.id : typeof body.doc === "string" ? body.doc : "";
  if (!id) throw new AnnotateHttpError("the load response names no document (id or doc)", 200);
  const doc: AnnotateDocument = {
    id,
    text: typeof body.text === "string" ? body.text : "",
    blocks: Array.isArray(body.blocks) ? (body.blocks as AnnotateDocument["blocks"]) : [],
  };
  if (body.reopened === true) doc.reopened = true;
  if (typeof body.note === "string" && body.note) doc.note = body.note;
  return doc;
}

export function httpAnnotateTransport(options: HttpAnnotateOptions): AnnotateTransport {
  const fetcher = options.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const toDocument = options.toDocument ?? defaultDocument;
  let current: string | null = null;

  async function call<T>(url: string, init: RequestInit): Promise<T> {
    const headers: Record<string, string> = { ...(options.headers?.() ?? {}) };
    if (init.body !== undefined) headers["Content-Type"] = "application/json";
    const response = await fetcher(url, { cache: "no-store", ...init, headers });
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      // a non-JSON answer is reported by status below
    }
    const envelope = (body ?? {}) as { error?: unknown; message?: unknown };
    if (envelope.error) {
      const error = String(envelope.error);
      throw new AnnotateHttpError(envelope.message ? `${error}: ${String(envelope.message)}` : error, response.status);
    }
    if (!response.ok || body === null) {
      throw new AnnotateHttpError(`${url} answered ${response.status}`, response.status);
    }
    return body as T;
  }

  const docId = () => {
    if (!current) throw new AnnotateHttpError("no document loaded yet", 0);
    return current;
  };

  const transport: AnnotateTransport = {
    async load() {
      const body = await call<Record<string, unknown>>(options.urls.load, {
        method: "POST",
        body: JSON.stringify(options.bodies?.load ?? {}),
      });
      const doc = toDocument(body);
      current = doc.id;
      return doc;
    },
    async mark(request: MarkRequest) {
      return call<MarkOutcome>(options.urls.mark, {
        method: "POST",
        body: JSON.stringify({ doc: docId(), ...request }),
      });
    },
    async marks() {
      const body = await call<{ marks?: StoredMark[] }>(options.urls.marks(docId()), { method: "GET" });
      return Array.isArray(body.marks) ? body.marks : [];
    },
  };

  const deliverUrl = options.urls.deliver;
  if (deliverUrl) {
    transport.deliver = async ({ submit }) =>
      call<DeliverOutcome>(deliverUrl, {
        method: "POST",
        body: JSON.stringify({ doc: docId(), submit, ...(options.bodies?.deliver?.(submit) ?? {}) }),
      });
  }
  return transport;
}
