"use client"

import { useState } from "react"

/* Copying in the cockpit: the inspector's copy menu, the team badge and the header's session helper. */

/** Best-effort clipboard copy with a legacy execCommand fallback (file:// / http origins). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through to legacy path
  }
  try {
    const ta = document.createElement("textarea")
    ta.value = text
    ta.style.position = "fixed"
    ta.style.opacity = "0"
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand("copy")
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

/**
 * Small copy-to-clipboard chip that flashes its result.
 *
 * Three states, not two. `copyText` already had a failure return that nothing
 * read: on a phone over a non-secure origin the clipboard API is absent AND the
 * execCommand fallback is blocked, so a tap did nothing and said nothing. A
 * silent no-op reads as "copied" to the person holding the phone, which is the
 * same species of lie as a 401 rendered as an empty list. It says so now.
 */
export function CopyChip({ label, value, title }: { label: string; value: string | undefined; title?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle")
  if (!value) return null
  const done = state === "done"
  const failed = state === "failed"
  const tone = done ? "#4a9e5c" : failed ? "#ef4444" : null
  return (
    <button
      className="tide-copychip"
      title={title ?? value}
      onClick={async () => {
        const ok = await copyText(value)
        setState(ok ? "done" : "failed")
        setTimeout(() => setState("idle"), ok ? 1600 : 2600)
      }}
      style={{
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        background: tone ? `${tone}22` : "#1a1a1a",
        border: `1px solid ${tone ? `${tone}80` : "#333"}`,
        color: tone ?? "#959595",
        borderRadius: 6, padding: "3px 9px", cursor: "pointer",
        fontFamily: "monospace", fontSize: 11, whiteSpace: "nowrap",
        transition: "background .15s, border-color .15s, color .15s",
      }}
    >
      <span aria-live="polite">
        {done ? "✓ copied" : failed ? "copy blocked" : `⧉ ${label}`}
      </span>
    </button>
  )
}
