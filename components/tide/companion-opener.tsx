"use client"

// "Open Mia for this episode": the cockpit's door to `tide companion open` (jgwill/Miadi#714).
//
// The opener is `@miadi/companion-ui`'s, shared with the episode room (jgwill/Miadi#737,
// jgwill/Miadi#781). Here no host knows the episode, so it asks for the number.

import { CompanionOpener as Opener, httpCompanionTransport, type CompanionPlan } from "@miadi/companion-ui"

const transport = httpCompanionTransport("/api/tide/companion")

function paneHref(p: CompanionPlan): string {
  const q = new URLSearchParams({ mux: "tmux", session: p.session ?? "" })
  const pane = p.run?.pane_id ?? p.pane?.pane_id
  if (pane) q.set("pane", pane)
  return `/tide?${q.toString()}`
}

export function CompanionOpener() {
  return <Opener transport={transport} paneHref={paneHref} style={{ margin: "10px 16px" }} />
}
