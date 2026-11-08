import type { EpisodeEvidence } from '@/lib/episode-data'
import { ArrowDown, ArrowUpRight, BookOpen, Bot, CheckCircle2, GitBranch, MessageSquareText, Play, ScrollText, Sparkles, Waypoints } from 'lucide-react'
import { InquiryDraft } from './inquiry-draft'
import { NarrativeMap } from './narrative-map'

const nav = [['screenwalk', 'Screenwalk'], ['episode', 'Episode 120'], ['community', 'Community'], ['real-work', 'Real work'], ['chronicle', 'Chronicle'], ['future', 'Shared future']]

const paths = [
  { id: 'plot', eyebrow: 'Narrative structure', title: 'Plot Threads', summary: 'Asterion vocabulary, three acts, tmux branches, and the shape of decisions.', color: 'green', icon: GitBranch, points: ['Thread definition', 'Three-act state machine', 'State Loom diagrams'] },
  { id: 'marks', eyebrow: 'Agreement & delivery', title: 'Marks', summary: 'Signed annotations connect intent, permissions, agreement, and the delivery workflow.', color: 'amber', icon: ScrollText, points: ['Plannotator marks', 'Permissions and flow', 'Delivery evidence'] },
  { id: 'jev', eyebrow: 'Learning from returns', title: 'Jev', summary: 'Agent evaluation keeps scores, corrections, evidence, and unanswered questions visible.', color: 'violet', icon: Bot, points: ['Predictions and scores', 'Tone and accountability', 'Revised questions'] },
]

export function EpisodeExperience({ evidence }: { evidence: EpisodeEvidence }) {
  return (
    <main className="min-h-screen bg-[#07090e] text-white">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#07090e]/85 backdrop-blur-xl">
        <nav className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 py-4" aria-label="Primary navigation">
          <a href="#screenwalk" className="font-serif text-lg tracking-[0.18em] text-cyan-100">MIADI <span className="text-xs text-white/50">FACTORY</span></a>
          <div className="hidden items-center gap-6 text-xs uppercase tracking-[0.16em] text-white/60 lg:flex">
            {nav.map(([href, label]) => <a key={href} href={`#${href}`} className="transition hover:text-white">{label}</a>)}
          </div>
          <a href="#explore" className="rounded-full border border-cyan-200/40 px-4 py-2 text-xs uppercase tracking-wider text-cyan-100 hover:bg-cyan-200/10">Explore</a>
        </nav>
      </header>

      <section id="screenwalk" className="relative min-h-[760px] overflow-hidden pt-24">
        <img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Image-FDF40257-C9pxFeNQ2zEMWyZcNLP2fCsk6ZPO8A.jpeg" alt="Miadi Factory fantasy workshop overlooking a luminous coastal city" className="absolute inset-0 size-full object-cover opacity-55" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(7,9,14,.15),rgba(7,9,14,.72)_62%,#07090e)]" />
        <div className="relative mx-auto flex max-w-7xl flex-col items-center px-5 pb-20 pt-12 text-center">
          <p className="mb-5 text-xs uppercase tracking-[0.38em] text-cyan-100/80">Screen Walk · Episode 120</p>
          <h1 className="max-w-4xl font-serif text-5xl leading-[.95] tracking-tight text-balance md:text-7xl">Follow the story.<br /><em className="font-normal text-amber-100">Inspect the evidence.</em></h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-white/70 md:text-lg">A living research trace through plot threads, signed marks, agent reflection, and the possibilities that emerge next.</p>
          <a href="https://youtu.be/HMXMDDe3HIA" target="_blank" rel="noreferrer" className="group mt-10 flex items-center gap-4 rounded-full border border-white/20 bg-black/45 py-2 pl-2 pr-6 backdrop-blur-md transition hover:border-white/50">
            <span className="grid size-12 place-items-center rounded-full bg-white text-black transition group-hover:scale-105"><Play fill="currentColor" aria-hidden="true" /></span>
            <span className="text-left"><span className="block text-sm font-semibold">Watch the screenwalk</span><span className="text-xs text-white/50">Open Episode 120 on YouTube</span></span>
          </a>
          <a href="#episode" className="mt-16 flex flex-col items-center gap-2 text-xs uppercase tracking-[0.2em] text-white/50">Enter the trace <ArrowDown aria-hidden="true" /></a>
        </div>
      </section>

      <section id="episode" className="mx-auto max-w-7xl px-5 py-24">
        <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div><p className="section-kicker">Three luminous paths</p><h2 className="section-title">The episode branches here.</h2></div>
          <p className="max-w-md text-sm leading-6 text-white/55">Each path reveals a different layer of the same work. Follow one, then return to see how it changes the whole.</p>
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          {paths.map((path) => { const Icon = path.icon; return <article key={path.id} id={path.id} className={`path-card path-${path.color}`}>
            <div className="flex items-center justify-between"><Icon aria-hidden="true" /><span className="text-[10px] uppercase tracking-[0.22em] text-white/45">{path.eyebrow}</span></div>
            <div><h3 className="font-serif text-4xl">{path.title}</h3><p className="mt-3 min-h-16 text-sm leading-6 text-white/60">{path.summary}</p></div>
            <ul className="flex flex-col gap-3 text-sm">{path.points.map((point) => <li key={point} className="flex items-center gap-3"><CheckCircle2 aria-hidden="true" />{point}</li>)}</ul>
            <a href="#real-work" className="mt-auto inline-flex items-center gap-2 text-sm font-semibold">Follow this path <ArrowDown aria-hidden="true" /></a>
          </article> })}
        </div>
      </section>

      <section id="real-work" className="border-y border-white/10 bg-[#0b0f16] py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-[.8fr_1.2fr] lg:items-center">
          <div><p className="section-kicker">State Loom</p><h2 className="section-title">The story is a system.</h2><p className="mt-5 max-w-lg leading-7 text-white/55">Drag the canvas, zoom in, and trace how the episode moves from one shared event into parallel forms of understanding.</p></div>
          <NarrativeMap />
        </div>
      </section>

      <section id="chronicle" className="mx-auto max-w-7xl px-5 py-24">
        <div className="mb-12"><p className="section-kicker">Evidence room</p><h2 className="section-title">What actually happened.</h2></div>
        <div className="grid gap-5 lg:grid-cols-2">
          <article className="evidence-card">
            <div className="flex items-start justify-between gap-4"><div><p className="evidence-label">Langfuse · observation hierarchy</p><h3 className="mt-2 text-xl font-semibold">Trace 94e83f…e120</h3></div><Status live={evidence.langfuse.status === 'live'} /></div>
            <div className="mt-7 flex flex-col gap-3">{evidence.langfuse.observations.slice(0, 6).map((item) => <div key={item.id} className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/[.025] p-3"><Waypoints aria-hidden="true" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{item.name}</p><p className="mt-1 text-xs text-white/40">{item.type} · {item.duration}</p></div></div>)}</div>
          </article>
          <div className="flex flex-col gap-5">
            <article className="evidence-card">
              <div className="flex items-start justify-between gap-4"><div><p className="evidence-label">Managed prompt</p><h3 className="mt-2 break-words text-lg font-semibold">{evidence.langfuse.prompt.name}</h3></div><Status live={evidence.langfuse.status === 'live'} /></div>
              <p className="mt-5 text-sm text-white/55">Version {evidence.langfuse.prompt.version} · {evidence.langfuse.prompt.type} · {evidence.langfuse.prompt.labels.join(', ') || 'unlabeled'}</p>
              <p className="mt-3 text-xs leading-5 text-white/35">Prompt contents remain server-side; only safe version metadata is shown.</p>
            </article>
            <article className="evidence-card">
              <div className="flex items-start justify-between gap-4"><div><p className="evidence-label">GitHub continuity</p><h3 className="mt-2 text-xl font-semibold">Issue #{evidence.github.issue.number}</h3></div><Status live={evidence.github.status === 'live'} /></div>
              <p className="mt-5 text-sm leading-6 text-white/65">{evidence.github.issue.title}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs text-white/45"><span>{evidence.github.issue.state}</span><span>·</span><span>{evidence.github.issue.comments} comments</span></div>
              <a href={evidence.github.issue.url} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-2 text-sm text-cyan-200">View read-only source <ArrowUpRight aria-hidden="true" /></a>
            </article>
          </div>
        </div>
      </section>

      <section id="explore" className="bg-[#0d1018] py-24">
        <div className="mx-auto max-w-7xl px-5"><p className="section-kicker">Choose your next exploration</p><h2 className="section-title">Keep the trace moving.</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[['#chronicle','Go deeper in Langfuse','Traces, observations, and sessions.',Waypoints],['#chronicle','Prompt management','Versioned prompts without exposing content.',Sparkles],['#real-work','Diagrams with State Loom','Narrative state and branch diagrams.',GitBranch],['#community','Research team','Steward continuity across each return.',MessageSquareText]].map(([href,title,copy,Icon]) => { const I = Icon as typeof Waypoints; return <a key={String(title)} href={String(href)} className="explore-card"><I aria-hidden="true" /><h3>{String(title)}</h3><p>{String(copy)}</p><ArrowUpRight aria-hidden="true" className="mt-auto" /></a>})}
          </div>
        </div>
      </section>

      <section id="community" className="mx-auto grid max-w-7xl gap-12 px-5 py-24 lg:grid-cols-2 lg:items-start">
        <div><p className="section-kicker">A proposed research team</p><h2 className="section-title">Continuity needs caretakers.</h2><p className="mt-5 max-w-xl leading-7 text-white/55">A small team can keep traces legible, prompts versioned, evidence connected, and questions alive between episodes.</p>
          <div className="mt-8 grid gap-3 sm:grid-cols-3">{[['Mia','Coordinates'],['Jev','Evaluates'],['Researchers','Continue']].map(([name,role]) => <div key={name} className="rounded-xl border border-white/10 bg-white/[.03] p-4"><p className="font-serif text-xl">{name}</p><p className="mt-1 text-xs uppercase tracking-wider text-white/40">{role}</p></div>)}</div>
        </div>
        <article id="future" className="rounded-2xl border border-cyan-200/20 bg-cyan-100/[.035] p-6 md:p-8"><div className="mb-6 flex items-center gap-3"><BookOpen aria-hidden="true" className="text-cyan-200" /><div><p className="evidence-label">Your idea here</p><h3 className="text-xl font-semibold">Draft a future inquiry</h3></div></div><InquiryDraft /></article>
      </section>

      <footer className="border-t border-white/10 px-5 py-10 text-center text-xs uppercase tracking-[0.2em] text-white/35">A conversation can become a story, a system, and an invitation.</footer>
    </main>
  )
}

function Status({ live }: { live: boolean }) { return <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${live ? 'border-emerald-300/30 bg-emerald-300/10 text-emerald-200' : 'border-amber-200/30 bg-amber-200/10 text-amber-100'}`}>{live ? 'Live' : 'Demonstration'}</span> }
