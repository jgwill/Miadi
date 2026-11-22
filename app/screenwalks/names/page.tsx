import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowLeft, ArrowUpRight, CircleCheck, CircleDashed, Ear, Inbox, List, Search } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { currentIdentity } from "@/lib/session"
import { globalRights, listRegistrations, namesAcross, rightsFor } from "@/lib/screenwalk-registry"
import { BODY, FACTS, ICON, registrationHref, RegistryShell, ROW, ROW_CLASS } from "../components"

export const metadata: Metadata = { title: pageTitle("Names as heard") }
export const dynamic = "force-dynamic"

const PILL = (on: boolean) => ({
  alignItems: "center",
  border: `1px solid ${on ? PALETTE.accent : PALETTE.border}`,
  borderRadius: 999,
  color: PALETTE.text,
  display: "inline-flex",
  fontSize: 13,
  gap: 6,
  minHeight: 34,
  padding: "2px 12px",
  textDecoration: "none",
})
const STATE_WORDS = { unconfirmed: "not settled", confirmed: "likely name confirmed", corrected: "corrected", "as-heard": "the name as heard is right" } as const

/**
 * Every name a screenwalk's questioning heard, across the registry, with the name it most likely is, for one
 * confirmation pass. Searchable by the name heard, the likely name or the settled one. Settling happens on each
 * registration's page. jgwill/Miadi#1016.
 */
export default async function NamesAsHeardPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; state?: string | string[] }> }) {
  const query = await searchParams
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : ""
  const unsettledOnly = query.state === "unconfirmed"
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref("/screenwalks/names"))
  const rights = await globalRights(identity)
  const visible = listRegistrations().filter((found) => {
    const r = rightsFor(rights, found.episodeFolder)
    return r.steward || r.reviewer
  })
  const all = namesAcross(visible)
  const rows = namesAcross(visible, { ...(q ? { q } : {}), ...(unsettledOnly ? { state: "unconfirmed" as const } : {}) })
  const href = (unsettled: boolean) => {
    const params = [unsettled ? "state=unconfirmed" : "", q ? `q=${encodeURIComponent(q)}` : ""].filter(Boolean).join("&")
    return `/screenwalks/names${params ? `?${params}` : ""}`
  }
  const matching = q ? namesAcross(visible, { q }) : all

  return (
    <RegistryShell>
      <p style={{ margin: "0 0 12px" }}>
        <Link href="/screenwalks" className="miadi-press" aria-label="Back to every screenwalk" style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 34, textDecoration: "none" }}>
          <ArrowLeft aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          Screenwalks
        </Link>
      </p>
      <h1 style={{ alignItems: "center", color: PALETTE.text, display: "flex", fontSize: 22, gap: 10, margin: "0 0 6px" }}>
        <Ear aria-hidden size={22} strokeWidth={1.8} style={ICON} />
        Names as heard
      </h1>
      <p style={{ ...BODY, fontSize: 15, margin: "0 0 12px" }}>
        A model that questions a screenwalk without a transcript writes names as it hears them: “Jericho” for Jerry, “Miyatti” for Miadi. Each registration keeps the name heard and the name it most likely is. Here they are all, for one pass that settles them; each is settled on its registration&apos;s page.
      </p>
      <form action="/screenwalks/names" method="get" role="search" style={{ alignItems: "center", display: "flex", gap: 8, margin: "0 0 10px" }}>
        {unsettledOnly && <input type="hidden" name="state" value="unconfirmed" />}
        <label style={{ flex: "1 1 auto", minWidth: 0 }}>
          <span className="sr-only">Search by the name heard or the likely name</span>
          <input
            name="q"
            defaultValue={q}
            placeholder="Search by the name heard or the likely name"
            style={{ backgroundColor: "transparent", border: `1px solid ${PALETTE.muted2}`, borderRadius: 8, boxSizing: "border-box", color: PALETTE.text, fontSize: 14, minHeight: 40, padding: "6px 10px", width: "100%" }}
          />
        </label>
        <button type="submit" className="miadi-press" style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 8, color: PALETTE.text, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 40, outlineColor: PALETTE.accent, padding: "6px 12px" }}>
          <Search aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          Search
        </button>
      </form>
      <nav aria-label="Show names by state" style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "0 0 16px" }}>
        <Link href={href(false)} className="miadi-press" aria-current={!unsettledOnly ? "page" : undefined} style={PILL(!unsettledOnly)}>
          <List aria-hidden size={14} strokeWidth={1.9} style={ICON} />
          Every name <span style={{ color: PALETTE.textDim, fontFamily: FONT_MONO }}>{matching.length}</span>
        </Link>
        <Link href={href(true)} className="miadi-press" aria-current={unsettledOnly ? "page" : undefined} style={PILL(unsettledOnly)}>
          <CircleDashed aria-hidden size={14} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.faint }} />
          Not settled <span style={{ color: PALETTE.textDim, fontFamily: FONT_MONO }}>{matching.filter((x) => x.name.state === "unconfirmed").length}</span>
        </Link>
      </nav>
      {!rows.length && (
        <p style={{ ...BODY, alignItems: "center", display: "flex", gap: 8 }}>
          <Inbox aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          {all.length ? "No name matches." : "No registration holds a name as heard yet."}
        </p>
      )}
      <ul style={{ display: "grid", gap: 8, gridTemplateColumns: "minmax(0, 1fr)", listStyle: "none", margin: 0, padding: 0 }}>
        {rows.map(({ screenwalk, name: n }) => (
          <li key={`${screenwalk}-${n.id}`} style={{ minWidth: 0 }}>
            <Link
              href={`${registrationHref(screenwalk)}#names`}
              className={`miadi-press ${ROW_CLASS}`}
              style={{ ...ROW, alignItems: "flex-start", color: PALETTE.text, flexDirection: "column", gap: 4, padding: "8px 10px", textDecoration: "none", width: "100%" }}
            >
              <span style={{ alignItems: "center", display: "flex", gap: 8, minWidth: 0, width: "100%" }}>
                <span title={STATE_WORDS[n.state]} style={{ display: "inline-flex", flex: "0 0 auto" }}>
                  {n.state === "unconfirmed" ? <CircleDashed aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.faint }} /> : <CircleCheck aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />}
                  <span className="sr-only">{STATE_WORDS[n.state]}</span>
                </span>
                <span style={{ flex: "1 1 auto", fontSize: 14, minWidth: 0, overflowWrap: "anywhere" }}>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 13 }}>“{n.heard}”</span>
                  <span style={{ color: PALETTE.textDim }}> heard; </span>
                  {n.confirmed ? `settled as ${n.confirmed.name}` : n.likely ? `likely ${n.likely}` : <span style={{ color: PALETTE.textDim }}>likely name unknown</span>}
                </span>
                <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
              </span>
              <span className="miadi-facts" style={FACTS}>
                <span style={{ color: PALETTE.accent }}>screenwalk-{screenwalk}</span>
                <span>{STATE_WORDS[n.state]}</span>
                {n.where?.length ? <span>heard in {n.where.join(", ")}</span> : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </RegistryShell>
  )
}
