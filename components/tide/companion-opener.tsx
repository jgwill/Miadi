"use client"

// The cockpit's companions (jgwill/Miadi#714, jgwill/Miadi#817).
//
// The header carries one glyph per agent that holds a companion seat (🧠 for Mia),
// read from /api/factory/agents. Pressing it shows that agent's opener under the
// header; pressing it again hides it, so the opener takes no room until wanted
// (review a425d070). The opener is `@miadi/companion-ui`'s, shared with the episode
// room (jgwill/Miadi#737, jgwill/Miadi#781). Here no host knows the episode, so it
// asks for the number, and with its plan come the episode's ceremonies to choose from
// (jgwill/Miadi#1197). Every seat tide opens is offered, the pressed agent's first.

import { useEffect, useState } from "react"
import { COMPANION_SEATS, CompanionGlyphBar, CompanionOpener as Opener, httpCompanionTransport, type CompanionAgent } from "@miadi/companion-ui"
import { companionPaneHref, placesOfEpisode } from "@/lib/companion-places"
import { useSessionModels } from "./use-session-models"

const transport = httpCompanionTransport("/api/tide/companion")

/** The factory's agents, once per page. A failed read leaves Mia, the seat tide has always opened. */
export function useFactoryAgents(): CompanionAgent[] {
  const [agents, setAgents] = useState<CompanionAgent[]>([{ key: "mia", name: "Mia", glyph: "🧠", seat: true }])
  useEffect(() => {
    let live = true
    fetch("/api/factory/agents", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (live && Array.isArray(d?.agents) && d.agents.length > 0) setAgents(d.agents as CompanionAgent[])
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])
  return agents
}

export function CompanionGlyphs({ agents, open, onToggle }: { agents: CompanionAgent[]; open: string | null; onToggle: (key: string) => void }) {
  return <CompanionGlyphBar agents={agents} open={open} onToggle={onToggle} />
}

export function CompanionOpener({ seat }: { seat: string }) {
  const models = useSessionModels()
  // The models a session starts on, and with them Code Mode (jgwill/Miadi#1082).
  return <Opener key={seat} transport={transport} places={placesOfEpisode} seats={[seat, ...COMPANION_SEATS.filter((s) => s !== seat)]} paneHref={companionPaneHref} models={models} style={{ margin: "10px 16px" }} />
}
