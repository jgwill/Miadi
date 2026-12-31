"use client"

import { PlanListView } from "@miadi/plan-ui"
import { COLUMN_STYLE, PAGE_STYLE } from "@/app/repositories/shared"
import { planHost, planTransport } from "@/components/plans/host"

/** /plans: the plans agents presented on this host, with Miette's reading of each. */
export default function PlansPage() {
  return <main style={PAGE_STYLE}><div style={COLUMN_STYLE}><PlanListView transport={planTransport} host={planHost} /></div></main>
}
