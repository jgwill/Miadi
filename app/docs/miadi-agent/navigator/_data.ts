export interface Domain {
  id: string
  direction: string
  color: string
  ojibwe: string
  role: string
  terminals: number
  activeSession: string | null
  lastActivity: string
  lastCwd: string | null
  unborn?: boolean
  inheritsFrom?: string[]
  repos?: string[]
  dependsOn?: string[]
}

export interface Pane {
  paneId: string
  domain: string
  confidence: number
  signal: string
  cwd: string
  isActive: boolean
  lastCommand: string
  activity: number
  sessionWindow: string
}

export interface Session {
  id: string
  name: string
  domain: string
  createdAt: string
  lastActive: string
  channels: string[]
  contextRefs: number
  status: "active" | "archived"
  intent: string
}

export interface Proposal {
  id: string
  description: string
  targetDomain: string
  paneIds: string[]
  command: string
  risk: "low" | "medium" | "high"
  status: "pending" | "approved" | "rejected"
  createdAt: string
  rationale: string
}

export const DOMAINS: Domain[] = [
  {
    id: "miadi", direction: "east", color: "#FFD700", ojibwe: "Waabinong",
    role: "Vision · the wheel-bearer",
    terminals: 14, activeSession: "miadi-spec-sprint",
    lastActivity: "2 min ago", lastCwd: "~/src/Miadi/rispecs/tide-runtime/",
    repos: ["jgwill/Miadi", "jgwill/miadi-orchestration-kit", "jgwill/coaia-narrative"],
    dependsOn: ["medicine-wheel"],
  },
  {
    id: "aureon", direction: "south", color: "#DC143C", ojibwe: "Zhaawanong",
    role: "Growth · build & refactor",
    terminals: 9, activeSession: "aureon-refactor-2025",
    lastActivity: "14 min ago", lastCwd: "~/src/aureon/lib/agent/",
    repos: ["jgwill/aureon", "jgwill/aureon-agent-shim"],
    dependsOn: ["miadi"],
  },
  {
    id: "medicine-wheel", direction: "north", color: "#E8E8E8", ojibwe: "Kiiwedinong",
    role: "Wisdom · ontology & ceremony",
    terminals: 6, activeSession: null,
    lastActivity: "3 hr ago", lastCwd: "~/src/medicine-wheel/app/narrative/",
    repos: ["jgwill/medicine-wheel", "jgwill/medicine-wheel-ontology-core", "jgwill/medicine-wheel-ui-components"],
    dependsOn: [],
  },
  {
    id: "unborn", direction: "west", color: "#5a5a80", ojibwe: "Epangishmok",
    role: "The unborn — learns from the three",
    terminals: 0, activeSession: null, lastActivity: "—", lastCwd: null,
    unborn: true, inheritsFrom: ["miadi", "aureon", "medicine-wheel"],
  },
]

const SIGNAL_CONFIDENCE: Record<string, number> = {
  EXPLICIT: 100, TMUX_NAME: 90, GIT_REMOTE: 80, PATH_PREFIX: 70, HEURISTIC: 50,
}

function makePane(id: number, domain: string, opts: Partial<Pane> & { signal?: string } = {}): Pane {
  const sig = opts.signal || (domain === "unknown" ? "HEURISTIC" : ["EXPLICIT","TMUX_NAME","GIT_REMOTE","PATH_PREFIX"][id % 4])
  return {
    paneId: `%${id}`,
    domain,
    confidence: domain === "unknown" ? 35 : (SIGNAL_CONFIDENCE[sig] ?? 50) - (id % 7),
    signal: sig,
    cwd: `~/src/${domain}/${["lib","rispecs","app","tests"][id%4]}/`,
    isActive: opts.isActive ?? false,
    lastCommand: ["git status","pytest -k navigator","vim models.py","claude --resume","tmux ls","rg 'domain'","make test"][id % 7],
    activity: Math.floor(40 + Math.sin(id) * 30),
    sessionWindow: `${domain}-${["dev","spec","run","ceremony"][id%4]}:${id%5}`,
    ...opts,
  }
}

export const TERMINALS: Pane[] = [
  ...Array.from({length: 14}, (_, i) => makePane(40+i, "miadi", {
    signal: i < 8 ? "EXPLICIT" : "PATH_PREFIX",
    isActive: i === 2,
    lastCommand: ["git status","tide detect","vim rispecs/00-master.spec.md","claude --resume miadi-spec","pytest tests/","tmux capture-pane","git commit -m 'spec: R1'"][i % 7],
    activity: 90 - i * 4,
  })),
  ...Array.from({length: 9}, (_, i) => makePane(60+i, "aureon", {
    signal: i < 3 ? "GIT_REMOTE" : i < 6 ? "TMUX_NAME" : "PATH_PREFIX",
    lastCommand: ["pytest -k refactor","vim lib/agent/core.py","git diff","claude code","ruff check"][i % 5],
    activity: 70 - i * 5,
  })),
  ...Array.from({length: 6}, (_, i) => makePane(75+i, "medicine-wheel", {
    signal: i < 2 ? "TMUX_NAME" : "PATH_PREFIX",
    lastCommand: ["pnpm dev","vim app/narrative/page.tsx","git log","node scripts/seed.js"][i % 4],
    activity: 30 + i * 3,
  })),
  ...Array.from({length: 6}, (_, i) => makePane(90+i, "unknown", {
    signal: "HEURISTIC",
    cwd: ["~/Downloads/","~/","/tmp/","~/scratch/","~/notes/","~/.config/"][i],
    lastCommand: ["ls","cd ..","cat README","htop","vim ~/notes.md","df -h"][i],
    activity: 5 + i * 2,
  })),
]

export const SESSIONS: Session[] = [
  {
    id: "sess-001", name: "miadi-spec-sprint", domain: "miadi",
    createdAt: "2 hr ago", lastActive: "2 min ago",
    channels: ["desktop"], contextRefs: 47, status: "active",
    intent: "Pin down R1+R4 minimum slice; finalize confidence chain.",
  },
  {
    id: "sess-002", name: "aureon-refactor-2025", domain: "aureon",
    createdAt: "yesterday 14:30", lastActive: "14 min ago",
    channels: ["desktop","telegram"], contextRefs: 23, status: "active",
    intent: "Extract agent dispatch from monolith into provider-neutral layer.",
  },
  {
    id: "sess-003", name: "wheel-narrative-arc", domain: "medicine-wheel",
    createdAt: "3 days ago", lastActive: "3 hr ago",
    channels: ["desktop"], contextRefs: 12, status: "active",
    intent: "Tighten Four Directions journey beats with Wilson cycles.",
  },
  {
    id: "sess-004", name: "morning-orientation", domain: "miadi",
    createdAt: "6 days ago", lastActive: "5 days ago",
    channels: ["desktop","telegram"], contextRefs: 8, status: "archived",
    intent: "First end-to-end smoke test of the daemon.",
  },
]

export const PROPOSALS: Proposal[] = [
  {
    id: "act-a91", description: "Close 3 Aureon test panes (idle 47 min)",
    targetDomain: "aureon", paneIds: ["%62","%63","%64"],
    command: "tmux kill-pane -t %62 ; tmux kill-pane -t %63 ; tmux kill-pane -t %64",
    risk: "low", status: "pending", createdAt: "just now",
    rationale: "These panes have shown no activity since the refactor branch was merged 47 minutes ago.",
  },
  {
    id: "act-a92", description: "Activate Miadi terminal group + send follow-up to claude-code",
    targetDomain: "miadi", paneIds: ["%42"],
    command: "tmux switch-client -t miadi-spec ; tmux send-keys -t %42 're-run with --trace' Enter",
    risk: "medium", status: "pending", createdAt: "12 sec ago",
    rationale: "Pane %42 has the active claude-code session waiting for the trace flag.",
  },
  {
    id: "act-a93", description: "Spawn new pane in Medicine Wheel with pre-loaded context",
    targetDomain: "medicine-wheel", paneIds: [],
    command: "tmux new-window -t mw -n narrative-cycles 'cd ~/src/medicine-wheel && claude --mcp-config wheel.json'",
    risk: "low", status: "pending", createdAt: "1 min ago",
    rationale: "No active narrative-cycles window exists. Opens one with the wheel MCP config pre-loaded.",
  },
]

export const TELEGRAM_TURNS = [
  { who: "user" as const, time: "14:30", text: "/resume miadi-spec-sprint" },
  { who: "bot" as const, time: "14:30", text: "↻ resumed miadi-spec-sprint\n14 panes · last cwd ~/src/Miadi/rispecs/\nlast: 'git commit -m \"spec: R1 detection\"'\nshall I summarize where you left off?" },
  { who: "user" as const, time: "14:31", text: "yes — and tell me what's still open in R1" },
  { who: "bot" as const, time: "14:31", text: "R1 confidence chain: ✓ EXPLICIT, ✓ TMUX_NAME, ✓ GIT_REMOTE, ✓ PATH_PREFIX. ⚠ HEURISTIC fallback still vague.\n\nopen threads:\n• ambiguity at shared parent paths\n• threshold for auto-action (Q7)\n• cache invalidation on cwd change" },
  { who: "user" as const, time: "14:34", text: "park it. when I'm home, prep panes 42/43/44 for the threshold work and pull 02-context-engine into editor" },
  { who: "bot" as const, time: "14:34", text: "got it. queued 1 active-controller proposal:\n\n  ▸ focus miadi-spec\n  ▸ open rispecs/02-context-engine.spec.md in pane %42\n  ▸ tail log.ndjson in pane %44\n\nawaiting approval at the desk." },
  { who: "system" as const, time: "16:02", text: "(arrived home)" },
  { who: "bot" as const, time: "16:02", text: "welcome back. 3 actions in queue → review at desktop overlay or `tide propose list`." },
]

export const REFLECTIONS = [
  {
    n: "RQ-01",
    title: "What does 'domain' mean here?",
    body: "The specs treat domain as a path/remote/tmux cluster (DomainConfig, DomainMatch). The Miadi ontology treats it as a relational entity — a community with obligations. A 4th domain that 'learns from three' is not a directory; it's a kinship. Should the detector model relations, or stay flat?",
    voices: [
      { who: "mia" as const, text: "Flat detection wins for v1: signals are concrete, scoring is testable. Relations layer on top via a separate graph table once we know what to relate." },
      { who: "ava8" as const, text: "If we start flat we encode the wrong thing first. The 4th domain arrives with obligations to its three teachers. Name those edges before counting panes." },
      { who: "miette" as const, text: "The dashed quadrant is already in conversation with the others. Make it clickable — let it show what it inherits before it has a single terminal." },
      { who: "human" as const, text: "—" },
    ],
  },
  {
    n: "RQ-02",
    title: "Where does NCP 9.1 sit relative to the Context Engine?",
    body: "Is the Domain Context Engine a concrete realization of NCP, a producer for NCP, or a sibling? Decision affects where session continuation_payload is authored.",
    voices: [
      { who: "mia" as const, text: "Cleanest: DCE produces ContextSnapshots; NCP consumes them. continuation_payload becomes the bridge object — channel-neutral, protocol-neutral." },
      { who: "ava8" as const, text: "Continuation is a ceremony of return. The payload should carry not only state but intention — what was being honored when it was paused." },
      { who: "miette" as const, text: "Add an `intent` field to NamedSession. It's the human-readable why; agents can rehydrate it as the opening line of the next turn." },
      { who: "human" as const, text: "—" },
    ],
  },
  {
    n: "RQ-03",
    title: "Approval queue at 120-terminal scale",
    body: "Per-action approval is safe but tedious at 120 panes. Per-domain blanket trust is convenient but dangerous. Where's the line?",
    voices: [
      { who: "mia" as const, text: "Three tiers: (1) per-action default, (2) per-domain trust window (15 min) after explicit grant, (3) confidence-≥80 auto only for read/focus, never for kill/send." },
      { who: "ava8" as const, text: "Trust windows must expire on domain context-switch, not on time. The moment you re-enter Aureon from Miadi, the Miadi window closes." },
      { who: "miette" as const, text: "Surface the trust state on the discreet widget — a tiny ring around the dot when a window is open." },
      { who: "human" as const, text: "—" },
    ],
  },
  {
    n: "RQ-04",
    title: "What does the Navigator owe the domain it's observing?",
    body: "Wilson asks research for respect, reciprocity and responsibility (Research Is Ceremony, 2008, pp. 77–78, 99). We hold that they apply to a daemon polling 120 panes every 5 seconds.",
    voices: [
      { who: "mia" as const, text: "Concretely: redact env var values, never persist password-prompt scrollback, log every approved action with rationale + outcome to ~/.hermes/audit/." },
      { who: "ava8" as const, text: "An audit log without ceremony is surveillance. Once a week the Navigator should offer its own summary: what it noticed, what it acted on, what it deferred." },
      { who: "miette" as const, text: "Call that the 'Migwech digest'. Friday afternoon — what the Navigator is grateful to have helped with this week, and what it could not." },
      { who: "human" as const, text: "—" },
    ],
  },
]
