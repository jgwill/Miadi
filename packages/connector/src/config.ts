import { resolveEnv } from "@miadi/inquiry-weave";
import { reviewToken } from "./reviews.js";

export interface ConnectorConfig {
  /** The address people and ChatGPT use, e.g. https://connector.sanctuaireagentique.com */
  publicUrl: string;
  host: string;
  port: number;
  /** The Miadi app the connector reads and writes through. */
  miadiUrl: string;
  /** The address of Miadi that people open in a browser (links in answers). */
  miadiPublicUrl: string;
  reviewUrl: string;
  reviewToken?: string;
  stateDir: string;
  /** The inquiry shelf research reports are saved on (MIADI_INQUIRY_DIR). */
  inquiryRoot?: string;
  /** owner/repo a saved report's inquiry issue is opened in (MIADI_INQUIRY_GITHUB_REPO). */
  inquiryRepo?: string;
  /**
   * How long a card's decision token stays usable, in seconds (MIADI_CONNECTOR_DECISION_TOKEN_TTL).
   * Default 7 days, held between 5 minutes and 30 days. The request itself does not expire (jgwill/Miadi#924).
   */
  decisionTokenTtl?: number;
  /**
   * How long a decision answer waits for the run it starts, in milliseconds (MIADI_CONNECTOR_DECISION_WAIT_MS).
   * Past it the answer says the decision is recorded and still running, and the run goes on. Default 20 s, at most 50 s.
   */
  decisionWaitMs?: number;
  /**
   * MIADI_CONNECTOR_KEY, the key Miadi also holds: sent on every call so Miadi knows its connector made it.
   * A Research Participant seat reads Miadi only through such calls (jgwill/Miadi#976). Ignored below 32 characters.
   */
  connectorKey?: string;
}

export const DEFAULT_DECISION_TOKEN_TTL = 7 * 24 * 3600;
export const DEFAULT_DECISION_WAIT_MS = 20_000;

/** A number from the environment held between two bounds; anything unreadable is the default. */
function bounded(raw: string | undefined, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (raw === undefined || raw.trim() === "" || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function configFromEnv(env: NodeJS.ProcessEnv = process.env): ConnectorConfig {
  const port = Number(env.MIADI_CONNECTOR_PORT || 3337);
  const shelf = resolveEnv({}, env);
  return {
    publicUrl: (env.MIADI_CONNECTOR_PUBLIC_URL || `http://127.0.0.1:${port}`).replace(/\/$/, ""),
    host: env.MIADI_CONNECTOR_HOST || "127.0.0.1",
    port,
    miadiUrl: (env.MIADI_CONNECTOR_MIADI_URL || "http://127.0.0.1:3335").replace(/\/$/, ""),
    miadiPublicUrl: (env.MIADI_PUBLIC_URL || "https://miadi.sanctuaireagentique.com").replace(/\/$/, ""),
    reviewUrl: (env.MIADI_REVIEW_BASE_URL || "https://miadi-review-service.vercel.app").replace(/\/$/, ""),
    reviewToken: reviewToken(env),
    stateDir: env.MIADI_CONNECTOR_STATE_DIR || "/srv/miadi/connector",
    inquiryRoot: shelf.inquiryRoot,
    inquiryRepo: shelf.repo,
    decisionTokenTtl: bounded(env.MIADI_CONNECTOR_DECISION_TOKEN_TTL, DEFAULT_DECISION_TOKEN_TTL, 300, 30 * 24 * 3600),
    decisionWaitMs: bounded(env.MIADI_CONNECTOR_DECISION_WAIT_MS, DEFAULT_DECISION_WAIT_MS, 0, 50_000),
    ...(env.MIADI_CONNECTOR_KEY && env.MIADI_CONNECTOR_KEY.trim().length >= 32 ? { connectorKey: env.MIADI_CONNECTOR_KEY.trim() } : {}),
  };
}
