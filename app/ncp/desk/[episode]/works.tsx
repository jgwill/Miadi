"use client"

// Scholarly works at the Author's Desk (Episode 560 PT4, academic writing):
// - SourcesPanel: the references the foundations' source ledgers hold, to
//   search, check against their registry and cite on the open card by doi: or isbn:.
// - References: the works the onstage scenes cite, as a reference list in APA
//   style, each checked against its registry; a work the registry does not
//   know is shown as such, never printed as if it were real.
// Ref: jgwill/Miadi#780.
import { useEffect, useState } from "react"

type Language = "fr" | "en"

export interface ResolvedWork {
  address: string
  registry: string | null
  found: boolean
  reference: string | null
  href: string
  note?: string
}

interface Source {
  foundation: string
  id: string
  title: string
  authors: string
  year: string | null
  address: string | null
  supports: string | null
  ledgerVerified: boolean | null
}

export const isWorkAddress = (address: string) => /^(doi|isbn):/i.test(address)
export const workHref = (address: string) =>
  /^doi:/i.test(address) ? `https://doi.org/${address.slice(4)}` : `https://openlibrary.org/isbn/${address.slice(5)}`

/** `*Title*` (italics in a reference built from a registry's record) as an <em>. */
function Reference({ text }: { text: string }) {
  const parts = text.split(/\*([^*]+)\*/)
  return <>{parts.map((p, i) => (i % 2 ? <em key={i}>{p}</em> : <span key={i}>{p}</span>))}</>
}

async function resolve(api: string, query: string, address: string, lang: Language, by?: string): Promise<ResolvedWork | { error: string }> {
  const sep = query ? "&" : "?"
  const r = await fetch(`${api}/works${query}${sep}address=${encodeURIComponent(address)}&lang=${lang}${by ? `&by=${encodeURIComponent(by)}` : ""}`, { cache: "no-store" })
  const body = await r.json().catch(() => ({}))
  return r.ok ? body : { error: body.message ?? `Refused (${r.status}).` }
}

function Checked({ work }: { work: ResolvedWork | { error: string } | "pending" }) {
  if (work === "pending") return <span className="text-slate-400">Checking…</span>
  if ("error" in work) return <span className="text-rose-300">{work.error}</span>
  if (!work.found) return <span className="text-amber-200">Not found: {work.note ?? "the registry does not know it"}. Check it before you print it.</span>
  return (
    <span className="text-emerald-200">
      Found at {work.registry}
      {work.note ? ` · ${work.note}` : ""}
    </span>
  )
}

export function SourcesPanel({ api, query, canCite, onCite }: { api: string; query: string; canCite: boolean; onCite: (address: string) => void }) {
  const [q, setQ] = useState("")
  const [data, setData] = useState<{ total: number; citable: number; matched: number; sources: Source[] } | null>(null)
  const [checked, setChecked] = useState<Record<string, ResolvedWork | { error: string } | "pending">>({})
  // The ledger names the author it expects, which picks the work when a registry holds several under one ISBN.
  async function check(address: string, by: string) {
    setChecked((c) => ({ ...c, [address]: "pending" }))
    const work = await resolve(api, query, address, "fr", by)
    setChecked((c) => ({ ...c, [address]: work }))
  }
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    const timer = setTimeout(() => {
      const sep = query ? "&" : "?"
      fetch(`${api}/sources${query}${q.trim() ? `${sep}q=${encodeURIComponent(q.trim())}` : ""}`, { cache: "no-store" })
        .then(async (r) => ({ ok: r.ok, body: await r.json().catch(() => ({})) }))
        .then(({ ok, body }) => live && (ok ? setData(body) : setError(body.message ?? "The sources could not be read.")))
        .catch(() => live && setError("The sources could not be read."))
    }, 250)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [api, query, q])

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-300">
        The scholarly works the foundations packets hold, from their source ledgers. Cite one on the open card by its DOI or ISBN; check it against its registry
        first, as the ledgers were written from memory and some are marked unverified.
      </p>
      <input
        aria-label="Search the sources"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Wilson, ceremony, oral tradition, 2008…"
        className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
      />
      {error && <p className="text-sm text-rose-300">{error}</p>}
      {data && (
        <p className="text-xs text-slate-400">
          {data.matched} of {data.total} sources{q.trim() ? " match" : ""}, {data.citable} citable by an identifier. Showing {data.sources.length}.
        </p>
      )}
      <ul className="space-y-2">
        {data?.sources.map((s) => (
          <li key={`${s.foundation}/${s.id}`} className="rounded border border-slate-800 bg-slate-900 p-2 text-sm">
            <p className="text-slate-100">
              {s.authors} {s.year ? `(${s.year})` : ""}. <em>{s.title}</em>
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              {s.foundation}
              {s.supports ? ` · ${s.supports}` : ""}
              {s.ledgerVerified === true ? " · the ledger marks it verified" : s.ledgerVerified === false ? " · the ledger marks it unverified" : ""}
            </p>
            {s.address ? (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                <a href={workHref(s.address)} target="_blank" rel="noreferrer" className="font-mono text-indigo-300 hover:underline">
                  {s.address}
                </a>
                <button
                  type="button"
                  onClick={() => check(s.address!, s.authors)}
                  className="min-h-8 rounded border border-slate-700 px-2 text-slate-300 hover:text-white"
                >
                  Check it
                </button>
                {canCite && (
                  <button type="button" onClick={() => onCite(s.address!)} className="min-h-8 rounded border border-slate-700 px-2 text-slate-300 hover:text-white">
                    Cite on the open card
                  </button>
                )}
                {checked[s.address] && <Checked work={checked[s.address]!} />}
              </div>
            ) : (
              <p className="mt-1 text-xs text-slate-500">No DOI or ISBN in the ledger: not citable here yet.</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function References({ api, query, addresses }: { api: string; query: string; addresses: string[] }) {
  const [lang, setLang] = useState<Language>("fr")
  const [works, setWorks] = useState<Record<string, ResolvedWork | { error: string }>>({})
  const key = addresses.join("|")

  useEffect(() => {
    let live = true
    setWorks({})
    for (const address of addresses) {
      resolve(api, query, address, lang).then((w) => live && setWorks((prior) => ({ ...prior, [address]: w })))
    }
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, query, key, lang])

  if (addresses.length === 0) return null
  const sortKey = (a: string) => {
    const w = works[a]
    return w && "reference" in w && w.reference ? w.reference.toLowerCase() : `~${a}`
  }
  return (
    <section className="mt-6 font-sans">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="text-xs uppercase tracking-widest text-slate-400">{lang === "fr" ? "Références" : "References"}</h3>
        <span className="text-xs text-slate-500">APA</span>
        {(["fr", "en"] as const).map((l) => (
          <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} className={`min-h-8 rounded border px-2 text-xs ${lang === l ? "border-indigo-500 text-white" : "border-slate-700 text-slate-300"}`}>
            {l}
          </button>
        ))}
      </div>
      <ol className="space-y-2 text-sm">
        {[...addresses].sort((a, b) => sortKey(a).localeCompare(sortKey(b))).map((address) => {
          const w = works[address]
          return (
            <li key={address} className="pl-6 -indent-6 font-serif text-slate-100">
              {w && "reference" in w && w.reference ? <Reference text={w.reference} /> : <span className="font-mono text-xs text-slate-300">{address}</span>}{" "}
              <a href={workHref(address)} target="_blank" rel="noreferrer" className="font-sans text-xs text-indigo-300 hover:underline">
                open
              </a>
              <span className="mt-0.5 block indent-0 font-sans text-xs">{w ? <Checked work={w} /> : <span className="text-slate-400">Checking…</span>}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
