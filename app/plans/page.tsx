"use client"

/** /plans: the plans agents presented on this host, with Miette's reading of each. Those that wait for an answer come first. */

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ChevronRight, CircleCheck, CircleDashed, CircleDot, CircleSlash, ClipboardCheck, PencilLine, RefreshCw } from "lucide-react"
import { PALETTE } from "@/app/chronicle/lib/theme"
import { ROW_CLASS } from "@/app/chronicle/components/Reference"
import { COLUMN_STYLE, PAGE_STYLE, readApi } from "@/app/repositories/shared"
import { FAILED, glyph, IconAction, plural } from "@/components/research/pieces"
import { Facts, stamp } from "@/components/plans/facts"
import { recommendationWords } from "@/components/plans/reading-glyph"
import type { RoomLine } from "@/lib/plan-room-server"

export default function PlansPage() {
  const [plans, setPlans] = useState<RoomLine[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(async () => {
    const r = await readApi<{ plans: RoomLine[] }>("/api/plans")
    if (r.body?.plans) { setPlans(r.body.plans); setError(null) } else setError(r.denied ? "Your sign-in does not reach the plans of this host. An admin can open them for you." : r.error ?? "The plans could not be read.")
  }, [])
  useEffect(() => {
    void load()
    const t = setInterval(() => { if (!document.hidden) void load() }, 15_000)
    return () => clearInterval(t)
  }, [load])

  const waiting = plans?.filter((p) => p.waits) ?? []
  const rest = plans?.filter((p) => !p.waits) ?? []
  return (
    <main style={PAGE_STYLE}>
      <div style={COLUMN_STYLE}>
        <header style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {glyph(ClipboardCheck, PALETTE.textDim, 20)}
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 21, fontWeight: 800 }}>Plans</h1>
            <p style={{ margin: "2px 0 0", fontSize: 14, color: PALETTE.textDim }}>What an agent proposes, what Miette makes of it, and your answer.</p>
          </div>
          <IconAction icon={RefreshCw} label="Read the plans again" onClick={() => void load()} />
        </header>
        {error && <p role="alert" style={{ margin: 0, color: FAILED, fontSize: 14 }}>{error}</p>}
        {!plans && !error && <p style={{ margin: 0, color: PALETTE.faint, fontSize: 14 }}>Reading the plans…</p>}
        {plans && (
          <>
            <PlanList title="Waiting for your answer" plans={waiting} empty="No plan waits for an answer now." />
            {rest.length > 0 && <PlanList title="Earlier" plans={rest} />}
          </>
        )}
      </div>
    </main>
  )
}

/** What became of a plan, as the glyph that leads its row and the words beside it. Gold is the one that waits. */
const became = (p: RoomLine) =>
  p.waits ? ([CircleDashed, PALETTE.accent, null] as const)
    : p.answered === "change" ? ([PencilLine, PALETTE.textDim, "changes sent"] as const)
    : p.answered ? ([CircleCheck, PALETTE.textDim, "approved"] as const)
    : p.planner_live ? ([CircleDot, "#6cc28a", "its session runs"] as const)
    : ([CircleSlash, PALETTE.faint, p.mission ? null : "its session is closed"] as const)

function PlanList({ title, plans, empty }: { title: string; plans: RoomLine[]; empty?: string }) {
  return (
    <section aria-label={title} style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      <h2 style={{ margin: "6px 0 0", fontSize: 14, fontWeight: 700, color: PALETTE.textDim }}>{title}{plans.length ? ` (${plans.length})` : ""}</h2>
      {!plans.length && empty && <p style={{ margin: 0, fontSize: 14, color: PALETTE.faint }}>{empty}</p>}
      {plans.map((p) => { const [icon, color, words] = became(p); return (
        <Link key={p.id} href={`/plans/${encodeURIComponent(p.id)}`} className={`${ROW_CLASS} miadi-press`} style={{ display: "flex", alignItems: "center", gap: 11, minHeight: 56, padding: "8px 12px", borderRadius: 10, border: `1px solid ${p.waits ? PALETTE.accent : PALETTE.borderMid}`, color: PALETTE.text, textDecoration: "none", minWidth: 0 }}>
          {glyph(icon, color, 18)}
          <span style={{ flex: "1 1 auto", minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 15, lineHeight: 1.35, overflowWrap: "anywhere" }}>{p.title}</span>
            <Facts style={{ marginTop: 2, fontSize: 12 }}>
              <span>{p.read_at ? `${recommendationWords(p.recommendation)}${p.changes ? `, ${plural(p.changes, "change")}` : ""}` : p.seat_live ? "Miette is reading it" : "not read"}</span>
              {p.presented_at && <span>{stamp(p.presented_at)}</span>}
              {words && <span>{words}</span>}
              {p.mission && <span>a mission's prompt</span>}
            </Facts>
          </span>
          {glyph(ChevronRight, p.waits ? PALETTE.accent : PALETTE.textDim)}
        </Link>
      ) })}
    </section>
  )
}
