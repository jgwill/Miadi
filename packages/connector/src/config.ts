import { resolveChronicleEnv } from "@miadi/inquiry-weave";
import { DEFAULT_FILE_HOSTS, DEFAULT_MAX_BYTES } from "./delivery.js";
import { DEFAULT_MEDIA_DOOR } from "./media.js";
import { reviewToken } from "./reviews.js";

export interface ConnectorConfig {
  /** The address people and ChatGPT use, without /mcp (MIADI_CONNECTOR_PUBLIC_URL), e.g. https://connector.example.org */
  publicUrl: string;
  host: string;
  port: number;
  /** The Miadi app the connector reads and writes through. */
  miadiUrl: string;
  /** The address of Miadi that people open in a browser (links in answers): MIADI_PUBLIC_URL, else MIADI_URL_BASE, else miadiUrl. */
  miadiPublicUrl: string;
  reviewUrl: string;
  /** The media door's public base, for the addresses a person opens (MIADI_MEDIA_DOOR_URL, jgwill/Miadi#1218). */
  mediaDoorUrl?: string;
  /** The hosts a client's file is read from (MIADI_DELIVERY_FILE_HOSTS, separated by commas; a leading dot takes the hosts under it). jgwill/Miadi#1390. */
  deliveryFileHosts?: readonly string[];
  /** The largest piece a client delivers (MIADI_DELIVERY_MAX_BYTES, default 100 MiB: what one request through the tunnel carries). */
  deliveryMaxBytes?: number;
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
}

export const DEFAULT_DECISION_TOKEN_TTL = 7 * 24 * 3600;
export const DEFAULT_DECISION_WAIT_MS = 20_000;

/** A number from the environment held between two bounds; anything unreadable is the default. */
function bounded(raw: string | undefined, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (raw === undefined || raw.trim() === "" || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function hostsOf(raw: string | undefined): readonly string[] {
  const hosts = (raw ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  return hosts.length ? hosts : DEFAULT_FILE_HOSTS;
}

export function configFromEnv(env: NodeJS.ProcessEnv = process.env): ConnectorConfig {
  const port = Number(env.MIADI_CONNECTOR_PORT || 3337);
  const shelf = resolveChronicleEnv({}, env);
  const miadiUrl = (env.MIADI_CONNECTOR_MIADI_URL || "http://127.0.0.1:3335").replace(/\/$/, "");
  return {
    publicUrl: (env.MIADI_CONNECTOR_PUBLIC_URL || `http://127.0.0.1:${port}`).replace(/\/$/, ""),
    host: env.MIADI_CONNECTOR_HOST || "127.0.0.1",
    port,
    miadiUrl,
    // A host's own front, from /etc/miadi/miadi.env (miadi-config); never another host's address.
    miadiPublicUrl: (env.MIADI_PUBLIC_URL || env.MIADI_URL_BASE || miadiUrl).replace(/\/$/, ""),
    reviewUrl: (env.MIADI_REVIEW_BASE_URL || "https://miadi-review-service.vercel.app").replace(/\/$/, ""),
    mediaDoorUrl: (env.MIADI_MEDIA_DOOR_URL || DEFAULT_MEDIA_DOOR).replace(/\/+$/, ""),
    deliveryFileHosts: hostsOf(env.MIADI_DELIVERY_FILE_HOSTS),
    deliveryMaxBytes: bounded(env.MIADI_DELIVERY_MAX_BYTES, DEFAULT_MAX_BYTES, 1, 5 * 1024 ** 3),
    reviewToken: reviewToken(env),
    stateDir: env.MIADI_CONNECTOR_STATE_DIR || "/srv/miadi/connector",
    inquiryRoot: shelf.inquiryRoot,
    inquiryRepo: shelf.repo,
    decisionTokenTtl: bounded(env.MIADI_CONNECTOR_DECISION_TOKEN_TTL, DEFAULT_DECISION_TOKEN_TTL, 300, 30 * 24 * 3600),
    decisionWaitMs: bounded(env.MIADI_CONNECTOR_DECISION_WAIT_MS, DEFAULT_DECISION_WAIT_MS, 0, 50_000),
  };
}
