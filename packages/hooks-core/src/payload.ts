// Stdin payload reading + stamping, ported from the shared lib.sh helpers.
//
// Legacy invariants preserved:
// - Empty stdin → skip (codex/gemini/copilot exit 0; copilot is explicit).
// - Invalid JSON → skip for codex/gemini/copilot; Hermes wraps as {raw} then
//   stamps (rawWrapInvalidJson).
// - Stamp appends captured_at + captured_by AFTER existing keys, matching
//   jq `. + {captured_at, captured_by}` key ordering.

export type StampedPayload = Record<string, unknown> & {
  captured_at: string;
  captured_by: string;
};

export type ParsePayloadOptions = {
  capturedBy: string;
  rawWrapInvalidJson?: boolean;
  now?: () => string;
};

export type ParsePayloadResult =
  | {
      ok: true;
      raw: string;
      parsed: Record<string, unknown>;
      stamped: StampedPayload;
      wasRawWrapped: boolean;
    }
  | { ok: false; raw: string; reason: "empty" | "invalid_json" };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function defaultNow(): string {
  return new Date().toISOString();
}

export function stampPayload(
  parsed: Record<string, unknown>,
  capturedBy: string,
  now: () => string = defaultNow
): StampedPayload {
  // Spread first, then append the two stamp keys so they land last — matching
  // the legacy jq `. + {captured_at, captured_by}` ordering.
  return {
    ...parsed,
    captured_at: now(),
    captured_by: capturedBy
  };
}

export function parsePayload(
  raw: string,
  options: ParsePayloadOptions
): ParsePayloadResult {
  const now = options.now ?? defaultNow;

  if (raw.trim().length === 0) {
    return { ok: false, raw, reason: "empty" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    if (options.rawWrapInvalidJson) {
      const wrapped: Record<string, unknown> = { raw };
      return {
        ok: true,
        raw,
        parsed: wrapped,
        stamped: stampPayload(wrapped, options.capturedBy, now),
        wasRawWrapped: true
      };
    }
    return { ok: false, raw, reason: "invalid_json" };
  }

  if (!isPlainObject(parsed)) {
    // jq -e . treats null/false as failure; a bare scalar/array can't take
    // `. + {…}`. Treat non-object JSON the same as invalid for stamping.
    if (options.rawWrapInvalidJson) {
      const wrapped: Record<string, unknown> = { raw };
      return {
        ok: true,
        raw,
        parsed: wrapped,
        stamped: stampPayload(wrapped, options.capturedBy, now),
        wasRawWrapped: true
      };
    }
    return { ok: false, raw, reason: "invalid_json" };
  }

  return {
    ok: true,
    raw,
    parsed,
    stamped: stampPayload(parsed, options.capturedBy, now),
    wasRawWrapped: false
  };
}

export async function readStdinText(
  stream: NodeJS.ReadStream = process.stdin
): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}
