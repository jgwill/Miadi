"use client"

// "Ask the circle's memory" at the Author's Desk: the talking circle's memory
// (jgwill/Miadi#690), reached from the desk's episode, one circle, or all the
// author's circles. The answer is material to read; a ceremony it drew on can
// be cited on the open card by its address. Nothing else is kept. Record puts
// a spoken question in the box and Hear reads the answer. Ref: jgwill/Miadi#780,
// jgwill/Miadi#884.
import { useEffect, useState } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { Translated } from "./translated"
import { DeskHear, DeskRecord } from "./desk-voice"
import { appendSaid } from "@/components/voice/voice"
import { OutsideMark, useOutside } from "@/components/writing-host"

type Scope = "episode" | "circle" | "mine"

interface Reach {
  episode: { address: string; ceremonies: number }
  circles: { id: string; name: string; ceremonies: number }[]
  mine: number
}

interface Answer {
  mode: string
  answer: string | null
  note: string | null
  reached: number
  sources: { id: string; speaker: string; speaker_kind: string | null; content: string; created_at: string | null; ceremony: { id: string; title: string; timestamp: string } | null }[]
}

/** A projected turn reads "[direction] title\ndescription\n\nprose"; show what was said. */
const said = (content: string) => content.replace(/^\[[a-z]+\]\s[^\n]*\n/, "").trim()

export function MemoryPanel({ api, query, canCite, onCite, canRecord = false }: { api: string; query: string; canCite: boolean; onCite: (address: string) => void; canRecord?: boolean }) {
  const outside = useOutside()
  const [reach, setReach] = useState<Reach | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const [scope, setScope] = useState<Scope>("mine")
  const [circle, setCircle] = useState("")
  const [question, setQuestion] = useState("")
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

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

  async function ask() {
    setBusy(true)
    setError(null)
    try {
      const r = await fetch(`${api}/memory${query}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question, scope, ...(scope === "circle" ? { circle } : {}) }),
      })
      const body = await r.json().catch(() => ({}))
      if (!r.ok) {
        setError(body.message ?? body.error ?? `Refused (${r.status}).`)
        return
      }
      setAnswer(body)
    } finally {
      setBusy(false)
    }
  }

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
        What was said in the circles, asked from your desk. The answer is material to read; cite a ceremony it drew on to keep it with a card.
      </p>
      <div role="radiogroup" aria-label="How far the memory reaches" className="space-y-1">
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
      <textarea
        aria-label="Question for the circle's memory"
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        rows={3}
        maxLength={2000}
        placeholder="Qu'est-ce qui a été dit du sanctuaire dans nos cercles ?"
        className="w-full rounded border border-slate-700 bg-slate-900 p-2 text-sm text-slate-100"
      />
      <div className="flex flex-wrap items-start gap-2">
        {canRecord && <DeskRecord endpoint={`${api}/transcribe${query}`} disabled={busy} labels={{ record: "Record the question" }} onText={(t) => setQuestion((prior) => appendSaid(prior, t.text))} />}
        <button
          type="button"
          onClick={ask}
          disabled={busy || !question.trim() || (scope === "circle" && !circle)}
          className="min-h-10 rounded bg-indigo-600 px-3 py-1.5 text-sm text-white disabled:opacity-60"
        >
          {busy ? "Asking…" : "Ask the circle's memory"}
        </button>
      </div>
      {error && <p className="text-sm text-rose-300">{error}</p>}
      {answer && (
        <div className="space-y-2 rounded border border-slate-800 bg-slate-950 p-3">
          <p className="text-xs text-slate-400">
            Reached {answer.reached} ceremon{answer.reached === 1 ? "y" : "ies"} · {answer.mode}
          </p>
          {answer.answer ? (
            <>
              {/* The memory answers in markdown, as the ceremony's own panel renders it. */}
              <div className="space-y-2 text-sm text-slate-100 [&_li]:ml-4 [&_ol]:list-decimal [&_ul]:list-disc [&_strong]:text-white">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{answer.answer}</ReactMarkdown>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <DeskHear text={answer.answer} />
              </div>
              <Translated text={answer.answer} api={api} query={query} enabled />
            </>
          ) : (
            <p className="text-sm text-slate-300">{answer.note ?? "The memory has nothing to say about that yet."}</p>
          )}
          {answer.sources.length > 0 && (
            <ul className="space-y-2">
              {answer.sources.map((s) => (
                <li key={s.id} className="rounded border border-slate-800 p-2 text-xs">
                  <p className="text-slate-400">
                    {s.speaker || "the wheel"}
                    {s.speaker_kind ? ` (${s.speaker_kind})` : ""}
                    {s.created_at ? ` · ${new Date(s.created_at).toLocaleString()}` : ""}
                  </p>
                  <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-sm text-slate-200">{said(s.content)}</p>
                  {s.ceremony && (
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <a href={outside(`/ceremony/${encodeURIComponent(s.ceremony.id)}`)} target="_blank" rel="noreferrer" className="text-indigo-300 hover:underline">
                        {s.ceremony.title}
                        <OutsideMark />
                      </a>
                      {canCite && (
                        <button type="button" onClick={() => onCite(`miadi-ceremony:${s.ceremony!.id}`)} className="min-h-8 rounded border border-slate-700 px-2 text-slate-300 hover:text-white">
                          Cite this ceremony on the open card
                        </button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
