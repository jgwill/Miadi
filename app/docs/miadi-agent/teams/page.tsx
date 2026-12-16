import Link from "next/link"
import { accessDoor } from "@/components/community/access-door"
import { loadTeams, type TeamDefinition } from "@/lib/factory-teams"
import { pageTitle } from "@/lib/page-title"

export const metadata = {
  title: pageTitle("Teams"),
  description: "Which team an agent session belongs to, and how to start a tmux session on one with Claude waiting for your prompt",
}

// The list is read when the page is opened, never at build: a team named this
// morning is on it this afternoon.
export const dynamic = "force-dynamic"

const RULES = [
  ["declared", "the tmux session option @miadi-team, or MIADI_TEAM in the agent's environment"],
  ["session", "the session's name is in the team's sessions"],
  ["folder", "the session works in one of the team's folders or below it; the longest folder wins"],
  ["name", "one of the team's name_patterns matches the session's name"],
  ["unassigned", "none of the above"],
]

const TMUX_STEPS = [
  "tmux new-session -d -s t1-tide-url-return -c /a/src/Miadi",
  "tmux set-option -t =t1-tide-url-return: @miadi-team T1",
  "tmux respawn-pane -k -t =t1-tide-url-return: \"bash -ic 'claude; exec bash -i'\"",
  "tmux attach -t t1-tide-url-return",
]

function SectionTitle({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <h2 id={id} className="font-mono text-sm font-semibold uppercase tracking-[0.14em] text-neutral-400">
      {children}
    </h2>
  )
}

function C({ children }: { children: React.ReactNode }) {
  return <code className="text-amber-300 break-words">{children}</code>
}

function Block({ children }: { children: React.ReactNode }) {
  return (
    <pre className="overflow-x-auto rounded-md border border-neutral-800 bg-neutral-900/80 px-3 py-2 font-mono text-xs leading-6 text-amber-200">
      {children}
    </pre>
  )
}

function TeamCard({ team }: { team: TeamDefinition }) {
  const rows: [string, string[]][] = [
    ["sessions", team.sessions],
    ["folders", team.folders],
    ["name patterns", team.name_patterns],
  ]
  return (
    <div id={team.id} className="scroll-mt-6 rounded-md border border-neutral-800 bg-neutral-900/60 px-4 py-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono text-sm font-semibold text-white">{team.id}</span>
        <span className="text-sm text-neutral-100">{team.name ?? "unnamed"}</span>
        {team.level && <span className="font-mono text-xs text-neutral-500">{team.level}</span>}
      </div>
      <p className="mt-2 text-sm leading-6 text-neutral-300">
        Led by {team.human_lead ?? "no one named"} and {team.agent_lead ?? "no agent named"} (agent).
      </p>
      <div className="mt-2 font-mono text-xs text-neutral-400">
        start one: <span className="text-amber-300">mct new {team.id} {team.id.toLowerCase()}-&lt;topic&gt;</span>
      </div>
      <dl className="mt-2 space-y-1 text-xs">
        {rows.map(([label, items]) => (
          <div key={label} className="grid gap-1 sm:grid-cols-[7.5rem_1fr]">
            <dt className="font-mono text-neutral-500">{label}</dt>
            <dd className="break-words font-mono text-neutral-300">{items.length ? items.join(", ") : "none"}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function TeamsDocsPage() {
  const catalog = loadTeams()
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-12">
        <nav className="mb-6 font-mono text-xs text-neutral-500">
          <Link href="/docs/miadi-agent" className="hover:text-neutral-300 transition-colors">
            miadi-agent
          </Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-200">teams</span>
        </nav>

        <header className="mb-8">
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.18em] text-amber-400">miadi factory · teams</p>
          <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">Teams</h1>
          <p className="mt-4 text-sm leading-6 text-neutral-300">
            Every agent session belongs to one team, and each team has a human lead and an agent lead. The team
            is written in the session&apos;s binding line and shown on its bar in the Tide cockpit. This page reads
            the list each time it is opened, from <C>{catalog.file ?? "teams/teams.json"}</C>.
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
            href="/docs/miadi-agent/tide"
            className="rounded-md border border-neutral-700 px-4 py-2 font-mono text-sm text-neutral-300 transition-colors hover:border-neutral-500 hover:text-white"
          >
            Tide docs
          </Link>
        </div>

        <section className="space-y-4 border-t border-neutral-800 pt-6">
          <SectionTitle id="start">Start a session on a team</SectionTitle>
          <p className="text-sm leading-6 text-neutral-300">
            In the cockpit, open the <Link href="/tide?view=new" className="text-amber-300 hover:text-amber-200">New session</Link>{" "}
            tab and choose a team. Name the session, choose its folder, its agent and Remote Control, and give it a first
            prompt if you want one. The plan shows what will run, Start starts it, and its pane opens. In a terminal,{" "}
            <C>miadi-chronicle</C> has the same steps under <C>N</C>, and <C>mct new</C> with no arguments opens them.
          </p>
          <p className="text-sm leading-6 text-neutral-300">
            The session runs in one account of this host. Opening one of your own accounts above the teams chooses it, and
            the form&apos;s <C>Account</C> offers the others: the accounts you hold, and those of each person who gave you
            full trust. You give yours on <Link href="/me" className="text-amber-300 hover:text-amber-200">your profile</Link>. With no
            choice it is the account the cockpit runs in, and the form and the plan both say so. In another account the
            session&apos;s process, its agent&apos;s files and its first prompt are that account&apos;s, and its agent signs in
            with that account&apos;s own credentials.
          </p>
          <p className="text-sm leading-6 text-neutral-300">To name everything on one line in a terminal:</p>
          <ol className="list-decimal space-y-4 pl-5 text-sm leading-6 text-neutral-300">
            <li>
              Once per machine, install the command: <C>npm i -g @miadi/chronicle-tui</C>. It gives{" "}
              <C>mct</C>, short for <C>miadi-chronicle teams</C>.
            </li>
            <li>
              In the folder the work is in, name the team and the session:
              <Block>mct new T1 t1-tide-url-return-261021</Block>
              tmux opens the session, declares the team on it, starts Claude in its pane and attaches you. Type
              your prompt. Inside tmux it switches to the new session instead.
            </li>
            <li>
              Check it in the cockpit: the session&apos;s bar shows <C>T1 · Session continuity</C>. Its binding line
              says <C>&quot;team&quot;: &#123;&quot;id&quot;: &quot;T1&quot;, &quot;source&quot;: &quot;declared&quot;&#125;</C>.
            </li>
          </ol>
          <div className="space-y-1 text-sm leading-6 text-neutral-300">
            <div>Options of <C>mct new</C>:</div>
            <ul className="list-disc space-y-1 pl-5">
              <li><C>--cwd &lt;dir&gt;</C> where the session works (default: the current folder)</li>
              <li><C>--launch claudeyolochronicle</C> what starts the agent, run in an interactive shell so aliases work (default: <C>MIADI_TEAM_LAUNCH</C>, else <C>claude</C>)</li>
              <li><C>--no-launch</C> a shell alone · <C>-d</C> do not attach · <C>--dry-run</C> print the tmux commands, run nothing</li>
              <li><C>--no-name</C> leave out <C>-n &lt;session&gt;</C>, for an agent that is not Claude Code</li>
              <li><C>-a</C> attach once it starts, even after an earlier <C>-d</C></li>
            </ul>
          </div>
        </section>

        <section className="mt-8 space-y-4 border-t border-neutral-800 pt-6">
          <SectionTitle id="road">Start it here, take it on the road</SectionTitle>
          <p className="text-sm leading-6 text-neutral-300">
            Three things make a session ready for the Claude app on a phone without anyone waiting at the terminal:
          </p>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-neutral-300">
            <li>
              Its name. Claude starts with <C>-n &lt;session&gt;</C>, what <C>/rename</C> does, so the tmux session, the
              Claude session, the cockpit and the binding line all say the same name.
            </li>
            <li>
              <C>--remote</C> starts Claude with <C>--remote-control &lt;session&gt;</C>, what <C>/remote-control</C>{" "}
              does. The Claude app lists the session under that name once it is up.
            </li>
            <li>
              <C>--prompt &quot;…&quot;</C> or <C>--prompt-file &lt;file&gt;</C> is a primer. A helper waits until the
              agent has started (its binding line) and its screen holds still, pastes the primer and presses Enter.
              The primer is kept in <C>~/.miadi/primers/</C>, and <C>&lt;primer&gt;.sent</C> or{" "}
              <C>&lt;primer&gt;.failed</C> beside it says what happened. It is never on the agent&apos;s command line,
              so a launcher&apos;s own flags still apply and tide&apos;s restore after a reboot does not send it again.
            </li>
          </ul>
          <Block>{`mct new T1 t1-tide-url-return-261021 --remote -d "Read app/tide/AGENTS.md, then wait for me."`}</Block>
          <p className="text-sm leading-6 text-neutral-300">
            A mission prepared with <C>/miadi-run</C> starts the session instead of a primer:{" "}
            <C>--mission &lt;prompt&gt;.v&lt;N&gt; --authorized-by &lt;who&gt;</C>. The agent runs with{" "}
            <C>MIADI_RUN_MISSION</C>, so its binding line names the mission. Its first prompt is the brief, which has it
            read the pinned prompt version from the tracing provider. Once that is pasted, <C>miadi-run given</C>{" "}
            records the seat on the mission&apos;s trace. Your name is never assumed, so an agent starting a mission has
            to say whose word it acts on.
          </p>
          <Block>{`mct new T1 t1-x-261021 --remote --mission miadiRun-2610211800-t1-x.v2 --authorized-by Guillaume`}</Block>
          <p className="text-sm leading-6 text-neutral-300">
            On gaia, <C>scripts/fn_miadi.sh</C> sets <C>MIADI_TEAM_LAUNCH=miadia2</C> (Claude with every plugin) and
            has two shortcuts. <C>mctgo [-a] &lt;team&gt; &lt;session&gt; [&quot;primer&quot;]</C> does all of the above
            and leaves you where you are (<C>-a</C> attaches); it takes <C>--mission</C> too.{" "}
            <C>mctsh &lt;team&gt; &lt;session&gt;</C> opens a shell alone on the team. Both say what they do and list
            the teams with <C>--help</C>.
          </p>
        </section>

        <section className="mt-8 space-y-4 border-t border-neutral-800 pt-6">
          <p className="text-sm leading-6 text-neutral-300">
            <C>mct list</C> says what each team is for, in a line or two of its own words. <C>mct</C> lists every
            team with its live sessions. <C>mct T1</C> prints one team: how a session joins
            it, its live sessions, and its section of the kit&apos;s <C>teams/README.md</C> (what it makes, uses, and
            needs next). <C>mct --help</C> says all of this in the terminal. In the cockpit, the{" "}
            <C>＋ session on a team</C> button in the header copies each team&apos;s command.
          </p>
          <p className="text-sm leading-6 text-neutral-400">
            Without <C>mct</C>, the same four steps by hand. The team is declared before the agent starts, because the
            binding line reads it once, when the agent&apos;s session starts:
          </p>
          <Block>{TMUX_STEPS.join("\n")}</Block>
        </section>

        <section className="mt-8 space-y-4 border-t border-neutral-800 pt-6">
          <SectionTitle id="teams">The teams</SectionTitle>
          {catalog.error ? (
            <p className="text-sm leading-6 text-red-300">
              This host could not read the list ({catalog.error}
              {catalog.file ? `: ${catalog.file}` : ""}). Set <C>MIADI_TEAMS_FILE</C> or{" "}
              <C>MIADI_ORCHESTRATION_KIT_ROOT</C> for the Miadi service.
            </p>
          ) : (
            <div className="space-y-3">
              {catalog.teams.map((team) => (
                <TeamCard key={team.id} team={team} />
              ))}
            </div>
          )}
        </section>

        <section className="mt-8 space-y-4 border-t border-neutral-800 pt-6">
          <SectionTitle id="rules">How a session gets its team</SectionTitle>
          <p className="text-sm leading-6 text-neutral-300">The first rule that answers wins, in this order:</p>
          <div className="space-y-2">
            {RULES.map(([rule, what]) => (
              <div key={rule} className="grid gap-1 rounded-md border border-neutral-800 px-3 py-2 text-sm sm:grid-cols-[7.5rem_1fr]">
                <span className="font-mono text-xs text-amber-300">{rule}</span>
                <span className="text-neutral-300">{what}</span>
              </div>
            ))}
          </div>
          <p className="text-sm leading-6 text-neutral-300">
            The team badge on a session&apos;s bar in the cockpit changes the declaration, or removes it so the session
            follows the rules again. Every change is one line in the factory&apos;s <C>team-assignments.jsonl</C>.
          </p>
        </section>

        <section className="mt-8 space-y-4 border-t border-neutral-800 pt-6">
          <SectionTitle>Not built yet</SectionTitle>
          <p className="text-sm leading-6 text-neutral-300">
            A team does not change what the agent loads: every team starts with the same launcher. Plugins per team
            are step P5 in the kit&apos;s <C>teams/README.md</C>. Naming a new team, or moving a session&apos;s folder
            into a team, is a change to <C>teams.json</C> and its README together.
          </p>
        </section>

        <section className="mt-8 space-y-4 border-t border-neutral-800 pt-6">
          <SectionTitle>Read more</SectionTitle>
          <ul className="space-y-2 text-sm leading-6 text-neutral-300">
            <li>Each team&apos;s story, work and next steps: <C>jgwill/miadi-orchestration-kit</C> <C>teams/README.md</C></li>
            <li>The command: <C>packages/chronicle-tui/README.md</C> (Teams)</li>
            <li>The rules in the cockpit: <C>lib/factory-teams.ts</C>, <C>app/api/tide/teams</C></li>
            <li>Issues: <C>jgwill/Miadi#817</C>, <C>jgwill/miadi-orchestration-kit#56</C></li>
          </ul>
        </section>
      </div>
    </main>
  )
}

// Gated where it renders, as the tide docs are (jgwill/Miadi#712).
export default async function TeamsDocsPageDoor() {
  const door = await accessDoor("signed-in", "The teams documentation is for the people who work on this platform.")
  if (door) return door
  return <TeamsDocsPage />
}
