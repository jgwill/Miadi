import Link from "next/link"
import { accessDoor } from "@/components/community/access-door"
import { pageTitle } from "@/lib/page-title"

export const metadata = {
  title: pageTitle("Tide Docs"),
  description: "Read, answer and review the agents working in tmux and herdr panes, and bring them back after a reboot",
}

const PARTS = [
  {
    name: "ironsilk",
    kind: "Python · PyPI",
    where: "runtime/tide-runtime",
    what: "The tide daemon and the tide CLI. Snapshots every pane at each interval, knows the agent in each one, sends only through the steer gate.",
  },
  {
    name: "@miadi/tide-contract",
    kind: "TypeScript · npm",
    where: "packages/tide-contract",
    what: "One JSON Schema and its types: what the runtime answers. A change in shape shows up here first.",
  },
  {
    name: "@miadi/tide",
    kind: "TypeScript · npm",
    where: "packages/tide",
    what: "The client: daemon socket first, tide CLI as fallback, tmux and herdr for sends, plannotator for reviews.",
  },
  {
    name: "/tide",
    kind: "Miadi · port 3335",
    where: "app/tide, app/api/tide",
    what: "The cockpit: panes by domain, scrollback, reply box and reply annotator, on a desk or a phone.",
  },
]

const MOMENTS = [
  ["See every pane and its domain", "tide context", "the pane list"],
  ["Start an agent session on a team", "mct new, or N in miadi-chronicle", "the New session tab, in the header"],
  ["Read what an agent just said", "tide operator peek <pane>", "open a pane"],
  ["Answer an agent", "tide operator send <pane> --message \"…\" --run", "the reply box"],
  ["Review a long reply before answering", "tan <pane>", "the annotator under the scrollback"],
  ["Find the agent that needs a person", "tide studio, then g", "herdr panes by workspace"],
  ["Know which agent was in which pane", "tide agents list", "not shown yet"],
  ["Come back after a reboot", "tide agents restore (run by the tmux hook)", "—"],
]

const ROUTES = [
  ["/api/tide/context", "GET", "live context of every pane"],
  ["/api/tide/terminals", "GET", "tmux inventory with session and window names"],
  ["/api/tide/detect", "GET", "domain of a pane or a folder"],
  ["/api/tide/herdr", "GET", "herdr inventory; available: false when herdr is not running"],
  ["/api/tide/health", "GET", "which transport answers: socket or CLI"],
  ["/api/tide/peek", "GET", "scrollback of one pane"],
  ["/api/tide/steer", "POST", "type into a pane, Enter optional"],
  ["/api/tide/annotate/resolve · marks · mark · deliver", "POST · GET · POST · POST", "fetch a reply, read and add marks, send the review back to its pane"],
]

const ISSUE_REFS = [
  ["Epic", "jgwill/Miadi#377"],
  ["Contract", "jgwill/Miadi#378"],
  ["Cockpit", "jgwill/Miadi#381"],
  ["herdr", "jgwill/Miadi#486"],
  ["Steer funnel", "jgwill/Miadi#559"],
  ["Permissions", "jgwill/Miadi#647"],
  ["Annotate", "jgwill/Miadi#683"],
  ["Agent continuity", "jgwill/Miadi#691"],
]

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="font-mono text-sm font-semibold uppercase tracking-[0.14em] text-neutral-400">
      {children}
    </h2>
  )
}

function C({ children }: { children: React.ReactNode }) {
  return <code className="text-amber-300 break-words">{children}</code>
}

function TideDocsPage() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-12">
        <nav className="mb-6 font-mono text-xs text-neutral-500">
          <Link href="/docs/miadi-agent" className="hover:text-neutral-300 transition-colors">
            miadi-agent
          </Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-200">tide</span>
        </nav>

        <header className="mb-8">
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.18em] text-amber-400">
            ironsilk · tide
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
            Tide Cockpit
          </h1>
          <p className="mt-4 text-sm leading-6 text-neutral-300">
            Many agents work at once on gaia, each in its own tmux or herdr pane. Tide is how
            a person knows what each of them is doing, answers the one that is waiting, reviews a
            long reply before answering, and gets every agent back after a reboot, without opening
            each terminal.
          </p>
        </header>

        <div className="mb-8 flex flex-wrap gap-3">
          <Link
            href="/tide"
            className="rounded-md bg-amber-400 px-4 py-2 font-mono text-sm font-semibold text-neutral-950 transition-colors hover:bg-amber-300"
          >
            Open cockpit
          </Link>
          <Link
            href="/docs/miadi-agent"
            className="rounded-md border border-neutral-700 px-4 py-2 font-mono text-sm text-neutral-300 transition-colors hover:border-neutral-500 hover:text-white"
          >
            Back to Miadi-Agent
          </Link>
        </div>

        <section className="space-y-4 border-t border-neutral-800 pt-6">
          <SectionTitle>One runtime, four parts</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {PARTS.map((p) => (
              <div key={p.name} className="rounded-md border border-neutral-800 bg-neutral-900/60 px-4 py-3">
                <div className="font-mono text-sm font-semibold text-white">{p.name}</div>
                <div className="font-mono text-xs text-neutral-500">{p.kind} · {p.where}</div>
                <p className="mt-2 text-sm leading-6 text-neutral-300">{p.what}</p>
              </div>
            ))}
          </div>
          <p className="text-sm leading-6 text-neutral-400">
            Install the runtime with <C>sudo apt install miadi-tide</C>, the package the orchestration kit
            ships: it carries <C>/usr/bin/tide</C> and the daemon&apos;s units, and{" "}
            <C>tide service install --now</C> turns them on: the daemon, the store prune timer and the
            agents-return timer. <C>miadi-terminal enable restore</C> (package <C>miadi-terminal</C>) does
            the same and also makes tmux start and restore its sessions at boot.
          </p>
        </section>

        <section className="mt-8 space-y-4 border-t border-neutral-800 pt-6">
          <SectionTitle>What each moment uses</SectionTitle>
          <div className="space-y-2">
            {MOMENTS.map(([moment, cli, cockpit]) => (
              <div key={moment} className="rounded-md border border-neutral-800 px-3 py-2 text-sm">
                <div className="text-neutral-100">{moment}</div>
                <div className="mt-1 grid gap-1 font-mono text-xs sm:grid-cols-2">
                  <span className="text-neutral-400">terminal: <span className="text-amber-300 break-words">{cli}</span></span>
                  <span className="text-neutral-400">cockpit: <span className="text-neutral-200">{cockpit}</span></span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-8 space-y-4 border-t border-neutral-800 pt-6">
          <SectionTitle>Steering is gated</SectionTitle>
          <p className="text-sm leading-6 text-neutral-300">
            A send types into a pane where an agent may run with every permission. The Python runtime
            and <C>@miadi/tide</C> apply the same three checks before any send:
          </p>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-neutral-300">
            <li>the target is a live pane of the running tmux or herdr;</li>
            <li><C>~/.miadi/navigator/config.yml</C> says <C>mode: controller</C> and its lease has not expired;</li>
            <li>stdin is a terminal, or a reviewed service set <C>TIDE_ALLOW_NON_INTERACTIVE_RUN=1</C>.</li>
          </ol>
          <p className="text-sm leading-6 text-neutral-300">
            The cockpit first checks who is asking: a writer token, an admin&apos;s own token, or a named
            person on the tailnet. That person is the consent, so checks 2 and 3 count as satisfied and
            check 1 still applies. Delivering a review needs <C>tide_deliver</C>, and pressing Enter after
            it also needs <C>tide_submit</C>, both given per person in /admin.
          </p>
        </section>

        <section className="mt-8 space-y-4 border-t border-neutral-800 pt-6">
          <SectionTitle>After a reboot</SectionTitle>
          <p className="text-sm leading-6 text-neutral-300">
            tmux saves every 15 minutes with the visible screens. Every Claude session writes a binding
            line with its pane. The daemon records the agent in each pane. When tmux restores, its hook
            runs <C>tide agents restore</C>: agents that were running come back with their launch alias
            and resume flag, 10 seconds apart, in this order:
          </p>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-neutral-300">
            <li>the standing duties, such as the mail watch;</li>
            <li>
              the sessions that a prompt scheduled with <C>tide schedule</C> waits for, due within 24 hours of
              the cut or overdue, the soonest due first;
            </li>
            <li>
              the sessions a person steered in the 24 hours before the cut, at most 6, those that were
              working first;
            </li>
            <li>the person&apos;s unsent drafts, typed back at their prompts without Enter;</li>
            <li>the other agents that were working: cut off mid-turn, busy or running a shell;</li>
            <li>
              after <C>MIADI_TIDE_IDLE_DELAY_SECONDS</C> (300 by default), the agents that were idle, so the
              working ones finish their turn first.
            </li>
          </ol>
          <p className="text-sm leading-6 text-neutral-300">
            The duties, the scheduled seats and the first wave do not wait for tmux to finish: <C>tide agents
            restore --lead</C> starts beside it and brings each back as soon as its shell waits at its
            prompt. A relaunch counts once its agent runs in the pane; a line the shell lost is typed once
            more, and a seat that still does not start is kept for the next restore. A session that shows a window of idle shells is switched to the window where its agent
            came back. A session cut off mid-turn is told what it was doing. An agent that had exited gets a note on
            its pane, and a session with no message for 7 days stays down until{" "}
            <C>tide agents recovery open</C>. Every minute <C>tide-agents-return.timer</C> brings back a
            session cut while tmux kept running and answers the folder trust prompt a resumed session&apos;s
            own command line already answered. Set the <C>MIADI_TIDE_*</C> values in{" "}
            <C>/etc/miadi/miadi.env</C>. Try it without touching anything:{" "}
            <C>tide agents restore --dry-run --force</C> (ironsilk 0.9.112 or later).
          </p>
        </section>

        <section className="mt-8 space-y-4 border-t border-neutral-800 pt-6">
          <SectionTitle>API routes</SectionTitle>
          <div className="space-y-2">
            {ROUTES.map(([path, method, what]) => (
              <div key={path} className="rounded-md border border-neutral-800 px-3 py-2">
                <div className="font-mono text-xs text-amber-300 break-words">{method} {path}</div>
                <div className="text-sm text-neutral-300">{what}</div>
              </div>
            ))}
          </div>
          <p className="text-sm leading-6 text-neutral-400">
            Every route checks access first (<C>lib/api-access.ts</C>): a token, a signed-in person, or a
            loopback or tailnet admission. The page itself never runs a command; it only calls these routes.
          </p>
        </section>

        <section className="mt-8 space-y-4 border-t border-neutral-800 pt-6">
          <SectionTitle>Read more</SectionTitle>
          <ul className="space-y-2 text-sm leading-6 text-neutral-300">
            <li>Teams, and starting a session on one: <Link href="/docs/miadi-agent/teams" className="text-amber-300 hover:underline">/docs/miadi-agent/teams</Link></li>
            <li>How the parts fit: <C>runtime/tide-runtime/docs/how-tide-helps-the-work.md</C></li>
            <li>Runtime behaviour: <C>runtime/tide-runtime/README.md</C></li>
            <li>Specifications: <C>rispecs/tide-runtime/STATUS.md</C>, <C>15-agent-continuity.spec.md</C>, <C>16-steering-clients-and-cockpit.spec.md</C></li>
            <li>Client and contract: <C>packages/tide/README.md</C>, <C>packages/tide-contract/README.md</C></li>
            <li>Academic grounding: <C>foundations/terminal-workspace-orchestration/</C>, <C>foundations/tide-runtime-tmuxai/</C></li>
          </ul>
        </section>

        <section className="mt-8 space-y-4 border-t border-neutral-800 pt-6">
          <SectionTitle>Issue map</SectionTitle>
          <div className="grid gap-2 sm:grid-cols-2">
            {ISSUE_REFS.map(([label, ref]) => (
              <div key={ref} className="rounded-md border border-neutral-800 bg-neutral-900/60 px-3 py-2">
                <div className="font-mono text-xs text-neutral-500">{label}</div>
                <div className="font-mono text-sm text-neutral-200">{ref}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function TideDocsPageDoor() {
  const door = await accessDoor("signed-in", "The tide documentation is for the people who work on this platform.")
  if (door) return door
  return <TideDocsPage />
}
