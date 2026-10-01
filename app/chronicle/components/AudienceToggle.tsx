"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { PALETTE } from "../lib/theme"

/**
 * The operator's switch on one episode: shown to visitors, or kept for the
 * community signed in at /me. Rendered for admins only; the route checks again.
 * Ref: jgwill/Miadi#712.
 */
export function AudienceToggle({ episode, audience }: { episode: string; audience: "public" | "community" }) {
  const router = useRouter()
  const [current, setCurrent] = useState(audience)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  async function change(next: "public" | "community") {
    setError(null)
    const res = await fetch(`/api/chronicle/episodes/${encodeURIComponent(episode)}/audience`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ audience: next }),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      setError(body.message ?? `HTTP ${res.status}`)
      return
    }
    setCurrent(next)
    startTransition(() => router.refresh())
  }

  const isPublic = current === "public"
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 12,
        padding: "8px 16px",
        borderBottom: `1px solid ${PALETTE.borderSubtle}`,
        background: PALETTE.panelAlt,
        fontSize: 13,
        color: PALETTE.textDim,
      }}
    >
      <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: pending ? "wait" : "pointer" }}>
        <input
          type="checkbox"
          checked={isPublic}
          disabled={pending}
          onChange={(event) => change(event.target.checked ? "public" : "community")}
          style={{ accentColor: PALETTE.accent, width: 16, height: 16 }}
        />
        <span style={{ color: PALETTE.text }}>Ready for the public</span>
      </label>
      <span style={{ color: PALETTE.faint }}>
        {isPublic
          ? "Anyone who reaches the chronicle sees this episode."
          : "Only people signed in see this episode; a visitor does not find it."}
      </span>
      {error ? <span role="alert" style={{ color: "#f0a0a0" }}>{error}</span> : null}
    </div>
  )
}
