"use client"

// "Talk with the circle's memory" at the Author's Desk: the talking circle's
// memory (jgwill/Miadi#690), reached from the desk's episode, one circle, or
// all the author's circles. The author asks, reads the answer, and replies to
// it; the conversations are kept by the wheel, private to the author and opened
// from this episode, so they can come back to them (Q2, 2026-11-07,
// jgwill/medicine-wheel#174). An answer is material to read: it enters the
// writing when the author cites a ceremony it drew on on the open card. Record
// puts a spoken question in the box, Hear reads an answer, and an answer can be
// read translated. The conversation is drawn by the panel the ceremony room and
// the home page share (components/memory/memory-conversation.tsx), in the
// desk's own look. Ref: jgwill/Miadi#780, jgwill/Miadi#884.
import { useCallback, useEffect, useState } from "react"
import { Quote } from "lucide-react"
import { Translated } from "./translated"
import { DeskHear, DeskRecord } from "./desk-voice"
import { appendSaid } from "@/components/voice/voice"
import { MemoryConversationPanel } from "@/components/memory/memory-conversation"
import { OutsideMark, useOutside } from "@/components/writing-host"

type Scope = "episode" | "circle" | "mine"

interface Reach {
  episode: { address: string; ceremonies: number }
  circles: { id: string; name: string; ceremonies: number }[]
  mine: number
}

/** The desk's look laid over the shared panel, part by part. */
const DESK = {
  listItem: "border-slate-800 bg-slate-950 data-[active=true]:border-indigo-400",
  listOpen: "text-slate-200",
  listSearch: "border-slate-700 bg-slate-950 focus-within:border-indigo-400",
  input: "text-slate-100 placeholder:text-slate-500",
  listFacts: "text-slate-400",
  listUnfold: "border-indigo-400 text-slate-200",
  listEmpty: "text-slate-400",
  question: "border-slate-700 bg-slate-900 text-slate-100",
  asker: "text-slate-400",
  answerBody: "text-slate-100",
  composer: "border-slate-700 bg-slate-950 focus-within:border-indigo-400",
  composerInput: "text-slate-100 placeholder:text-slate-500",
  composerFoot: "text-slate-400",
  send: "bg-indigo-600 text-white hover:bg-indigo-500 focus-visible:outline-indigo-300",
  confirm: "bg-indigo-600 text-white hover:bg-indigo-500 focus-visible:outline-indigo-300",
  iconButton: "text-slate-300 hover:text-white focus-visible:outline-indigo-300",
  pager: "text-slate-400",
  pending: "text-slate-300",
  error: "text-rose-300",
}

export function MemoryPanel({ api, query, canCite, onCite, canRecord = false }: { api: string; query: string; canCite: boolean; onCite: (address: string) => void; canRecord?: boolean; episode?: string }) {
  const outside = useOutside()
  const [reach, setReach] = useState<Reach | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const [scope, setScope] = useState<Scope>("mine")
  const [circle, setCircle] = useState("")

  useEffect(() => {
    let live = true
    fetch(`${api}/memory${query}`, { cache: "no-store" })
      .then(async (r) => ({ ok: r.ok, status: r.status, body: await r.json().catch(() => ({})) }))
      .then(({ ok, status, body }) => {
        if (!live) return
        if (!ok) {
          setRefusal(status === 401 ? "Sign in at /me to ask the circle's memory." : (body.message ?? body.error ?? `Refused (${status}).`))
          return
        }
        setReach(body)
        if (body.circles?.[0]) setCircle(body.circles[0].id)
        if (body.episode?.ceremonies > 0) setScope("episode")
      })
      .catch(() => live && setRefusal("The circle's memory could not be reached."))
    return () => {
      live = false
    }
  }, [api, query])

  const extra = useCallback(() => ({ scope, ...(scope === "circle" ? { circle } : {}) }), [scope, circle])

  if (refusal) return <p className="text-sm text-slate-300">{refusal}</p>
  if (!reach) return <p className="text-sm text-slate-400">Reading which circles you sit in…</p>

  const options: { value: Scope; label: string; hint: string; disabled: boolean }[] = [
    { value: "episode", label: `This episode's ceremonies (${reach.episode.ceremonies})`, hint: `every ceremony held about ${reach.episode.address} that you may read`, disabled: reach.episode.ceremonies === 0 },
    { value: "circle", label: "One of my circles", hint: "every ceremony held in the circle you choose", disabled: reach.circles.length === 0 },
    { value: "mine", label: `All my circles (${reach.mine})`, hint: "every ceremony of every circle you sit in", disabled: reach.mine === 0 },
  ]

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-300">
        What was said in the circles, asked from your desk. Reply to an answer to go further; your conversations stay with this episode, for you alone. Cite a ceremony an answer drew on to keep it with a card.
      </p>
      <MemoryConversationPanel
        ask={`${api}/memory${query}`}
        listBase={`${api}/memory/conversations`}
        listQuery=""
        extra={extra}
        layout="stack"
        classNames={DESK}
        linkTo={outside}
        outsideMark={<OutsideMark />}
        placeholder="Qu'est-ce qui a été dit du sanctuaire dans nos cercles ?"
        voice={{
          record: canRecord ? (append, busy) => <DeskRecord endpoint={`${api}/transcribe${query}`} disabled={busy} labels={{ record: "Record the question" }} onText={(t) => append(appendSaid("", t.text))} /> : undefined,
          hear: (text) => <DeskHear text={text} />,
        }}
        renderAfterAnswer={(t) => (t.answer ? <Translated text={t.answer} api={api} query={query} enabled /> : null)}
        renderSourceActions={(s) =>
          canCite && s.ceremony ? (
            <button type="button" onClick={() => onCite(`miadi-ceremony:${s.ceremony!.id}`)} className="miadi-press inline-flex min-h-8 items-center gap-1.5 rounded border border-slate-700 px-2 text-xs text-slate-300 hover:text-white">
              <Quote className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
              Cite this ceremony on the open card
            </button>
          ) : null
        }
        starter={
          <div className="space-y-2">
            <div role="radiogroup" aria-label="How far a new conversation reaches" className="space-y-1">
              {options.map((o) => (
                <label key={o.value} className={`flex items-start gap-2 text-sm ${o.disabled ? "text-slate-500" : "text-slate-200"}`}>
                  <input type="radio" name="memory-scope" value={o.value} checked={scope === o.value} disabled={o.disabled} onChange={() => setScope(o.value)} className="mt-1" />
                  <span>
                    {o.label}
                    <span className="block text-xs text-slate-400">{o.hint}</span>
                  </span>
                </label>
              ))}
            </div>
            {scope === "circle" && (
              <select
                aria-label="Which circle"
                value={circle}
                onChange={(e) => setCircle(e.target.value)}
                className="w-full min-w-0 rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200"
              >
                {reach.circles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name.slice(0, 60)} ({c.ceremonies})
                  </option>
                ))}
              </select>
            )}
          </div>
        }
      />
    </div>
  )
}
