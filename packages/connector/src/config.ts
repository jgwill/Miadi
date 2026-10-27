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
  };
}
