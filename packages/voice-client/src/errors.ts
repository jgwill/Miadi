// What a failed voice call says.
//
// A thrown `Error: 401` tells a caller nothing it can act on. Every failure here
// carries the route, the status, the server's own words, and — the field that
// pays for this file — WHICH TIER THE CLIENT PRESENTED. A 401 on a write-gated
// route from a reader-tier client is a one-line fix that is invisible without it.

import type { TokenTier } from "./tokens.js";

export interface VoiceApiErrorInit {
  status: number;
  route: string;
  method: string;
  /** The server's `error`/`message` body when it sent one, else the raw text. */
  body?: string;
  tier: TokenTier;
  writeGated: boolean;
}

export class VoiceApiError extends Error {
  readonly status: number;
  readonly route: string;
  readonly method: string;
  readonly body?: string;
  readonly tier: TokenTier;
  readonly writeGated: boolean;

  constructor(init: VoiceApiErrorInit) {
    super(VoiceApiError.explain(init));
    this.name = "VoiceApiError";
    this.status = init.status;
    this.route = init.route;
    this.method = init.method;
    this.body = init.body;
    this.tier = init.tier;
    this.writeGated = init.writeGated;
  }

  /**
   * The message a human reads. On the one failure that has actually cost this
   * platform time — a write attempted with a read-tier credential — it names the
   * cause and the variable to set, rather than restating the status code.
   */
  static explain(init: VoiceApiErrorInit): string {
    const head = `${init.method} ${init.route} → ${init.status}`;
    const body = init.body ? `: ${init.body}` : "";

    if (init.status === 401 && init.writeGated && init.tier !== "writer") {
      const carried =
        init.tier === "none" ? "no token was presented" : "a reader-tier token was presented";
      return (
        `${head}${body}. This route requires a WRITER token and ${carried}. ` +
        `Set MIADI_API_TOKEN_WRITER — a reader token never satisfies a write.`
      );
    }
    if (init.status === 401) {
      return (
        `${head}${body}. The server refused the credential ` +
        `(tier presented: ${init.tier}). Off-loopback callers must present a token.`
      );
    }
    return `${head}${body}`;
  }

  /** True when retrying unchanged could plausibly succeed. */
  get transient(): boolean {
    return this.status === 429 || this.status === 503 || this.status === 504;
  }
}

/** The client could not reach the server at all — no status to report. */
export class VoiceApiUnreachableError extends Error {
  constructor(
    readonly baseUrl: string,
    readonly cause: unknown,
  ) {
    super(
      `voice API unreachable at ${baseUrl}: ${cause instanceof Error ? cause.message : String(cause)}. ` +
        `The routes are served by the miadi-server unit on port 3335; check MIADI_API_URL.`,
    );
    this.name = "VoiceApiUnreachableError";
  }
}
