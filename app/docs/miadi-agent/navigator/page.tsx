'use client'

import { useState } from 'react'
import Link from 'next/link'
import { MultiverseWheel, UniversePanel, TerminalSwarm } from './_wheel'
import { HnavigWidget, FauxTerminal, DesktopStage } from './_widget'
import { SessionsPanel, ApprovalQueue, TelegramFlow } from './_sessions'
import { ReflectionsView } from './_reflections'
import { UNIVERSES, type Session } from './_data'
import { MermaidRenderer } from '@/components/mermaid-renderer'

// ── Diagrams (mermaid) ───────────────────────────────────────────────────

const DIAGRAM_NAVIGATOR_SPATIAL =`
flowchart LR
  subgraph Desktop["Workstation desktop"]
    W["Discreet widget<br/>~168x28 px"]
    M["Multiverse view<br/>(expanded)"]
    T1["Terminal panes<br/>~120 tmux panes"]
  end
  Phone["Phone /<br/>Telegram bot"]
  W -. "hover · peek" .-> M
  W -- "click · pin" --> M
  M -- "drill into universe" --> T1
  W -- "named-session pulse" --> T1
  Phone == "/attach name · signed URL" ==> T1
  classDef rest fill:#242424,stroke:#404040,color:#f9f9f9
  classDef accent fill:#2a2a2a,stroke:#d4a843,color:#f9f9f9
  class W,M,T1 rest
  class Phone accent
`

const DIAGRAM_SESSION_HANDLE = `
sequenceDiagram
  autonumber
  participant L as Laptop pane
  participant H as Hermes daemon<br/>(~/.hermes/hermes.sock)
  participant S as Named session<br/>"miadi-spec-sprint"
  participant P as Phone (Telegram + ttyd)
  L->>H: new -s miadi-spec-sprint
  H->>S: spawn tmux session + claude-code
  L->>H: attach miadi-spec-sprint
  H-->>L: live byte stream
  Note over L,S: laptop closes — session keeps running
  P->>H: /attach miadi-spec-sprint
  H-->>P: signed URL (HMAC, ro|rw, ttl)
  P->>H: ttyd over signed URL
  H-->>P: same live byte stream
  Note over L,P: keystroke on phone — desktop reattach sees same char
  L->>H: attach miadi-spec-sprint
  H-->>L: joins mid-stream (no replay needed)
`

const DIAGRAM_TELEGRAM_HANDSHAKE = `
sequenceDiagram
  autonumber
  participant U as User (phone)
  participant TG as Telegram bot<br/>@hermes_nav_bot
  participant D as Hermes daemon
  participant DB as ~/.hermes/sessions.db
  participant TY as ttyd auth proxy
  participant TM as tmux session
  U->>TG: /attach miadi-spec-sprint
  TG->>D: resolve name + check ACL
  D->>DB: lookup session row
  DB-->>D: tmux_target + scope policy
  D->>TG: signed URL {name,expiry,scope=rw}
  TG-->>U: tap to open
  U->>TY: WebSocket + signed URL
  TY->>TY: verify HMAC + expiry
  TY->>TM: attach -t miadi-spec-sprint
  TM-->>TY: live byte stream
  TY-->>U: pty over WebSocket
  Note over U,TM: same byte stream the desktop pane sees
`


const NAV = [
  { id: "overview",   num: "00", label: "Overview",             section: "Concept" },
  { id: "discreet",   num: "01", label: "Discreet widget",      section: "Surfaces" },
  { id: "multiverse", num: "02", label: "Multiverse view",      section: "Surfaces" },
  { id: "sessions",   num: "03", label: "Named sessions",       section: "Surfaces" },
  { id: "approval",   num: "04", label: "Approval queue",       section: "Surfaces" },
  { id: "telegram",   num: "05", label: "Telegram continuity",  section: "Surfaces" },
  { id: "swarm",      num: "06", label: "120-terminal swarm",   section: "Scale" },
  { id: "reflect",    num: "07", label: "Reflections",          section: "Dialogue" },
] as const

type SectionId = typeof NAV[number]["id"]

export default function NavigatorPage() {
  const [section, setSection] = useState<SectionId>("overview")
  const [selectedU, setSelectedU] = useState("miadi")
  const [peeking, setPeeking] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const onResume = (_s: Session) => setSection("telegram")

  const grouped = NAV.reduce<Record<string, typeof NAV[number][]>>((acc, n) => {
    (acc[n.section] = acc[n.section] || []).push(n)
    return acc
  }, {})

  const currentNav = NAV.find(n => n.id === section)

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 font-sans">
      {/* Mobile header */}
      <header className="lg:hidden sticky top-0 z-50 bg-neutral-950/95 backdrop-blur-sm border-b border-neutral-800">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/docs/miadi-agent" className="text-neutral-400 hover:text-neutral-200 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: "conic-gradient(from 225deg, #FFD700 0 25%, #DC143C 25% 50%, #5a5a80 50% 75%, #E8E8E8 75% 100%)" }} />
            <span className="font-mono text-sm font-semibold">Navigator</span>
          </div>
          <button 
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            className="p-1 text-neutral-400 hover:text-neutral-200 transition-colors"
            aria-label="Toggle navigation"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              {mobileNavOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
        
        {/* Mobile section indicator */}
        <div className="px-4 pb-3 flex items-center gap-2">
          <span className="font-mono text-xs text-neutral-500">{currentNav?.num}</span>
          <span className="text-sm text-amber-400">{currentNav?.label}</span>
        </div>
        
        {/* Mobile nav dropdown */}
        {mobileNavOpen && (
          <div className="absolute top-full left-0 right-0 bg-neutral-900 border-b border-neutral-800 max-h-[60vh] overflow-y-auto">
            {Object.entries(grouped).map(([sect, items]) => (
              <div key={sect} className="border-b border-neutral-800 last:border-0">
                <div className="px-4 py-2 text-[10px] font-mono tracking-widest uppercase text-neutral-500 bg-neutral-900/50">
                  {sect}
                </div>
                {items.map(n => (
                  <button
                    key={n.id}
                    onClick={() => { setSection(n.id); setMobileNavOpen(false) }}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                      section === n.id 
                        ? "bg-amber-500/10 text-amber-400" 
                        : "text-neutral-200 active:bg-neutral-800"
                    }`}
                  >
                    <span className={`font-mono text-xs w-5 ${section === n.id ? "text-amber-400" : "text-neutral-500"}`}>
                      {n.num}
                    </span>
                    <span className="text-sm">{n.label}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </header>

      <div className="lg:grid lg:grid-cols-[260px_1fr]">
        {/* Desktop sidebar */}
        <aside className="hidden lg:block border-r border-neutral-800 sticky top-0 h-screen overflow-y-auto bg-neutral-950 p-6">
          <div className="pb-4 border-b border-neutral-800 mb-4">
            <div className="flex items-center gap-2 font-mono text-base tracking-wide mb-1">
              <span className="w-3.5 h-3.5 rounded-full flex-shrink-0" style={{ background: "conic-gradient(from 225deg, #FFD700 0 25%, #DC143C 25% 50%, #5a5a80 50% 75%, #E8E8E8 75% 100%)" }} />
              Hermes Navigator
            </div>
            <div className="font-mono text-[11px] text-neutral-500">/docs/miadi-agent/navigator</div>
          </div>

          {Object.entries(grouped).map(([sect, items]) => (
            <div key={sect}>
              <div className="text-[10px] font-mono tracking-widest uppercase text-neutral-500 mt-4 mb-1.5">{sect}</div>
              {items.map(n => (
                <button
                  key={n.id}
                  onClick={() => setSection(n.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 -mx-2.5 rounded-md text-left text-sm transition-colors ${
                    section === n.id 
                      ? "bg-amber-500/10 text-amber-400" 
                      : "text-neutral-100 hover:bg-neutral-800/50"
                  }`}
                >
                  <span className={`font-mono text-[11px] w-4 ${section === n.id ? "text-amber-400" : "text-neutral-500"}`}>
                    {n.num}
                  </span>
                  <span>{n.label}</span>
                </button>
              ))}
            </div>
          ))}

          <div className="mt-6 pt-4 border-t border-neutral-800">
            <Link href="/docs/miadi-agent" className="font-mono text-[11px] text-neutral-500 hover:text-neutral-300 transition-colors">
              ← miadi-agent
            </Link>
          </div>
        </aside>

        {/* Main content */}
        <main className="px-4 py-6 md:px-8 md:py-10 lg:px-14 lg:py-12 max-w-4xl">
          {section === "overview"   && <OverviewSection selectedU={selectedU} setSelectedU={setSelectedU} />}
          {section === "discreet"   && <DiscreetSection selectedU={selectedU} peeking={peeking} setPeeking={setPeeking} />}
          {section === "multiverse" && <MultiverseSection selectedU={selectedU} setSelectedU={setSelectedU} />}
          {section === "sessions"   && <SessionsSection onResume={onResume} />}
          {section === "approval"   && <ApprovalSection />}
          {section === "telegram"   && <TelegramSection />}
          {section === "swarm"      && <SwarmSection />}
          {section === "reflect"    && <ReflectSection />}
        </main>
      </div>
    </div>
  )
}

// ── Shared Components ─────────────────────────────────────────────────────

function Crumb({ path }: { path: string }) {
  return <div className="hidden md:block font-mono text-xs text-neutral-500 mb-3">{path}</div>
}

function Eyebrow({ text }: { text: string }) {
  return <div className="font-mono text-[11px] tracking-widest uppercase text-amber-400 mb-1">{text}</div>
}

function H1({ children }: { children: React.ReactNode }) {
  return <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold leading-tight mb-2 text-balance">{children}</h1>
}

function Lede({ children }: { children: React.ReactNode }) {
  return <p className="text-base md:text-lg text-neutral-400 leading-relaxed max-w-3xl mb-7">{children}</p>
}

function DemoBox({ label, children, flush }: { label: string; children: React.ReactNode; flush?: boolean }) {
  return (
    <div className="my-6 border border-neutral-800 rounded-xl bg-neutral-900 overflow-hidden">
      <div className="flex items-center gap-2.5 px-4 py-2.5 border-b border-neutral-800 bg-neutral-900/50">
        <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
        <span className="font-mono text-[10px] md:text-[11px] tracking-widest uppercase text-neutral-500 truncate">{label}</span>
      </div>
      <div className={flush ? "" : "p-4 md:p-6"}>{children}</div>
    </div>
  )
}

function InlineCode({ children }: { children: React.ReactNode }) {
  return <code className="font-mono text-[13px] bg-neutral-800 px-1.5 py-0.5 rounded">{children}</code>
}

function DiagramWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-lg overflow-hidden">
      <div className="overflow-x-auto p-3 md:p-4">
        <div className="min-w-[320px]">
          {children}
        </div>
      </div>
    </div>
  )
}

// ── Overview ──────────────────────────────────────────────────────────────

function OverviewSection({ selectedU, setSelectedU }: { selectedU: string; setSelectedU: (id: string) => void }) {
  return (
    <>
      <Crumb path="docs / miadi-agent / navigator" />
      <H1>Hermes Navigator</H1>
      <Lede>
        A multiverse context layer for terminal-heavy development. Three active universes,
        ~120 terminals, and a fourth universe still <em className="text-neutral-100">unborn</em> — designed to learn from
        the three. Transforms an environment where intelligence is buried into one where context surfaces instantly.
      </Lede>

      <div className="flex flex-wrap gap-2 mb-8">
        {[["Issue","jgwill/Miadi#265"],["Phase","1 · R1+R4"],["Mode","observer (default)"],["Daemon","hnavig"]].map(([k,v]) => (
          <span key={k} className="font-mono text-[11px] px-2.5 py-1 border border-neutral-700 rounded-full text-neutral-400">
            <strong className="text-neutral-200 mr-1">{k}</strong>{v}
          </span>
        ))}
      </div>

      <Eyebrow text="Creative intent" />
      <h2 className="font-mono text-xl md:text-2xl font-bold mb-3">&quot;Research is Ceremony&quot;</h2>
      <div className="text-base text-neutral-300 leading-relaxed max-w-3xl mb-8 space-y-3">
        <p>The system exists not to <em>fix fragmentation</em>, but to <em>create cohesion</em>: every terminal, editor buffer, and session becomes a knowable node in a visible landscape.</p>
        <p>The discreet widget is the resting state — 95% of the time, a small badge. The expanded view is for when you ask.</p>
      </div>

      <Eyebrow text="How the three surfaces sit together" />
      <h2 className="font-mono text-xl md:text-2xl font-bold mb-3">Spatial wireframe</h2>
      <DemoBox label="surfaces · widget · multiverse · panes" flush>
        <DiagramWrapper>
          <MermaidRenderer chart={DIAGRAM_NAVIGATOR_SPATIAL} title="Navigator Spatial Layout" />
        </DiagramWrapper>
      </DemoBox>
      <p className="text-sm text-neutral-500 mb-6 max-w-3xl leading-relaxed">
        The widget is always present. Peek expands inline; pin opens the multiverse view. Selecting a quadrant drills
        into its panes. The phone is a peer attach point, not a separate channel — it reaches the same tmux sessions
        the desktop touches.
      </p>

      <Eyebrow text="The four directions of the navigator" />
      <h2 className="font-mono text-xl md:text-2xl font-bold mb-3">One wheel, four universes</h2>
      <DemoBox label="overview · click a quadrant">
        <MultiverseWheel selected={selectedU} onSelect={setSelectedU} />
        <div className="text-center mt-3 font-mono text-xs text-neutral-500">
          selected: <span style={{ color: UNIVERSES.find(u => u.id === selectedU)?.color }}>{selectedU}</span>
        </div>
      </DemoBox>
      <p className="text-sm text-neutral-500 mb-6 max-w-3xl leading-relaxed">
        Each quadrant is a development universe. The west quadrant (Epangishmok) is the unborn fourth — drawn dashed.
        Selecting it reveals the inheritance edges from the three active universes.
      </p>
      
      <div className="bg-neutral-900 border border-neutral-800 border-l-4 border-l-amber-400 rounded-lg p-4 max-w-3xl mb-6">
        <div className="font-mono text-[10px] tracking-widest uppercase text-amber-400 mb-2">Glossary</div>
        <p className="text-sm text-neutral-300 leading-relaxed">
          A <em className="text-neutral-100">universe</em> is a development domain that groups related repositories, issues,
          and ceremonial roles. The word is deliberate — Hermes Navigator treats each one as a world with its own grammar,
          not just a folder.
        </p>
      </div>

      <Eyebrow text="What you build with it" />
      <h2 className="font-mono text-xl md:text-2xl font-bold mb-3">The four scenarios</h2>
      <div className="text-base text-neutral-300 leading-relaxed max-w-3xl space-y-3">
        {[
          ["Morning orientation.", "Sit at the desk, glance at the widget. 14 Miadi terminals, last cwd ~/src/Miadi/rispecs/, 14 hours since last touch. No reconstruction."],
          ["Walking with continuity.", "Name a session. Walk away. Continue on Telegram. Return home to a desktop already prepared."],
          ["Safe active control.", '"Close all Aureon test terminals." Three proposals appear in the queue. Approve in one keystroke. Never drop into a script.'],
          ["Adopting the unborn.", "When the fourth universe is named, its first context is composed from the patterns it descends from."],
        ].map(([title, body]) => (
          <p key={title}>
            <strong className="text-neutral-100">{title}</strong> {body}
          </p>
        ))}
      </div>

      <div className="mt-7 p-4 md:p-5 bg-neutral-900 border border-neutral-800 border-l-4 border-l-sky-500 rounded-lg max-w-3xl">
        <div className="font-mono text-[10px] tracking-widest uppercase text-sky-400 mb-2">Step-by-step · walking with continuity</div>
        <ol className="space-y-2 text-sm text-neutral-300 leading-relaxed list-decimal list-inside">
          <li><strong>14:25 · desk.</strong> Type <InlineCode>hermes new -s miadi-spec-sprint</InlineCode> in the active pane. The widget pulses; the session is named.</li>
          <li><strong>14:27 · desk.</strong> Start claude-code inside the session. It runs as the foreground process; the pty <em>is</em> the session.</li>
          <li><strong>14:30 · phone, leaving.</strong> Open the Telegram bot. Send <InlineCode>/attach miadi-spec-sprint</InlineCode>. The bot replies with a tap-to-open URL — HMAC-signed, expires in 10 minutes, scope <InlineCode>rw</InlineCode>.</li>
          <li><strong>14:31 · phone, in the elevator.</strong> Tap the URL. ttyd opens; the byte stream the claude-code agent is emitting fills the screen.</li>
          <li><strong>14:45 · phone.</strong> Type a follow-up instruction. The agent reads it as input on its pty — there is no second agent. Continue thinking in the car.</li>
          <li><strong>16:02 · desk, returning.</strong> Widget shows the session is active, 1 pending approval. Click pin → multiverse → the same pane. <InlineCode>hermes attach miadi-spec-sprint</InlineCode> joins mid-stream. No replay.</li>
        </ol>
      </div>
    </>
  )
}

// ── Discreet Widget ───────────────────────────────────────────────────────

function DiscreetSection({ selectedU, peeking, setPeeking }: { selectedU: string; peeking: boolean; setPeeking: (v: boolean) => void }) {
  const u = UNIVERSES.find(x => x.id === selectedU) || UNIVERSES[0]
  return (
    <>
      <Crumb path="surfaces / discreet widget" />
      <Eyebrow text="R6 · the resting state" />
      <H1>Discreet widget</H1>
      <Lede>
        At rest, ~168×28 pixels. Lives at the corner of your desktop. Tells you which universe the active pane
        belongs to and how many siblings it has. Hover to peek; click the pin to expand fullscreen.
      </Lede>
      <DemoBox label="desktop · widget docked bottom-right" flush>
        <DesktopStage accent={u.color} widget={
          <HnavigWidget universe={selectedU} peeking={peeking}
            onPeek={() => setPeeking(true)}
            onCollapse={() => setPeeking(false)}
            onPin={() => setPeeking(false)} />
        }>
          <FauxTerminal title="miadi-spec:0.0" highlight lines={[
            { prompt: "$", text: "git status" },
            { kind: "out", text: "On branch feat/hermes-navigator-docs-265" },
            { kind: "out", text: "Changes not staged for commit:" },
            { kind: "out", text: "  modified:   rispecs/00-master.spec.md" },
            { prompt: "$", text: "hnavig detect --cwd ." },
            { kind: "hl",  text: "miadi  EXPLICIT/100" },
            { prompt: "$", text: "" },
          ]} />
          <FauxTerminal title="miadi-spec:0.1" lines={[
            { prompt: "$", text: "claude --resume miadi-spec-sprint" },
            { kind: "out", text: "✓ session resumed" },
            { kind: "out", text: "  47 context refs · last 14:30" },
            { kind: "out", text: "  awaiting input…" },
            { prompt: "$", text: "" },
          ]} />
        </DesktopStage>
      </DemoBox>
      <p className="text-sm text-neutral-500 mb-6 max-w-3xl leading-relaxed">
        Hover the widget at the bottom-right of the desktop to peek. The peek shows terminal count, last cwd, the active named session, and any pending approvals.
      </p>

      <Eyebrow text="The contract" />
      <h2 className="font-mono text-lg md:text-xl font-bold mb-3">What it always tells you</h2>
      <pre className="font-mono text-xs md:text-[13px] leading-relaxed bg-neutral-950 border border-neutral-800 rounded-lg p-4 overflow-x-auto text-neutral-300">
        <span className="text-neutral-600"># the resting state, never bigger than this</span>{"\n"}
        [<span className="text-sky-400">●</span> <span className="text-amber-400">miadi</span> · <span className="text-green-400">14</span>]   <span className="text-neutral-600">← universe · terminal count</span>{"\n"}
        [<span className="text-sky-400">●</span> <span className="text-amber-400">miadi</span> · <span className="text-green-400">14</span> <span className="text-amber-400">⚡2</span>]   <span className="text-neutral-600">← + pending approvals (pulses)</span>{"\n"}
        [<span className="text-neutral-600">○</span> <span className="text-neutral-500">unknown</span>]   <span className="text-neutral-600">← below confidence threshold</span>
      </pre>
    </>
  )
}

// ── Multiverse ────────────────────────────────────────────────────────────

function MultiverseSection({ selectedU, setSelectedU }: { selectedU: string; setSelectedU: (id: string) => void }) {
  return (
    <>
      <Crumb path="surfaces / multiverse view" />
      <Eyebrow text="expanded · pin from widget" />
      <H1>The multiverse view</H1>
      <Lede>
        Medicine Wheel as overview, cards as detail. Click a quadrant to drill in.
        The west quadrant — Epangishmok — is the <em className="text-neutral-100">unborn</em> fourth universe; its inheritance lines appear when selected.
      </Lede>
      <DemoBox label="multiverse · overview + drill-down" flush>
        <div className="p-4 md:p-6">
          {/* Stack on mobile, side-by-side on larger screens */}
          <div className="flex flex-col lg:flex-row lg:items-start gap-6">
            <div className="flex flex-col items-center gap-4 lg:w-[400px] flex-shrink-0">
              <MultiverseWheel selected={selectedU} onSelect={setSelectedU} />
              <div className="grid grid-cols-2 gap-2 w-full max-w-sm">
                {UNIVERSES.map(u => (
                  <button key={u.id}
                    onClick={() => setSelectedU(u.id)}
                    className={`p-2.5 md:p-3 rounded-lg text-left transition-colors ${
                      selectedU === u.id ? "bg-white/5" : "bg-neutral-900"
                    } ${u.unborn ? "opacity-65" : ""}`}
                    style={{
                      border: `1px ${u.unborn ? "dashed" : "solid"} ${selectedU === u.id ? u.color : "#404040"}`,
                      borderTopWidth: 3,
                      borderTopColor: u.color,
                      borderTopStyle: u.unborn ? "dashed" : "solid",
                    }}
                  >
                    <div className="font-bold text-xs md:text-sm" style={{ color: u.color }}>{u.id}</div>
                    <div className="text-[10px] md:text-[11px] text-neutral-500 mt-0.5">{u.role}</div>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <UniversePanel universeId={selectedU} />
            </div>
          </div>
        </div>
      </DemoBox>
    </>
  )
}

// ── Sessions ──────────────────────────────────────────────────────────────

function SessionsSection({ onResume }: { onResume: (s: Session) => void }) {
  return (
    <>
      <Crumb path="surfaces / named sessions" />
      <Eyebrow text="R7 · named handles, location-agnostic attach" />
      <H1>Named sessions</H1>
      <Lede>
        A session is a <em className="text-neutral-100">name</em>, not a location.{" "}
        <InlineCode>new&nbsp;-s&nbsp;name</InlineCode>{" "}
        creates it once.{" "}
        <InlineCode>attach&nbsp;name</InlineCode>{" "}
        reaches it from any terminal, any device — the original shell may be buried in window 47 of 120 and you never have to find it.
        Multiple clients can attach the same session simultaneously and see the same live byte stream.
      </Lede>
      <pre className="font-mono text-xs md:text-[13px] leading-relaxed bg-neutral-950 border border-neutral-800 rounded-lg p-4 overflow-x-auto text-neutral-300 mb-5">
        <span className="text-neutral-600"># two verbs, that&apos;s the whole vocabulary</span>{"\n"}
        $ hermes <span className="text-amber-400">new -s</span> miadi-spec-sprint   <span className="text-neutral-600">← create + claim a name</span>{"\n"}
        $ hermes <span className="text-amber-400">attach</span> miadi-spec-sprint   <span className="text-neutral-600">← reach it from anywhere</span>{"\n"}
        $ hermes attach miadi-spec-sprint <span className="text-sky-400">--ro</span>   <span className="text-neutral-600">← read-only mirror (hand to phone)</span>
      </pre>
      <DemoBox label="sessions · sqlite at ~/.hermes/sessions.db · tmux server at ~/.hermes/hermes.sock" flush>
        <SessionsPanel onResume={onResume} />
      </DemoBox>

      <Eyebrow text="Session as a handle · sequence" />
      <h2 className="font-mono text-lg md:text-xl font-bold my-4">Detach on laptop → reattach on phone → desk rejoins</h2>
      <DemoBox label="byte stream survives every client" flush>
        <DiagramWrapper>
          <MermaidRenderer chart={DIAGRAM_SESSION_HANDLE} title="Session Handle Flow" />
        </DiagramWrapper>
      </DemoBox>
      <p className="text-sm text-neutral-500 max-w-3xl leading-relaxed">
        The session is the pty. Clients are how you visit it. claude-code lives <em>inside</em> the session, so
        detach/reattach loses nothing — there is no second agent to reconcile.
      </p>
    </>
  )
}

// ── Approval ──────────────────────────────────────────────────────────────

function ApprovalSection() {
  return (
    <>
      <Crumb path="surfaces / approval queue" />
      <Eyebrow text="R5 · gated active control" />
      <H1>Approval queue</H1>
      <Lede>
        Active-controller mode is opt-in. Every action arrives as a proposal in plain language.
        The underlying command is one click away. You approve, edit, or reject — you never drop into a shell script.
      </Lede>
      <DemoBox label="queue · expires after 10 min" flush>
        <ApprovalQueue />
      </DemoBox>

      <Eyebrow text="Proposal shape · audit at a glance" />
      <h2 className="font-mono text-lg md:text-xl font-bold my-4">Reason → action → risk</h2>
      <p className="text-sm text-neutral-400 leading-relaxed max-w-3xl mb-4">
        Every proposal follows one schema. The plain-language card you see in the queue is rendered from the
        same JSON the runtime emits.
      </p>
      <pre className="font-mono text-xs md:text-[12px] leading-relaxed bg-neutral-950 border border-neutral-800 rounded-lg p-4 overflow-x-auto text-neutral-300 max-w-3xl">{`{
  "schemaVersion": "approval-proposal.v1",
  "proposalId": "prop-2026-05-12-014",
  "modeRequired": "active-controller",
  "actionType": "send_terminal_input",       // ← what
  "universeId": "miadi",
  "targetTerminalIds": ["pane-47", "pane-48"],
  "commandPreview": "kubectl delete pod test-...",
  "rationale": "test pods orphaned for >24h", // ← why (plain language)
  "riskClass": "medium",                      // ← how bad if wrong
  "editableFields": ["targetTerminalIds"],
  "expiresAt": "2026-05-12T18:25:00Z",
  "status": "pending"
}`}</pre>
    </>
  )
}

// ── Telegram ──────────────────────────────────────────────────────────────

function TelegramSection() {
  return (
    <>
      <Crumb path="surfaces / telegram continuity" />
      <Eyebrow text="R6 + R7 · the phone is another attach point" />
      <H1>Telegram continuity</H1>
      <Lede>
        Not a separate product — the <em className="text-neutral-100">same named session</em> reached through a different channel.
        Telegram is the control surface (issue commands, receive a one-time signed attach URL); the actual pty rides ttyd over the
        signed link, so the phone screen and the desktop pane show the same characters in the same instant.
      </Lede>
      <DemoBox label="phone · @hermes_nav_bot · session miadi-spec-sprint" flush>
        <TelegramFlow />
      </DemoBox>

      <Eyebrow text="Handshake · what happens under the URL" />
      <h2 className="font-mono text-lg md:text-xl font-bold my-4">Telegram → signed URL → ttyd → tmux</h2>
      <DemoBox label="phone never speaks tmux directly · proxy verifies HMAC" flush>
        <DiagramWrapper>
          <MermaidRenderer chart={DIAGRAM_TELEGRAM_HANDSHAKE} title="Telegram Handshake" />
        </DiagramWrapper>
      </DemoBox>
      <p className="text-sm text-neutral-500 max-w-3xl leading-relaxed">
        Telegram is the <em>control channel</em>. The pty rides ttyd over a short-lived signed link.
        The tmux socket stays Unix-permission-locked to the workstation user; nothing reaches it without the proxy.
      </p>
    </>
  )
}

// ── Swarm ─────────────────────────────────────────────────────────────────

function SwarmSection() {
  return (
    <>
      <Crumb path="scale / 120-terminal swarm" />
      <Eyebrow text="the actual problem" />
      <H1>Visualizing 120 terminals</H1>
      <Lede>
        Each cell is one tmux pane. Color is universe; brightness is recent activity.
        Hover any cell for cwd, last command, and confidence.
      </Lede>
      <DemoBox label="swarm · 35 panes rendered · scales to ~120">
        <TerminalSwarm />
      </DemoBox>
      <p className="text-sm text-neutral-500 max-w-3xl leading-relaxed">
        The real environment carries ~120 panes. The density doesn&apos;t change — the layout is built to scale by row.
      </p>
    </>
  )
}

// ── Reflections ───────────────────────────────────────────────────────────

function ReflectSection() {
  return (
    <>
      <Crumb path="dialogue / reflections" />
      <Eyebrow text="a file that wants to argue with you" />
      <H1>Reflections</H1>
      <ReflectionsView />
    </>
  )
}
