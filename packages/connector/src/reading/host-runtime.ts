/**
 * The host's reading runtime (jgwill/Miadi#995): the module `MIADI_READING_ADAPTER` names.
 *
 * It declares what this host can do today and nothing else. Transcript acquisition is real: the video's
 * spoken-language YouTube captions, read by the same reader the transcript job uses, with their
 * timecodes, at no cost and with no model. The generation stages (the base review, the academic survey,
 * the reflective pass) have no provider authorized on this host, so they are declared unavailable and
 * the workflow stops at them with a named blocker instead of generating from memory. Acquiring a
 * transcript does not depend on the review service's import handshake: only `importApproved` does.
 */
import { execFileSync } from "node:child_process";

import { youtubeCaptions, type FetchCaptions } from "../captions.js";
import { block, type Provider, type SourcePart } from "./contract.js";
import type { ReadingAdapters, StageContext } from "./workflow.js";

type Declared = Provider & { idempotent: true };
const unavailable = (why: string): Declared => ({ id: "unconfigured", available: false, external: false, media: false, max_cost_usd: 0, method: why, idempotent: true });

/** Whether uvx, which runs the caption reader, is installed here. */
function hasUvx(): boolean {
  try {
    execFileSync("uvx", ["--version"], { stdio: "ignore", timeout: 15_000 });
    return true;
  } catch {
    return false;
  }
}

export type ReadingRuntime = Pick<ReadingAdapters, "providers" | "acquire" | "generateV1" | "generateSurvey" | "generateReflection">;

export function createReadingRuntime(o: { captions?: FetchCaptions; probe?: () => boolean } = {}): ReadingRuntime {
  const captions = o.captions ?? youtubeCaptions;
  const available = (o.probe ?? hasUvx)();
  const noModel = async (): Promise<never> => block("blocked_permission", "No generation provider is authorized on this host. Configure and verify one in this runtime, with a declared cost ceiling and a durable retry contract; nothing is generated from memory.");
  return {
    providers: {
      transcript: { id: "youtube-captions", available, external: false, media: false, max_cost_usd: 0, method: "yt-dlp json3, spoken-language captions, no model", idempotent: true },
      v1: unavailable("no generation provider authorized"),
      academic: unavailable("no generation provider authorized"),
      reflective: unavailable("no generation provider authorized"),
    },
    async acquire(context: Omit<StageContext, "transcript" | "source_part_id">): Promise<SourcePart | null> {
      const answer = await captions(context.video_id);
      if (answer.state !== "found") return null;
      return {
        video_id: context.video_id,
        kind: "captions",
        channel: "video",
        text: answer.text,
        language: answer.language,
        locator: `https://youtu.be/${context.video_id}#${answer.track}`,
        provider: "youtube-captions",
        caption_kind: answer.kind === "manual" ? "manual" : "automatic",
        fetched_at: answer.fetched_at,
        rights: context.scope.rights,
        timestamp_granularity: "segment",
        alignment_status: "unknown",
        speaker_status: "unknown",
        segments: answer.segments ?? [],
      };
    },
    generateV1: noModel,
    generateSurvey: noModel,
    generateReflection: noModel,
  };
}
