export interface DocsNavLink {
  href: string
  label: string
  badge?: string
  desc?: string
}

export interface DocsNavSection {
  id: "steering" | "miadi-agent" | "mighty-eagle"
  label: string
  glyph: string
  rootHref: string
  tagline: string
  accent: "amber" | "emerald"
  links: DocsNavLink[]
}

export const DOCS_SECTIONS: DocsNavSection[] = [
  {
    id: "steering",
    label: "The Seat",
    glyph: "🌿",
    rootHref: "/docs/mino-ritual",
    tagline: "relational software factory",
    accent: "emerald",
    links: [
      { href: "/docs/mino-ritual", label: "The Ritual", desc: "Four movements walked sunwise" },
      {
        href: "/docs/mino-ritual/wheel",
        label: "The Wheel",
        badge: "measured",
        desc: "The steering day as a state machine — 14 states, 24 events",
      },
      { href: "/docs/stcbot", label: "STC Steering", desc: "How a mention becomes keystrokes in a pane" },
    ],
  },
  {
    id: "miadi-agent",
    label: "Miadi-Agent",
    glyph: "◆",
    rootHref: "/docs/miadi-agent",
    tagline: "The runtime identity",
    accent: "amber",
    links: [
      { href: "/docs/miadi-agent", label: "Overview", desc: "Runtime boundary, ownership split, phase-1 contracts" },
      { href: "/docs/miadi-agent/navigator", label: "Navigator", badge: "UI", desc: "Domain context surface" },
      { href: "/docs/miadi-agent/tide", label: "Tide Cockpit", badge: "Live", desc: "Operator room for tide context" },
      { href: "/docs/miadi-agent/terminal-ios", label: "Terminal iOS", badge: "Mobile", desc: "xterm.js iOS compatibility" },
      { href: "/docs/miadi-agent/storyweaver", label: "Storyweaver", badge: "Kit", desc: "Narrative orchestration kit" },
    ],
  },
  {
    id: "mighty-eagle",
    label: "MightyEagle",
    glyph: "🦅",
    rootHref: "/docs/mighty-eagle",
    tagline: "The phase that made it real",
    accent: "emerald",
    links: [
      { href: "/docs/mighty-eagle", label: "The Phase", desc: "The herd, the arc, the open gates" },
      { href: "/docs/mighty-eagle/topology", label: "Topology", badge: "spec 01", desc: "Daemon install, unit, rollback" },
      { href: "/docs/mighty-eagle/ingress", label: "Ingress", badge: "spec 02", desc: "GitHub to daemon, signed and deduped" },
      { href: "/docs/mighty-eagle/tools", label: "Tool Surface", badge: "spec 03", desc: "Eight tools, two capability tiers" },
      { href: "/docs/mighty-eagle/delegation", label: "Delegation", badge: "spec 04", desc: "Receipted herd calls and routing" },
      { href: "/docs/mighty-eagle/yaupon", label: "Yaupon", badge: "spec 05", desc: "The Termux herd-mate on Ilex" },
      { href: "/docs/mighty-eagle/substrate", label: "Substrate", badge: "spec 06", desc: "Load-bearing packages and policies" },
      { href: "/docs/mighty-eagle/trail", label: "Issue Trail", desc: "The commits and issues of the phase" },
    ],
  },
]
