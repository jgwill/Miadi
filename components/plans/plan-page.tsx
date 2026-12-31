"use client"

import { PlanRoomView } from "@miadi/plan-ui"
import { PAGE_STYLE } from "@/app/repositories/shared"
import { planHost, planTransport } from "@/components/plans/host"

/** The site's content box scrolls nothing itself, and as an overflow container it would stop the plan from staying beside the reading. */
const CSS = "@media (min-width: 1080px) { #main-content:has(.plan-ui-room) { overflow: visible; } }"

export function PlanPage({ id }: { id: string }) {
  return <main style={PAGE_STYLE}><style>{CSS}</style><PlanRoomView id={id} transport={planTransport} host={planHost} /></main>
}
