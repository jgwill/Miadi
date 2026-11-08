"use client";

/**
 * The Miadi host half of Chronicle ATTENTION — the part @miadi/attention-ui
 * deliberately refuses to own: the route, the credential carrier, the write
 * capability probe, and this surface's palette.
 *
 * Both hosts use it: the episode room (one episode) and the chronicle board
 * (every episode). The answer transaction is identical because the HTTP door
 * takes the episode per item. Refs: jgwill/Miadi#631, jgwill/Miadi#635.
 */

import { useEffect, useState } from "react";
import type { AttentionSubmitResult } from "@miadi/attention-ui";
import { FONT_MONO, PALETTE } from "./theme";

export type AttentionAccess = "checking" | "answer" | "read-only";

const ENDPOINT = "/api/chronicle/attention";

function credentialHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  // Loopback and allowlisted tailnet identities need no browser-held secret.
  // An explicit operator token may travel in the URL; carry it as a header
  // from the host instead of teaching the reusable package about auth.
  const token =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("token")
      : null;
  if (token) headers["x-miadi-token"] = token;
  return headers;
}

/** Ask the door what this viewer may do, so the panel can be honest up front. */
export function useAttentionAccess(): AttentionAccess {
  const [access, setAccess] = useState<AttentionAccess>("checking");
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`${ENDPOINT}?capabilities=1`, {
      cache: "no-store",
      headers: credentialHeaders(),
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return false;
        const body = (await response.json()) as {
          capabilities?: { answer?: boolean };
        };
        return body.capabilities?.answer === true;
      })
      .then((mayAnswer) => setAccess(mayAnswer ? "answer" : "read-only"))
      .catch((cause: unknown) => {
        if (!(cause instanceof DOMException && cause.name === "AbortError"))
          setAccess("read-only");
      });
    return () => controller.abort();
  }, []);
  return access;
}

/** Record one answer. The wheel projection is reported, never assumed. */
export async function answerAttentionItem(input: {
  episode: string;
  id: string;
  answer: string;
}): Promise<AttentionSubmitResult> {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { ...credentialHeaders(), "content-type": "application/json" },
    body: JSON.stringify({ ...input, expectedState: "open" }),
  });
  const body = (await response.json().catch(() => ({}))) as {
    message?: string;
    result?: { synchronized?: boolean };
  };
  if (!response.ok)
    throw new Error(
      body.message ?? `attention answer failed (${response.status})`,
    );
  const synchronized = body.result?.synchronized === true;
  return {
    tone: synchronized ? "ok" : "warn",
    message: synchronized
      ? "Answer recorded in the episode and verified on the wheel."
      : "Answer recorded in the episode; the wheel projection is pending.",
  };
}

export const READ_ONLY_LABEL =
  "View only — this public room can witness the question and context. Answering requires localhost, an allowlisted TailScale identity, a writer credential, or the \"Address Episode Attention\" permission.";

/** One chronicle palette for both attention surfaces. */
export const ATTENTION_THEME = {
  background: PALETTE.bg,
  card: PALETTE.card,
  text: PALETTE.text,
  textDim: PALETTE.textDim,
  // `muted` (#8a8a8a) measures 4.49:1 on the dialogue card; `faint` clears
  // 4.5:1 on every panel surface (attention-core test/contrast.test.mjs).
  muted: PALETTE.faint,
  accent: PALETTE.accent,
  border: PALETTE.border,
  mono: FONT_MONO,
};
