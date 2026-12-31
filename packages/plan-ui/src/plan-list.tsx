"use client"

/** The plans kept on a host, with Miette's reading of each. Those that wait for an answer come first. */

import { useCallback, useState } from "react"
import { ChevronRight, CircleCheck, CircleDashed, ClipboardCheck, LogOut, MessageCircleWarning, RefreshCw } from "lucide-react"
import type { RoomLine } from "@miadi/plan-insight/reading"
import { HostProvider, useHost, type PlanUiHost } from "./host.js"
import { Facts, glyph, HostLink, IconAction, plural, recommendationWords, stamp, StateLine } from "./pieces.js"
import { PALETTE } from "./tokens.js"
import type { PlanRoomTransport } from "./transport.js"
import { useEvery } from "./use-plan-room.js"

export function PlanListView({ transport, host = {} }: { transport: PlanRoomTransport; host?: PlanUiHost }) {
  const [plans, setPlans] = useState<RoomLine[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(async () => {
    try {
      setPlans((await transport.list?.()) ?? [])
      setError(null)
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "The plans could not be read.")
    }
  }, [transport])
  useEvery(load, 15_000)

  const waiting = plans?.filter(needsYou) ?? []
  const rest = plans?.filter((p) => !needsYou(p)) ?? []
  return (
    <HostProvider value={host}>
      <div className="plan-ui plan-ui-list">
        <header style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {glyph(ClipboardCheck, PALETTE.textDim, 20)}
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 21, fontWeight: 800 }}>Plans</h1>
            <p style={{ margin: "2px 0 0", fontSize: 14, color: PALETTE.textDim }}>What an agent proposes, what Miette makes of it, and your answer.</p>
          </div>
          <IconAction icon={RefreshCw} label="Read the plans again" onClick={() => void load()} />
        </header>
        {error && <StateLine state="failed">{error}</StateLine>}
        {!plans && !error && <StateLine state="reading">Reading the plans…</StateLine>}
        {plans && (
          <>
            <Lines title="Waiting for your answer" plans={waiting} empty="No plan waits for an answer now." />
            {rest.length > 0 && <Lines title="Earlier" plans={rest} />}
          </>
        )}
      </div>
    </HostProvider>
  )
}

/** Its dialog is open, or its agent stopped on another question. */
const needsYou = (p: RoomLine) => p.waits || p.planner_doing === "asks"

/** What became of a plan, as the glyph that leads its row and the words beside it. Gold is the one that waits. */
const became = (p: RoomLine) =>
  p.waits ? ([CircleDashed, PALETTE.accent, null] as const)
    : p.planner_doing === "asks" ? ([MessageCircleWarning, PALETTE.accent, p.answered && p.answered !== "change" ? "approved, and its agent asks you something" : "its agent asks you something"] as const)
    : p.answered === "change" ? ([CircleCheck, PALETTE.textDim, "changes sent"] as const)
    : p.answered ? ([CircleCheck, PALETTE.textDim, "approved"] as const)
    : p.planner_live ? ([CircleDashed, PALETTE.textDim, "not answered here, its session runs"] as const)
    : ([LogOut, PALETTE.faint, "its session is closed"] as const)

function Lines({ title, plans, empty }: { title: string; plans: RoomLine[]; empty?: string }) {
  const { hrefs } = useHost()
  return (
    <section aria-label={title} style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      <h2 style={{ margin: "6px 0 0", fontSize: 14, fontWeight: 700, color: PALETTE.textDim }}>{title}{plans.length ? ` (${plans.length})` : ""}</h2>
      {!plans.length && empty && <StateLine state="none">{empty}</StateLine>}
      {plans.map((p) => {
        const [icon, color, words] = became(p)
        const href = hrefs?.room?.(p.id)
        const style = { display: "flex", alignItems: "center", gap: 11, minHeight: 56, padding: "8px 12px", borderRadius: 10, border: `1px solid ${needsYou(p) ? PALETTE.accent : PALETTE.borderMid}`, color: PALETTE.text, textDecoration: "none", minWidth: 0 }
        const inside = (
          <>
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
            {href && glyph(ChevronRight, needsYou(p) ? PALETTE.accent : PALETTE.textDim)}
          </>
        )
        return href ? <HostLink key={p.id} href={href} className="plan-ui-row plan-ui-press" style={style}>{inside}</HostLink> : <div key={p.id} className="plan-ui-row" style={style}>{inside}</div>
      })}
    </section>
  )
}
