/**
 * What the host's reading runtime can do, found by loading it (jgwill/Miadi#995). `get_capabilities` used to
 * say only that an adapter path was set. It now loads the module the host names, asks it what it provides
 * and reports each stage, so "configured" and "works" are not the same word.
 */
import { basename, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export interface RuntimeReport {
  provider_runtime: "not_configured" | "configured_failed" | "configured_transcript_unavailable" | "verified_transcript_only" | "verified_all_stages";
  adapter?: string;
  providers?: Record<string, { id: string; available: boolean; method: string; external: boolean; media: boolean; max_cost_usd: number }>;
  detail?: string;
  checked_at: string;
}

type Loader = (path: string) => Promise<{ createReadingRuntime?: () => { providers?: Record<string, any> } }>;
const defaultLoader: Loader = (path) => import(pathToFileURL(resolve(path)).href);

const kept = new Map<string, { at: number; report: RuntimeReport }>();
const KEEP_MS = 60_000;

export async function readingRuntimeReport(env: NodeJS.ProcessEnv = process.env, load: Loader = defaultLoader, now: () => number = Date.now): Promise<RuntimeReport> {
  const path = env.MIADI_READING_ADAPTER;
  const checked_at = new Date(now()).toISOString();
  if (!path) return { provider_runtime: "not_configured", detail: "MIADI_READING_ADAPTER names no module on this host.", checked_at };
  const hit = kept.get(path);
  if (hit && now() - hit.at < KEEP_MS) return hit.report;
  let report: RuntimeReport;
  try {
    const mod = await load(path);
    if (typeof mod.createReadingRuntime !== "function") throw new Error("The module exports no createReadingRuntime().");
    const providers = mod.createReadingRuntime().providers ?? {};
    const shown = Object.fromEntries(
      Object.entries(providers).map(([stage, p]) => [stage, { id: String(p.id), available: p.available === true, method: String(p.method), external: p.external === true, media: p.media === true, max_cost_usd: Number(p.max_cost_usd) }]),
    );
    const generation = ["v1", "academic", "reflective"].every((s) => shown[s]?.available);
    report = {
      provider_runtime: !shown.transcript?.available ? "configured_transcript_unavailable" : generation ? "verified_all_stages" : "verified_transcript_only",
      adapter: basename(path),
      providers: shown,
      ...(generation ? {} : { detail: "Transcript acquisition works. The generation stages have no authorized provider, so a reading stops there with a named blocker." }),
      checked_at,
    };
  } catch (error) {
    report = { provider_runtime: "configured_failed", adapter: basename(path), detail: error instanceof Error ? error.message : String(error), checked_at };
  }
  kept.set(path, { at: now(), report });
  return report;
}
