export interface DocsNavLink {
  href: string
  label: string
  badge?: string
  desc?: string
}

export interface DocsNavSection {
  id: "steering" | "miadi-agent" | "mighty-eagle" | "asterion" | "chronicle" | "practice"
  label: string
  glyph: string
  rootHref: string
  /**
   * Extra path prefixes this section owns.
   *
   * The nav mounts on `rootHref` alone, so a link that lives outside that
   * subtree used to make the whole bar vanish on arrival — /docs/stcbot is
   * listed under The Seat and had no nav at all. A section says which other
   * roots belong to it rather than the matcher guessing.
   */
  also?: string[]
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
    also: ["/docs/stcbot"],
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
  {
    id: "asterion",
    label: "Asterion",
    glyph: "✶",
    rootHref: "/docs/asterion",
    tagline: "charts, events and threads, as copies",
    accent: "emerald",
    links: [
      { href: "/docs/asterion", label: "Overview", desc: "What Asterion is, where it lives, what feeds it" },
      { href: "/docs/asterion/coaia-narrative", label: "coaia-narrative", badge: "bridge", desc: "How a chart an agent writes reaches Asterion" },
      { href: "/docs/asterion/threads", label: "Threads", badge: "reading", desc: "What you follow from where it opened to where it resolved" },
    ],
  },
  {
    id: "chronicle",
    label: "The Chronicle",
    glyph: "🌀",
    rootHref: "/docs/chronicle-address",
    also: ["/docs/attention"],
    tagline: "episodic memory, addressed",
    accent: "emerald",
    links: [
      {
        href: "/docs/chronicle-address",
        label: "Addressing",
        badge: "v1.2",
        desc: "miadi-chronicle: — one reference, every door it opens",
      },
      {
        href: "/docs/attention",
        label: "Attention",
        badge: "loop",
        desc: "What needs a human, stored inside the episode",
      },
      { href: "/chronicle", label: "The Episodes", desc: "The chronicle itself" },
      { href: "/articles", label: "Articles", desc: "Prose that resolves chronicle references in place" },
    ],
  },
  {
    id: "practice",
    label: "Film-Media",
    glyph: "🎬",
    rootHref: "/docs/capture",
    also: ["/docs/voice", "/docs/webweave"],
    tagline: "knowledge practice",
    accent: "amber",
    links: [
      { href: "/docs/capture", label: "Capture", badge: "family", desc: "A take, durable before it belongs to anything" },
      { href: "/docs/voice", label: "Voice", badge: "layer", desc: "Speaking out loud, with the way back declared" },
      { href: "/docs/webweave", label: "Webweave", desc: "The terminal↔Simplenote bridge" },
    ],
  },
]
