"use client"

// The desk's Pinned panel: the follow-up prompts of suspended sessions and the creative-ready
// ceremony prompts, each with its address (K7d's Reference). The author edits one and saves it as a
// new version through `miadi-run create`. It loads when opened, so opening the desk calls no
// provider. Ref: jgwill/Miadi#780 (K11).

import { useState } from "react"
import { Reference, addressOf } from "@/app/chronicle/components/Reference"
import type { PinnedPrompt } from "../lib/pinned"
import { Chip, StudioButton, StudioTextarea } from "../../components/ui"

export function PinnedPanel({ api, query, canWrite }: { api: string; query: string; canWrite: boolean }) {
  const [data, setData] = useState<{ prompts: PinnedPrompt[]; missing: string[] } | null>(null)
  const [state, setState] = useState<"idle" | "loading" | "error">("idle")
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ address: string; tone: "ok" | "error"; text: string } | null>(null)

  async function load() {
    setState("loading")
    try {
      const res = await fetch(`${api}/pinned${query}`, { cache: "no-store" })
      if (!res.ok) throw new Error(String(res.status))
      setData(await res.json())
      setState("idle")
    } catch {
      setState("error")
    }
  }

  async function save(p: PinnedPrompt) {
    setBusy(true)
    setNotice(null)
    try {
      const res = await fetch(`${api}/pinned${query}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: p.name, domain: p.domain, text: draft, trace: p.trace }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.message ?? `The provider did not take it (${res.status}).`)
      setNotice({ address: p.address, tone: "ok", text: `New version: ${body?.prompt?.reference ?? "made"}` })
      setEditing(null)
      await load()
    } catch (error) {
      setNotice({ address: p.address, tone: "error", text: (error as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <details
      className="rounded-lg border border-slate-800 bg-slate-900 p-3"
      onToggle={(e) => {
        if ((e.currentTarget as HTMLDetailsElement).open && !data && state !== "loading") void load()
      }}
    >
      <summary className="cursor-pointer text-sm font-semibold text-white">
        Pinned · the follow-up prompts of suspended sessions, and the ceremony prompts ready for this desk
      </summary>
      <div className="mt-3 space-y-3">
        {state === "loading" && <p className="text-xs text-slate-400">Reading the pinned prompts…</p>}
        {state === "error" && (
          <p className="text-xs text-rose-200">
            The pinned prompts could not be read. <button type="button" className="underline" onClick={() => void load()}>Try again</button>
          </p>
        )}
        {data?.missing.length ? <p className="text-xs text-amber-200">No keys for the {data.missing.join(", ")} domain on this host.</p> : null}
        {data && data.prompts.length === 0 && <p className="text-xs text-slate-400">Nothing is pinned yet.</p>}
        {data?.prompts.map((p) => (
          <article key={p.address} className="rounded border border-slate-800 bg-slate-950 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone={p.kind === "follow-up" ? "amber" : "emerald"}>{p.kind === "follow-up" ? "follow-up of a suspended session" : "ready for the desk"}</Chip>
              <span className="text-sm font-semibold text-white">{p.name}</span>
              <span className="font-mono text-xs text-slate-400">v{p.version}</span>
            </div>
            {p.session && (
              <p className="mt-1 text-xs text-slate-300">
                {p.session.name ?? p.session.id}
                {p.session.resumeBy ? ` · resume by ${p.session.resumeBy}` : ""}
              </p>
            )}
            {p.session?.episode && (
              <div className="mt-1">
                <Reference address={addressOf(p.session.episode)} />
              </div>
            )}
            {p.session?.wakeWhen && <p className="mt-1 text-xs text-slate-400">Wakes when: {p.session.wakeWhen}</p>}
            <div className="mt-2">
              <Reference address={addressOf(p.address)} providerUrl={p.providerUrl} providerName="langfuse" />
            </div>
            {p.mission && <p className="mt-1 font-mono text-[11px] text-slate-400">prepared as mission {p.mission}</p>}
            {p.note && <p className="mt-2 text-xs text-slate-300">{p.note}</p>}
            {editing === p.address ? (
              <div className="mt-2 space-y-2">
                <StudioTextarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={10} aria-label={`New version of ${p.name}`} />
                <div className="flex flex-wrap gap-2">
                  <StudioButton variant="primary" onClick={() => save(p)} disabled={busy || !draft.trim() || draft === (p.text ?? "")}>
                    {busy ? "Saving…" : "Save as a new version"}
                  </StudioButton>
                  <StudioButton onClick={() => setEditing(null)} disabled={busy}>
                    Cancel
                  </StudioButton>
                </div>
              </div>
            ) : (
              <>
                {p.text && (
                  <details className="mt-2 text-xs text-slate-300">
                    <summary className="cursor-pointer text-slate-400">The text of v{p.version}</summary>
                    <pre className="mt-1 whitespace-pre-wrap rounded border border-slate-800 bg-slate-950 p-2 font-mono text-[11px] text-slate-200">{p.text}</pre>
                  </details>
                )}
                {canWrite && p.editable && (
                  <div className="mt-2">
                    <StudioButton
                      onClick={() => {
                        setEditing(p.address)
                        setDraft(p.text ?? "")
                      }}
                      disabled={busy || p.text === null}
                    >
                      Edit, as a new version
                    </StudioButton>
                  </div>
                )}
                {canWrite && !p.editable && (
                  <p className="mt-2 text-xs text-slate-400">Its versions are kept at the provider: miadi-run makes versions of miadiRun prompts only.</p>
                )}
              </>
            )}
            {notice?.address === p.address && <p className={`mt-2 text-xs ${notice.tone === "ok" ? "text-emerald-200" : "text-rose-200"}`}>{notice.text}</p>}
          </article>
        ))}
      </div>
    </details>
  )
}
