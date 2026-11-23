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
import { SettleName } from "../[id]/media"
import { itemAnchor, refWords } from "../[id]/nonlinear"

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
  // Test records of the entry door are not walks: their names are not for the confirmation pass.
  const visible = listRegistrations().filter((found) => {
    const r = rightsFor(rights, found.episodeFolder)
    return !found.record.test && (r.steward || r.reviewer)
  })
  const settles = (episodeFolder: string) => {
    const r = rightsFor(rights, episodeFolder)
    return r.person && (r.steward || r.reviewer)
  }
  const folderOf = new Map(visible.map((f) => [f.record.screenwalk, f.episodeFolder]))
  const recordOf = new Map(visible.map((f) => [f.record.screenwalk, f.record]))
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
        A model that questions a screenwalk without a transcript writes names as it hears them: “Jericho” for Jerry, “Miyatti” for Miadi. Each registration keeps the name heard and the name it most likely is. Here they are all, for one pass that settles them: settle each on its row, or open its registration to see where it is heard.
      </p>
      <form action="/screenwalks/names" method="get" role="search" style={{ alignItems: "center", display: "flex", gap: 8, margin: "0 0 10px" }}>
        {unsettledOnly && <input type="hidden" name="state" value="unconfirmed" />}
        <label style={{ flex: "1 1 auto", minWidth: 0 }}>
          <span className="sr-only">Search by the name heard or the likely name</span>
          <input
            name="q"
            defaultValue={q}
            placeholder="Search names"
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
        {rows.map(({ screenwalk, revision, name: n }) => {
          const record = recordOf.get(screenwalk)
          const first = n.where?.[0]
          return (
            <li key={`${screenwalk}-${n.id}`} className={ROW_CLASS} style={{ ...ROW, alignItems: "flex-start", display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0, padding: "6px 6px 6px 10px" }}>
              <span title={STATE_WORDS[n.state]} style={{ alignItems: "center", display: "inline-flex", flex: "0 0 auto", height: 34 }}>
                {n.state === "unconfirmed" ? <CircleDashed aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.faint }} /> : <CircleCheck aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />}
                <span className="sr-only">{STATE_WORDS[n.state]}</span>
              </span>
              <span style={{ display: "grid", flex: "1 1 200px", gap: 2, minWidth: 0, paddingTop: 6 }}>
                <span style={{ color: PALETTE.text, fontSize: 14, overflowWrap: "anywhere" }}>
                  “{n.heard}”<span style={{ color: PALETTE.textDim }}> heard; </span>
                  {n.confirmed ? `settled as ${n.confirmed.name}` : n.likely ? `likely ${n.likely}` : <span style={{ color: PALETTE.textDim }}>no likely name read</span>}
                </span>
                <span className="miadi-facts" style={FACTS}>
                  <span>{STATE_WORDS[n.state]}</span>
                  {n.where?.length ? <span>heard in {n.where.map((w) => refWords(w, record)).join(", ")}</span> : null}
                </span>
              </span>
              {settles(folderOf.get(screenwalk) ?? "") && n.state === "unconfirmed" && <SettleName id={screenwalk} revision={revision} name={n.id} heard={n.heard} likely={n.likely} />}
              <Link
                href={`${registrationHref(screenwalk)}${first && !["description"].includes(first) && first.includes("/") ? `#${itemAnchor(first)}` : "#names"}`}
                className="miadi-press"
                aria-label={`Open screenwalk-${screenwalk}, where “${n.heard}” is heard`}
                title={`screenwalk-${screenwalk}`}
                style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12, gap: 4, minHeight: 34, textDecoration: "none" }}
              >
                {screenwalk}
                <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              </Link>
            </li>
          )
        })}
      </ul>
    </RegistryShell>
  )
}
