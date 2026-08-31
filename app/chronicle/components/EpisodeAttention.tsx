"use client"

/**
 * Chronicle host adapter for the reusable @miadi/attention-ui component.
 *
 * The package owns interaction and presentation. This adapter alone knows the
 * Miadi route, credential carrier, router refresh, and Chronicle palette.
 * Another host can supply a different onAnswer callback without copying the
 * component. Ref: jgwill/Miadi#631.
 */

import { AttentionPanel, type AttentionSubmitResult } from "@miadi/attention-ui"
import "@miadi/attention-ui/styles.css"
import { useRouter } from "next/navigation"
import { useMemo } from "react"
import type { AttentionItem } from "../lib/attention"
import { FONT_MONO, PALETTE } from "../lib/theme"

export function EpisodeAttention({
  episode,
  items,
  parseError,
}: {
  episode: string
  items: AttentionItem[]
  parseError?: string
}) {
  const router = useRouter()
  // The room already names its episode. Keep that identity in the HTTP adapter,
  // but omit the repeated folder slug from each visual row—especially on phones.
  const roomItems = useMemo(
    () => items.map((item) => ({ ...item, episode: undefined })),
    [items],
  )

  const answer = async (item: AttentionItem, text: string): Promise<AttentionSubmitResult> => {
    const headers: Record<string, string> = { "content-type": "application/json" }
    // Loopback and allowlisted tailnet identities need no browser-held secret.
    // The shared API gate also supports an explicit operator token in the URL;
    // when present, carry it as a header rather than teaching the package auth.
    const token = typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("token")
      : null
    if (token) headers["x-miadi-token"] = token

    const response = await fetch("/api/chronicle/attention", {
      method: "POST",
      headers,
      body: JSON.stringify({ episode, id: item.id, answer: text, expectedState: "open" }),
    })
    const body = await response.json().catch(() => ({})) as {
      message?: string
      result?: { synchronized?: boolean }
    }
    if (!response.ok) throw new Error(body.message ?? `attention answer failed (${response.status})`)
    const synchronized = body.result?.synchronized === true
    return {
      tone: synchronized ? "ok" : "warn",
      message: synchronized
        ? "Answer recorded in the episode and verified on the wheel."
        : "Answer recorded in the episode; the wheel projection is pending.",
    }
  }

  return (
    <div style={{ marginTop: 18 }}>
      <AttentionPanel
        items={roomItems}
        parseError={parseError}
        onAnswer={answer}
        onAnswered={() => router.refresh()}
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
  )
}
