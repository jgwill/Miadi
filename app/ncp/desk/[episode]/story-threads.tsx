"use client"

// The story's threads beside the card being written (Episode 560, B2): the
// episode's creative threads, the cards already on each, a way to add the open
// card to one, and a way to open a thread in the author's own words. The
// factory's threads stay in the room. Ref: jgwill/Miadi#780.

import { useCallback, useEffect, useState } from "react"
import { currentRevision, type Card } from "@miadi/authors-desk"
import type { PlotThread } from "@/app/chronicle/lib/threads"
import { Chip, Eyebrow, StudioButton, StudioInput, StudioTextarea } from "../../components/ui"

export function StoryThreads({
  api,
  query,
  canWrite,
  card,
  cards,
  cardPrefix,
  onOpenCard,
}: {
  api: string
  query: string
  canWrite: boolean
  /** The card open in the editor. */
  card?: Card
  cards: Card[]
  /** `miadi-chronicle:<N>/desk/<key>.desk.json#`: a beat whose ref starts with it is one of these cards. */
  cardPrefix: string
  onOpenCard: (cardId: string) => void
}) {
  const [threads, setThreads] = useState<PlotThread[] | null>(null)
  const [others, setOthers] = useState(0)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null)
  const [opening, setOpening] = useState(false)
  const [draft, setDraft] = useState({ thread: "", wanted_result: "", current_reality: "" })

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${api}/threads${query}`, { cache: "no-store" })
      if (!res.ok) throw new Error(String(res.status))
      const body = await res.json()
      setThreads(body.threads ?? [])
      setOthers(body.others ?? 0)
    } catch {
      setThreads([])
      setNote({ tone: "error", text: "The story's threads could not be read." })
    }
  }, [api, query])

  useEffect(() => {
    void load()
  }, [load])

  async function act(payload: Record<string, unknown>, done: string) {
    setBusy(true)
    setNote(null)
    try {
      const res = await fetch(`${api}/threads${query}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.message ?? `Refused (${res.status}).`)
      setNote({ tone: "ok", text: body?.landing?.state === "landed" ? `${done} Kept in the chronicle.` : done })
      await load()
      return true
    } catch (error) {
      setNote({ tone: "error", text: (error as Error).message })
      return false
    } finally {
      setBusy(false)
    }
  }

  const titleOf = (cardId: string) => {
    const c = cards.find((x) => x.id === cardId)
    const rev = c ? currentRevision(c) : undefined
    return rev?.title ?? rev?.text.split(/\r?\n/).find((l) => l.trim())?.trim().slice(0, 60) ?? cardId
  }

  return (
    <section aria-label="The story's threads" className="space-y-2 rounded-xl border border-slate-800 bg-slate-900 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>The story&apos;s threads · {threads?.length ?? "…"}</Eyebrow>
        {canWrite && !opening && (
          <StudioButton onClick={() => setOpening(true)} disabled={busy}>
            Open a thread
          </StudioButton>
        )}
      </div>
      {threads && threads.length === 0 && !opening && (
        <p className="text-xs text-slate-400">
          No story thread yet. A thread names what the story is moving toward; your cards become its beats.
          {others > 0 ? ` The episode's ${others} other thread(s) are about the factory and stay in its room.` : ""}
        </p>
      )}
      {opening && (
        <div className="space-y-2 rounded border border-slate-700 bg-slate-950 p-2">
          <label className="block text-xs text-slate-400" htmlFor="thread-name">
            The thread, in a few words
          </label>
          <StudioInput id="thread-name" value={draft.thread} onChange={(e) => setDraft({ ...draft, thread: e.target.value })} />
          <label className="block text-xs text-slate-400" htmlFor="thread-wanted">
            What it moves toward
          </label>
          <StudioTextarea id="thread-wanted" rows={2} value={draft.wanted_result} onChange={(e) => setDraft({ ...draft, wanted_result: e.target.value })} />
          <label className="block text-xs text-slate-400" htmlFor="thread-now">
            Where it stands now
          </label>
          <StudioTextarea id="thread-now" rows={2} value={draft.current_reality} onChange={(e) => setDraft({ ...draft, current_reality: e.target.value })} />
          <div className="flex flex-wrap gap-2">
            <StudioButton
              variant="primary"
              disabled={busy || !draft.thread.trim() || !draft.wanted_result.trim() || !draft.current_reality.trim()}
              onClick={async () => {
                if (await act({ act: "open", ...draft }, `Opened “${draft.thread.trim()}”.`)) {
                  setDraft({ thread: "", wanted_result: "", current_reality: "" })
                  setOpening(false)
                }
              }}
            >
              Open it
            </StudioButton>
            <StudioButton onClick={() => setOpening(false)} disabled={busy}>
              Cancel
            </StudioButton>
          </div>
        </div>
      )}
      <ul className="space-y-2">
        {(threads ?? []).map((t) => {
          const cardBeats = t.beats.filter((b) => b.ref.startsWith(cardPrefix))
          const here = card ? cardBeats.some((b) => b.ref === `${cardPrefix}${card.id}`) : false
          return (
            <li key={t.code} className="rounded border border-slate-800 bg-slate-950 p-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] text-slate-500">{t.code}</span>
                <span className="text-sm font-semibold text-white">{t.name}</span>
                {t.state && <Chip tone={t.state === "active" ? "emerald" : "amber"}>{t.state}</Chip>}
              </div>
              {t.wantedResult && <p className="mt-1 text-xs text-slate-300">Toward: {t.wantedResult}</p>}
              {t.beats.length > 0 && (
                <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-xs text-slate-300">
                  {t.beats.map((b, i) =>
                    b.ref.startsWith(cardPrefix) ? (
                      <li key={`${b.ref}-${i}`}>
                        <button type="button" className="text-left underline-offset-2 hover:text-white hover:underline" onClick={() => onOpenCard(b.ref.slice(cardPrefix.length))}>
                          {titleOf(b.ref.slice(cardPrefix.length))}
                        </button>{" "}
                        <span className="text-slate-500">{b.at}</span>
                      </li>
                    ) : (
                      <li key={`${b.ref}-${i}`}>
                        {b.what} <span className="font-mono text-slate-500">{b.ref}</span>
                      </li>
                    ),
                  )}
                </ol>
              )}
              {canWrite && card && card.revisions.length > 0 && (
                <div className="mt-1">
                  <StudioButton onClick={() => act({ act: "beat", code: t.code, cardId: card.id }, `The open card is a beat of ${t.code}.`)} disabled={busy || here}>
                    {here ? "The open card is here" : "Add the open card here"}
                  </StudioButton>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {note && <p className={`text-xs ${note.tone === "ok" ? "text-emerald-200" : "text-rose-200"}`}>{note.text}</p>}
    </section>
  )
}
