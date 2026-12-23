/**
 * Ground for /docs/cli.
 *
 * Which CLIs are listed was decided from the npm registry's publish dates, not
 * from git: this checkout's history is one squashed commit, so `git log` says
 * every package changed on the same day. A CLI is listed when its package was
 * published on or after SINCE. Usage lines are transcribed from each package's
 * own USAGE text in src/ (the file is named in `source`); re-transcribe and
 * re-stamp when one moves. Versions are read live from packages/<dir>/package.json
 * where the checkout is present, and fall back to the stamped one.
 */

export const SINCE = "2026-11-01"
export const STAMPED_ON = "2026-11-21"

export interface CliCommand {
  usage: string
  what: string
}

export interface CliDoc {
  /** The bin that is typed; also the route segment. */
  bin: string
  /** Other bins the same package installs for this CLI. */
  aliases?: string[]
  pkg: string
  dir: string
  stampedVersion: string
  published: string
  summary: string
  commands: CliCommand[]
  options?: CliCommand[]
  env?: CliCommand[]
  exit?: string
  source: string
}

export const CLIS: CliDoc[] = [
  {
    bin: "miadi-chronicle",
    aliases: ["mct"],
    pkg: "@miadi/chronicle-tui",
    dir: "chronicle-tui",
    stampedVersion: "0.26.0",
    published: "2026-11-18",
    summary:
      "Browse the Miadi Chronicle from a terminal: list and filter episodes, search their text, read a vessel's files, answer attention, hold a review, and open the room, the wheel or the vessel. Its `teams` verb (and the shorter `mct`) lists the factory's teams and starts a tmux session on one.",
    commands: [
      { usage: "miadi-chronicle [episode]", what: "Open the browser, on one episode if named: a number, epNNN or a folder name." },
      { usage: "miadi-chronicle --search <text>", what: "Start in full-text mode." },
      { usage: "miadi-chronicle --filter <text>", what: "Start with a title filter." },
      { usage: "miadi-chronicle --attention", what: "Open on the chronicle's attention board." },
      { usage: "miadi-chronicle --new [team]", what: "Open on a new tmux session, on this team or a team you choose." },
      { usage: "miadi-chronicle --resume", what: "Come back where this pane was: the episode, the reply being marked, the block, the unsent note." },
      { usage: "miadi-chronicle teams", what: "Every team, its leads and its live tmux sessions." },
      { usage: "miadi-chronicle teams <id>", what: "One team: its rules, its live sessions, its README section." },
      { usage: "miadi-chronicle teams list", what: "Every team in two or three lines: what it is for, in its own words." },
      {
        usage: 'miadi-chronicle teams new <id> <session> ["primer prompt"] [--cwd <dir>] [--launch <command> | --no-launch] [--dry-run]',
        what: "Start a tmux session on a team with an agent in it. The team is declared before the agent starts; an existing session is never touched.",
      },
      { usage: "mct", what: "`miadi-chronicle teams`, shorter. `mct T1` shows one team; `mct new T1 <session>` starts a session." },
    ],
    options: [
      { usage: "--root <dir>", what: "The chronicle (default $MIADI_CHRONICLE_ROOT). With no root and a token, episodes are read from the app at --url." },
      { usage: "--env <file>", what: "Load the tokens, the root and the app's address from a KEY=value file, nothing else." },
      { usage: "--url <url>", what: "The Miadi app to act through (default MIADI_WEB_URL or 127.0.0.1:3335)." },
      { usage: "--version, --help", what: "Print the version, or the usage." },
    ],
    env: [
      { usage: "MIADI_CHRONICLE_ROOT", what: "Where the episodes live." },
      { usage: "MIADI_TEAM_LAUNCH", what: "What starts the agent in `teams new` (default claude)." },
      { usage: "MIADI_TEAM", what: "Declares a session's team from inside the agent's environment." },
    ],
    exit: "0 ok, 1 failed, 2 usage (no root, no terminal).",
    source: "packages/chronicle-tui/src/bin.tsx, src/teams.ts, src/mct.ts",
  },
  {
    bin: "inquiry-weave",
    pkg: "@miadi/inquiry-weave",
    dir: "inquiry-weave",
    stampedVersion: "0.19.0",
    published: "2026-11-18",
    summary:
      "Relates an inquiry artefact to a chronicle episode and keeps both sides in step. It relates and syncs; it never generates inquiry content and never authors a story.",
    commands: [
      { usage: "weave --artefact <name|path> (--episode <ref> | --new-episode <slug> [--title <t>])", what: "Weave an artefact into an episode: record it on both sides and copy it into the episode's inquiry/ folder." },
      { usage: "relate --artefact <name|path> --episode <ref> [--issue owner/repo#N]", what: "Record the weave on both sides without copying." },
      { usage: "inquire (--episode <ref> | --new-episode <slug>) (--artefact <ref> | --slug <slug>) [--repo owner/repo] [--no-issue]", what: "Create the GitHub issue with gh and immediately weave it." },
      { usage: "issue [create] [--artefact <ref>] [--title <t>] [--repo owner/repo] [--dry-run]", what: "Create the issue an artefact's inquiry is followed in, and record it in .weave.yaml." },
      { usage: "issue view [--artefact <ref>] [--json]", what: "The recorded issue: title, state, body, comments, and the episodes the artefact is woven into." },
      { usage: "issue comment (--body <text> | --body-file <path>) [--artefact <ref>]", what: "Comment on the artefact's recorded issue." },
      { usage: "open [--artefact <ref>] [--episode <ref> | --new-episode <title>] [--actions-file <path>] [--no-land] [--dry-run]", what: "Open an artefact folder as an inquiry followed in two issues, weave it into its episode, and commit and push the folder." },
      { usage: "sync (--artefact <ref> | --episode <ref> [--all])", what: "Bring the copy in the episode up to date." },
      { usage: "status (--episode <ref> | --artefact <ref>) [--json]", what: "Where a weave stands." },
      { usage: "register (--episode <ref> | --artefact <ref>) [--dry-run]", what: "Register on the episode's side." },
      { usage: "lineage --from <ref> --to <ref> --relation <text> [--kind continues-from|branch-of|relates-to] [--no-wheel]", what: "Author a lineage relation between episodes; projected onto the medicine wheel unless --no-wheel." },
      { usage: "resolve <miadi-chronicle:… | miadi-ceremony:… | miadi-circle:… | miadi-foundation:… | miadi-capability:… | miadi-tmux:… | miadi-person:…> [--base local|internal|public] [--verify] [--json]", what: "One reference to every door it opens: the room on each front that answers, and the bytes on this host. --verify asks the wheel whether the episode is really there." },
      { usage: "catalog [--chronicle-root <dir>] [--series <name>] [--json]", what: "Read the chronicle shelf." },
      { usage: "stories [--stories-root <dir>] [--json]", what: "Read the stories shelf." },
      { usage: "skill show | install [--global] [--force] [--claude-symlink]", what: "Show or install the skill that teaches an agent this CLI." },
    ],
    options: [
      { usage: "--inquiry-root <dir>", what: "Default $MIADI_INQUIRY_ROOT, $INQUIRY_ROOT." },
      { usage: "--chronicle-root <dir>", what: "Default $MIADI_CHRONICLE_ROOT." },
      { usage: "--stories-root <dir>", what: "Default $MIADI_STORIES_ROOT, then the Twine shelf." },
      { usage: "--repo <owner/repo>", what: "Default $MIADI_INQUIRY_REPO." },
      { usage: "--mw-url <url>", what: "Default $MIADI_CHRONICLE_MW_URL." },
      { usage: "--dry-run --json --help", what: "Preview, machine-readable output, usage." },
    ],
    exit: "0 ok, 1 operational error, 2 usage or resolution error.",
    source: "packages/inquiry-weave/src/cli.ts",
  },
  {
    bin: "miadi-foundations",
    pkg: "@miadi/foundations",
    dir: "foundations",
    stampedVersion: "0.1.22",
    published: "2026-11-20",
    summary: "Browse the foundation packets and skills bundled in the package.",
    commands: [
      { usage: "miadi-foundations list", what: "List foundation packets and the fields they ground." },
      { usage: "miadi-foundations show <slug> [file]", what: "Print a packet file (default README.md)." },
      { usage: "miadi-foundations skills", what: "List bundled skills." },
      { usage: "miadi-foundations skill <slug>", what: "Print a skill's SKILL.md." },
      { usage: "miadi-foundations manifest", what: "Print the raw bundle manifest." },
    ],
    exit: "0 ok, 2 usage.",
    source: "packages/foundations/cli.js",
  },
  {
    bin: "miadi-repomap",
    pkg: "@miadi/relational-git-repository-mapper",
    dir: "relational-git-repository-mapper",
    stampedVersion: "0.8.0",
    published: "2026-11-19",
    summary: "Map the factory's repositories, their lineage and capabilities, where each runs, and what a package bump reaches.",
    commands: [
      { usage: "miadi-repomap list [--hub <path>] [--inventory <dir>] [--lineage <file>] [--json]", what: "Every repository the hub knows." },
      { usage: "miadi-repomap show <owner/name> [--json]", what: "One repository: hub, record and lineage." },
      { usage: "miadi-repomap lineage [<owner/name>] [--lineage <file>] [--json]", what: "Where repositories come from." },
      { usage: "miadi-repomap capabilities [<owner/name>] [--stage <stage>] [--json]", what: "What each repository provides, by stage." },
      { usage: "miadi-repomap scan <clone>... [--ref <ref>] [--repository <owner/name>] [--by <who>]", what: "Read clones' packages into the map." },
      { usage: "miadi-repomap where [<owner/name>...] [--write <file>] [--json]", what: "Which host runs each repository." },
      { usage: "miadi-repomap impact <package> [--bump major|minor|patch] [--json]", what: "What a bump of this package reaches." },
    ],
    exit: "0 done, 1 `show`: the repository is in no hub, no record and no lineage, 2 usage.",
    source: "packages/relational-git-repository-mapper/src/cli.ts",
  },
  {
    bin: "miadi-hooks-interpret",
    pkg: "@miadi/hooks-interpreter",
    dir: "hooks-interpreter",
    stampedVersion: "0.13.1",
    published: "2026-11-19",
    summary: "Read what agent sessions did from their captured hook ledgers: one session, or the whole fleet.",
    commands: [
      { usage: "session <id>", what: "Projection: mission, tools, creations, corrections, state." },
      { usage: "aspects <id>", what: "RISE aspects, at most 55 words each, plus the ceremony entry." },
      { usage: "agents <id>", what: "Launch/output correlation, orphans named explicitly." },
      { usage: "ceremony <id>", what: "The ceremony entry alone (built, never written)." },
      { usage: "watch <id> [--interval <ms>] [--once-on-change]", what: "Poll and print only what is new since the last emission." },
      { usage: "pane <id>", what: "Best-effort tmux correlation, with confidence and candidates." },
      { usage: "digest <id>...", what: "What an inventory needs, bounded: prompts, last reply, commits checked against origin, pushes, files written." },
      { usage: "fleet", what: "One line per session across the capture root." },
      { usage: "join [<id>...]", what: "Each session joined to its live pane, team, episode and inventory record." },
      { usage: "memory [<key>]", what: "What Claude memorized, by project." },
      { usage: "search <words>", what: "Which sessions said, wrote, ran or committed it." },
    ],
    options: [
      { usage: "--json", what: "Machine-readable output." },
      { usage: "--root <dir>", what: "Sessiondata root (default $MIADI_SESSIONDATA_ROOT or /src/_sessiondata)." },
      { usage: "--max-bytes <n>", what: "Per-file read cap." },
    ],
    source: "packages/hooks-interpreter/src/cli.ts",
  },
  {
    bin: "miadi-hooks",
    pkg: "@miadi/hooks-core",
    dir: "hooks-core",
    stampedVersion: "0.6.2",
    published: "2026-11-16",
    summary: "The hook entry an agent runtime calls: one native event in, one captured record out, with a git veto.",
    commands: [
      { usage: "miadi-hooks <agent> <native-event>", what: "Capture one agent hook event." },
      { usage: "miadi-hooks perspectives [sessiondata-root]", what: "List the perspectives captured." },
    ],
    exit: "0 ok or skip, 2 git veto, 2 usage or unknown agent.",
    source: "packages/hooks-core/src/cli.ts",
  },
  {
    bin: "miadi-factory-runner",
    pkg: "@miadi/factory-runner",
    dir: "factory-runner",
    stampedVersion: "0.1.6",
    published: "2026-11-16",
    summary: "Deliver the factory queue to agent sessions.",
    commands: [
      { usage: "miadi-factory-runner deliver [--dry]", what: "One pass over the queue (what the systemd timer runs)." },
      { usage: "miadi-factory-runner watch [--interval 300]", what: "A pass every <interval> seconds (Termux, no systemd)." },
      { usage: "miadi-factory-runner config", what: "The settings in use and where each came from." },
      { usage: "miadi-factory-runner --version", what: "Print the version." },
    ],
    source: "packages/factory-runner/bin/miadi-factory-runner.js",
  },
  {
    bin: "llmops",
    pkg: "@miadi/llmops",
    dir: "llmops",
    stampedVersion: "0.5.1",
    published: "2026-11-14",
    summary: "Address, rehydrate and trace LLM work by domain.",
    commands: [
      { usage: "llmops address <address>...", what: "Resolve addresses." },
      { usage: "llmops rehydrate [--domain d] [--trace T] [--with P | --mission M]", what: "Rebuild the context of a trace." },
      { usage: "llmops domains [--check] [--init]", what: "List tracing domains; --init writes the user's env file (mode 0600)." },
      { usage: "llmops env <creative|ceremony|eng> -- <command>...", what: "Run a command with one domain's tracing environment." },
      { usage: "llmops episode-video [--render values.json] [--save --by <who>]", what: "Render or save an episode's video brief." },
    ],
    source: "packages/llmops/src/cli.ts",
  },
  {
    bin: "hermes-conductor",
    pkg: "@miadi/hermes-conductor",
    dir: "hermes-conductor",
    stampedVersion: "0.3.0",
    published: "2026-11-08",
    summary: "Coordinate multiple agents from a board snapshot and a session directory.",
    commands: [
      { usage: "hermes-conductor status", what: "Print the current board state snapshot." },
      { usage: "hermes-conductor events", what: "List terminal event files in the session directory." },
      { usage: "hermes-conductor mux", what: "Emit a tmux setup script (pipe to bash)." },
      { usage: "hermes-conductor install-skills [--dir <d>] [--dry-run] [--force]", what: "Install skills that teach an agent to use this package." },
    ],
    env: [
      { usage: "MIADI_CONDUCTOR_SESSION_ROOT", what: "Sessiondata root (default /src/_sessiondata)." },
      { usage: "CONDUCTOR_SESSION_ID", what: "Session id (default conductor-default)." },
      { usage: "CONDUCTOR_LOG_DIR", what: "Directory for per-pane event logs." },
    ],
    source: "packages/hermes-conductor/src/cli.ts",
  },
  {
    bin: "miadi-hermes-hook-plugin",
    pkg: "@miadi/hook-hermes-plugin",
    dir: "hook-hermes-plugin",
    stampedVersion: "0.1.0",
    published: "2026-11-08",
    summary: "Install and orient the Hermes hook plugin.",
    commands: [
      { usage: "miadi-hermes-hook-plugin orient --outcome <text> [--restores <baseline>] [--evidence <text>]", what: "Orient plugin work on an outcome." },
      { usage: "miadi-hermes-hook-plugin install [--target <dir>] [--dry-run] [--force]", what: "Install the plugin." },
    ],
    source: "packages/hook-hermes-plugin/src/cli.ts",
  },
  {
    bin: "musical-composition-to-episode",
    pkg: "@miadi/musical-composition-to-episode",
    dir: "musical-composition-to-episode",
    stampedVersion: "0.3.11",
    published: "2026-11-08",
    summary: "Read studio compositions and weave them into chronicle episodes. A composition is addressed as <agent>/<slug>, a bare slug, or a path; refs resolve under $MIADI_STUDIO_DIR.",
    commands: [
      { usage: "musical-composition-to-episode list [--unwoven] [--agent <name>]", what: "Every composition in the studio, woven or not." },
      { usage: "musical-composition-to-episode linked [--episode <name>]", what: "The compositions an episode records." },
      { usage: "musical-composition-to-episode observe <ref>", what: "Read a composition and print its observation." },
      { usage: "musical-composition-to-episode classify <ref>", what: "Classify a composition without touching it." },
      { usage: "musical-composition-to-episode project <ref>", what: "The overlay a weave would write." },
      { usage: "musical-composition-to-episode weave <ref> [--episode <ref>] [--number <n>] [--title <text>] [--issue <owner/repo#n>] [--dry-run] [--force]", what: "Relate a composition to a chronicle episode." },
    ],
    options: [
      { usage: "--studio <dir>", what: "Default $MIADI_STUDIO_DIR." },
      { usage: "--chronicle-root <dir>", what: "Default $MIADI_CHRONICLE_ROOT." },
      { usage: "--json", what: "Machine-readable output." },
    ],
    exit: "0 ok, 1 operational error, 2 usage or resolution error.",
    source: "packages/musical-composition-to-episode/src/cli.ts",
  },
]

export function cliByBin(bin: string): CliDoc | undefined {
  return CLIS.find((cli) => cli.bin === bin || cli.aliases?.includes(bin))
}
