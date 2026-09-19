"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

/**
 * Turns a browser into an author.
 *
 * The token is typed by a person and posted to `/api/ncp/session` on the same
 * origin, which returns it as an HttpOnly cookie. It is never written into page
 * HTML and never readable from script — which is why this is a form rather than
 * a value baked into the page at render time.
 */
export function CredentialPanel({
  tier,
  signedInAs = null,
  startOpen = false,
}: {
  tier: "writer" | "reader" | null
  /** Set when the tier comes from the person signed in on this site: there is no token here to forget. */
  signedInAs?: string | null
  /** Show the token field at once, where entering a token is the point. */
  startOpen?: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(startOpen)
  const [token, setToken] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const submit = async () => {
    setError(null)
    const value = token.trim()
    if (value.length === 0) return
    try {
      const response = await fetch("/api/ncp/session", {
        method: "POST",
        headers: { Authorization: `Bearer ${value}` },
      })
      const payload = (await response.json()) as { tier?: string; error?: string }
      if (!response.ok) {
        setError(payload.error ?? `The session route answered ${response.status}.`)
        return
      }
      setToken("")
      setOpen(false)
      startTransition(() => router.refresh())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  const forget = async () => {
    await fetch("/api/ncp/session", { method: "DELETE" })
    startTransition(() => router.refresh())
  }

  if (tier === "writer" && signedInAs) {
    return (
      <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 font-mono text-xs text-emerald-400">
        editing as {signedInAs}
      </span>
    )
  }

  if (tier === "writer") {
    return (
      <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
        <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-emerald-400">
          editing enabled
        </span>
        <button type="button" onClick={forget} className="underline-offset-4 hover:underline">
          forget
        </button>
      </div>
    )
  }

  return (
    <div className="text-xs">
      {open ? (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="password"
            autoComplete="off"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault()
                void submit()
              }
            }}
            placeholder={startOpen ? "reader or writer token" : "writer token"}
            className="min-h-10 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-base text-slate-200 outline-none focus:border-indigo-500 sm:min-h-0 sm:w-56 sm:text-xs"
          />
          <button
            type="button"
            onClick={() => void submit()}
            disabled={pending || token.trim().length === 0}
            className="min-h-10 rounded bg-indigo-600 px-3 py-1 text-white hover:bg-indigo-500 disabled:opacity-50 sm:min-h-0 sm:px-2"
          >
            {startOpen ? "Use this token" : "Enable editing"}
          </button>
          {startOpen ? null : (
            <button type="button" onClick={() => setOpen(false)} className="min-h-10 px-2 text-slate-500 hover:text-slate-300 sm:min-h-0">
              cancel
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="min-h-9 rounded border border-slate-700 px-2 py-1 font-mono text-slate-400 hover:border-slate-600 hover:text-slate-200 sm:min-h-0"
        >
          {tier === "reader" ? `${signedInAs ? `reading as ${signedInAs}` : "reader"} — enable editing` : "enable editing"}
        </button>
      )}
      {error ? <p className="mt-2 text-rose-400">{error}</p> : null}
    </div>
  )
}
