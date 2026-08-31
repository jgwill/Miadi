"use client";

/**
 * Chronicle host adapter for the reusable @miadi/attention-ui component.
 *
 * The package owns interaction and presentation. This adapter alone knows the
 * Miadi route, credential carrier, router refresh, and Chronicle palette.
 * Another host can supply a different onAnswer callback without copying the
 * component. Refs: jgwill/Miadi#631, jgwill/Miadi#635.
 */

import {
  AttentionPanel,
  type AttentionSubmitResult,
} from "@miadi/attention-ui";
import "@miadi/attention-ui/styles.css";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { AttentionItem } from "../lib/attention";
import { FONT_MONO, PALETTE } from "../lib/theme";

function attentionCredentialHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  // Loopback and allowlisted tailnet identities need no browser-held secret.
  // An explicit operator token may travel in the URL; carry it as a header
  // from this adapter instead of teaching the reusable package about auth.
  const token =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("token")
      : null;
  if (token) headers["x-miadi-token"] = token;
  return headers;
}

export function EpisodeAttention({
  episode,
  items,
  parseError,
}: {
  episode: string;
  items: AttentionItem[];
  parseError?: string;
}) {
  const router = useRouter();
  const [access, setAccess] = useState<"checking" | "answer" | "read-only">(
    "checking",
  );
  // The room already names its episode. Keep that identity in the HTTP adapter,
  // but omit the repeated folder slug from each visual row—especially on phones.
  const roomItems = useMemo(
    () => items.map((item) => ({ ...item, episode: undefined })),
    [items],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/chronicle/attention?capabilities=1", {
      cache: "no-store",
      headers: attentionCredentialHeaders(),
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

  const answer = async (
    item: AttentionItem,
    text: string,
  ): Promise<AttentionSubmitResult> => {
    const headers = {
      ...attentionCredentialHeaders(),
      "content-type": "application/json",
    };

    const response = await fetch("/api/chronicle/attention", {
      method: "POST",
      headers,
      body: JSON.stringify({
        episode,
        id: item.id,
        answer: text,
        expectedState: "open",
      }),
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
  };

  return (
    <div data-attention-access={access} style={{ marginTop: 18 }}>
      <AttentionPanel
        items={roomItems}
        parseError={parseError}
        onAnswer={answer}
        onAnswered={() => router.refresh()}
        interaction={access === "answer" ? "answer" : "read-only"}
        labels={{
          readOnly:
            access === "checking"
              ? "Checking answer access…"
              : "View only — this public room can witness the question and context. Answering requires localhost, an allowlisted TailScale identity, or a writer credential.",
        }}
        theme={{
          background: PALETTE.bg,
          card: PALETTE.card,
          text: PALETTE.text,
          textDim: PALETTE.textDim,
          muted: PALETTE.muted,
          accent: PALETTE.accent,
          border: PALETTE.border,
          mono: FONT_MONO,
        }}
      />
    </div>
  );
}
