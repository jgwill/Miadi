import { requireApiAccess } from "@/lib/api-access"
// POST /api/voice/publish — the "publish voice" entry point.
// { text, persona?, lang?, source?, project_path?, episode?, metadata? }
//   → produce() → 201 { message }.
//
// The request shape is `VoicePublishRequest` from @miadi/voice-client, which is
// the single declaration of what crosses this wire — the same one the MCP
// server and any script send. The hand-parsing below stays: a server never
// trusts a caller's types, it validates them. The type says what is meant; the
// checks say what is accepted.
//
// WHY THE DEEP SOURCE PATH rather than the package name. @miadi/voice-client
// publishes a built ESM `dist` so Node consumers (the MCP server) can require it
// at runtime, and its internal imports therefore carry explicit `.js`
// specifiers. This app's webpack pass does not alias `.js` to `.ts`
// (`experimental.extensionAlias` is unset), so it compiles the source module
// directly. `envelope.ts` is deliberately import-free apart from `import type`,
// precisely so it can be read from either side without dragging a graph along.
import { NextResponse } from "next/server";
import {
  produce,
  isKnownPersona,
  checkOriginInput,
  ORIGIN_CONTRACT_HELP,
  OriginUnverifiedError,
  MAX_TEXT_LENGTH,
  MAX_FIELD_LENGTH,
  type VoiceOriginInput,
} from "@miadi/voice";
import {
  EPISODE_METADATA_KEY,
  EPISODE_FOLDER_PATTERN,
  type VoicePublishRequest,
} from "@/packages/voice-client/src/envelope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = await requireApiAccess(req, { write: true });
  if (denied) return denied;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // The envelope's field names, every value still `unknown` until checked.
  const b = (body ?? {}) as { [K in keyof VoicePublishRequest]?: unknown };
  const text = typeof b.text === "string" ? b.text : "";
  if (!text.trim()) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }
  if (text.length > MAX_TEXT_LENGTH) {
    return NextResponse.json(
      { error: `text exceeds ${MAX_TEXT_LENGTH} characters` },
      { status: 400 },
    );
  }
  if (b.persona !== undefined && (typeof b.persona !== "string" || !isKnownPersona(b.persona))) {
    return NextResponse.json({ error: "unknown persona" }, { status: 400 });
  }
  if (b.source !== undefined && (typeof b.source !== "string" || b.source.length > MAX_FIELD_LENGTH)) {
    return NextResponse.json({ error: "invalid source" }, { status: 400 });
  }

  // THE RETURN ADDRESS IS NOT OPTIONAL. William, 2026-08-04: "nobody is capable
  // of calling the API without supplying what is necessary in terms of the
  // multiplexing for being steered back to have a discussion with them."
  //
  // Refused here, before `produce()`, so the caller pays no TTS for a record
  // that would not have been written — but `produce()` enforces the same rule
  // itself, because a gate that only exists at one door is a gate with a hole
  // beside it. The rule lives in `@miadi/voice/origin.ts`; this route calls it
  // rather than restating it, so there is one definition of "answerable".
  const originProblems = checkOriginInput(b.origin as VoiceOriginInput | undefined);
  if (originProblems.length > 0) {
    return NextResponse.json(
      {
        error: "origin is required — a voice nobody can answer is refused",
        problems: originProblems,
        help: ORIGIN_CONTRACT_HELP,
      },
      { status: 400 },
    );
  }

  // The episode this voice belongs to, bound AT PUBLISH TIME rather than
  // inferred from a path afterwards. Verified 2026-08-04: 7 of 100 records could
  // name their episode, and only incidentally, because an agent happened to be
  // standing in the folder. A declared binding is the repair.
  //
  // Refused rather than silently dropped when it is not folder-shaped: a
  // mis-shaped binding that lands in the ledger is worse than none, because
  // every reader afterwards believes it.
  let episode: string | undefined;
  if (b.episode !== undefined) {
    if (typeof b.episode !== "string" || b.episode.length > MAX_FIELD_LENGTH) {
      return NextResponse.json({ error: "invalid episode" }, { status: 400 });
    }
    const trimmed = b.episode.trim().replace(/^chronicle:/, "");
    if (!EPISODE_FOLDER_PATTERN.test(trimmed)) {
      return NextResponse.json(
        { error: "episode must be a chronicle folder name (YYYY-MM-DD-episode-NNN-slug)" },
        { status: 400 },
      );
    }
    episode = trimmed;
  }

  // Passengers the caller wants on the record. `produce()` merges these under
  // its own `voice` and `audio_url` keys (packages/voice/src/producer.ts), so a
  // caller cannot overwrite what the producer states about its own output.
  if (b.metadata !== undefined && (typeof b.metadata !== "object" || b.metadata === null || Array.isArray(b.metadata))) {
    return NextResponse.json({ error: "invalid metadata" }, { status: 400 });
  }
  const callerMetadata = (b.metadata ?? undefined) as Record<string, unknown> | undefined;
  const metadata =
    episode || callerMetadata
      ? { ...(callerMetadata ?? {}), ...(episode ? { [EPISODE_METADATA_KEY]: episode } : {}) }
      : undefined;

  const lang = b.lang === "fr" || b.lang === "en" ? b.lang : undefined;

  try {
    const message = await produce({
      text,
      metadata,
      // The validated folder name, passed separately from metadata so the
      // producer stamps the top-level `episode_binding` OUTSIDE the caller
      // spread (jgwill/Miadi#604). `metadata.episode` above stays — 41 live
      // records and every pre-#604 reader depend on that key.
      episode,
      // The publisher's return address, already checked above. Fields the server
      // stamps (serverHost, reach, attested) are added inside produce() and
      // cannot be supplied here.
      origin: b.origin as VoiceOriginInput,
      persona: typeof b.persona === "string" ? b.persona : undefined,
      lang,
      source: typeof b.source === "string" ? b.source : "manual",
      projectPath: typeof b.project_path === "string" ? b.project_path : undefined,
    });
    return NextResponse.json({ message }, { status: 201 });
  } catch (e) {
    // A declared address that is not in the live inventory is the CALLER's
    // mistake, not the server's — a 500 would send an agent looking for a
    // broken producer instead of at the pane id it invented. The probe's own
    // words travel, because they contain the fix: what the inventory does hold.
    if (e instanceof OriginUnverifiedError) {
      return NextResponse.json(
        {
          error: "the declared return address is not live — nothing was published",
          problems: [e.result.observed ?? e.result.reason ?? "the multiplexer does not know it"],
          probe: e.result.probe,
          help: ORIGIN_CONTRACT_HELP,
        },
        { status: 400 },
      );
    }
    const msg = e instanceof Error ? e.message : "Producer failed";
    const status = /timed out/i.test(msg) ? 504 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
