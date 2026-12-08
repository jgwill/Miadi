/**
 * /weaverbird?address=<address>: a drawing kept in a repository (`rise://`) or an episode
 * (`miadi-chronicle://<episode>/diagrams/<file>`), on the canvas (rispecs/weaverbird/SPEC.md,
 * rispecs/shared-drawing/SPEC.md phase 2). An episode's drawing shows its marks, to read, and
 * opens full screen in the room, where marks are made. The page a person opens, signed in at /me; the agent's door is
 * GET /api/weaverbird/drawing, and both pass the same gate (lib/weaverbird/access.ts). The
 * request's own headers are what the gate reads: the identity cookie, or a bearer token sent by
 * an agent's browser.
 */

import type { Metadata } from "next"
import { headers } from "next/headers"
import { Archive, ArrowDownToLine, ArrowRight, ArrowUpRight, CircleCheck, CircleDashed, CircleSlash, DoorOpen, FileCode2, FolderGit2, GitBranch, GitCommitHorizontal, GitPullRequest, Info, KeyRound, Library, Link2, LogIn, MessageSquareText, Pin, Reply, Shapes, TriangleAlert, Waypoints } from "lucide-react"
import type { Mark } from "@miadi/stateloom-protocol"
import { FONT_MONO, FONT_SANS, PALETTE } from "@/app/chronicle/lib/theme"
import { pageTitle } from "@/lib/page-title"
import { requireWeaverbirdReader } from "@/lib/weaverbird/access"
import type { EpisodeDrawing } from "@/lib/weaverbird/episode-drawing"
import { openDrawing, type WeaverbirdDrawing } from "@/lib/weaverbird/open"
import { weaverbirdKind, type RepoDrawing, type WeaverbirdKind } from "@/lib/weaverbird/repo-drawing"
import { CopyLine, WeaverbirdBoard } from "./WeaverbirdBoard"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: pageTitle("Weaverbird") }

const EXAMPLE = "rise://jgwill/Miadi/rispecs/shorts-registration/shorts-registration.erdf.json@pull/1195"
const EPISODE_EXAMPLE = "miadi-chronicle://550/diagrams/screenwalk.erdf.json"
/** How many marks the page lists; the rest are read in the room. */
const MARKS_SHOWN = 12
/** A mark's status as a glyph and its word (the signature's states). */
const MARK_STATE = {
  open: { Icon: CircleDashed, word: "open", color: PALETTE.text },
  answered: { Icon: CircleCheck, word: "answered", color: PALETTE.textDim },
  // Resolved stays in the file as a record (Spec 83).
  resolved: { Icon: Archive, word: "resolved", color: PALETTE.faint },
} as const
const MARK_KIND: Record<string, string> = { comment: "comment", question: "question", looks_good: "looks good", delete: "asks to delete" }
const KIND_WORD: Record<WeaverbirdKind, string> = { machine: "state machine", erd: "data", sequence: "scenario", decision: "decision model", system: "system" }
const SOUTH_INK = "#ff7b72"
/** How the drawing was found, as a glyph and its word (critic U10). A recorded commit is not the drawing as it is now: south ink. */
const FOUND = {
  asked: { Icon: Pin, word: "as asked", color: PALETTE.faint },
  "pull-request": { Icon: GitPullRequest, word: "on its pull request", color: PALETTE.faint },
  "default-branch": { Icon: GitBranch, word: "on the default branch", color: PALETTE.faint },
  "recorded-commit": { Icon: GitCommitHorizontal, word: "at a recorded commit, not where it lives now", color: SOUTH_INK },
} as const

/**
 * The agent's whole request as a command a shell runs: the token's header, the host this page
 * answered on, and the address (`:`, `/` and `@` stay readable in a query). Second pass U10,
 * third pass U30.
 */
function agentLine(origin: string, address: string | null) {
  const q = address ? encodeURIComponent(address).replace(/%2F/g, "/").replace(/%3A/g, ":").replace(/%40/g, "@") : "RISE_ADDRESS"
  return `curl -H "Authorization: Bearer $MIADI_PERSON_TOKEN" "${origin}/api/weaverbird/drawing?address=${q}"`
}

async function originOf() {
  const h = await headers()
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost"
  const local = /^(127\.|localhost|\[::1\])/.test(host)
  return `${h.get("x-forwarded-proto") ?? (local ? "http" : "https")}://${host}`
}

/** File names and addresses inside a sentence, set in mono (second pass U12). */
function withMono(text: string) {
  return text.split(/(rise:\/\/[^\s,]+|miadi-chronicle:\/\/[^\s,]+|[^\s,]*\.(?:smdf|erdf|sqdf|dmdf|sysdf)\.json|@[^\s,]+)/).map((part, i) =>
    i % 2 ? (
      <code key={i} style={{ fontFamily: FONT_MONO, fontSize: "0.9em" }}>
        {part}
      </code>
    ) : (
      part
    ),
  )
}

/** The address asked for, on one line cut at its start so its file shows, whole in `title` (fourth pass U41, U47). */
function AddressLine({ address }: { address: string }) {
  return (
    <div style={{ marginTop: 6, display: "flex", gap: 6, minWidth: 0, color: PALETTE.faint, fontSize: 13 }}>
      <span style={{ flex: "0 0 auto" }}>Asked for:</span>
      <code title={address} style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.textDim, minWidth: 0, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", direction: "rtl", textAlign: "left" }}>
        {"\u200e" + address + "\u200e"}
      </code>
    </div>
  )
}

/** A system's members, each by its own address beside the system, at the system's pin (fourth pass U42). An episode's members are files beside it. */
function membersOf(drawing: WeaverbirdDrawing): { path: string; address: string; kind: WeaverbirdKind }[] {
  const members = (drawing.definition as { members?: { path?: unknown }[] }).members
  if (!Array.isArray(members)) return []
  const [base, pin] = drawing.address.split("@")
  const dir = base.slice(0, base.lastIndexOf("/") + 1)
  return members.flatMap((m) => {
    const path = typeof m?.path === "string" ? m.path : ""
    const kind = path && !path.includes("..") && !(drawing.from === "episode" && path.includes("/")) ? weaverbirdKind(path) : null
    return kind ? [{ path, kind, address: `${dir}${path}${pin ? `@${pin}` : ""}` }] : []
  })
}

/** How much the drawing holds, as a fact (second pass U2). */
function countsOf(kind: WeaverbirdKind, definition: unknown): string | null {
  const d = definition as { entities?: unknown[]; relationships?: unknown[]; participants?: unknown[]; messages?: unknown[] }
  if (kind === "erd" && Array.isArray(d.entities)) return `${d.entities.length} entities, ${d.relationships?.length ?? 0} relations`
  if (kind === "sequence" && Array.isArray(d.participants)) return `${d.participants.length} participants, ${d.messages?.length ?? 0} messages`
  return null
}

type View =
  | { kind: "signin" }
  | { kind: "forbidden"; message: string }
  | { kind: "empty" }
  | { kind: "refused"; status: number; error: string; checked?: string[]; hint?: string; room?: { url: string; number: number } }
  | { kind: "drawing"; drawing: WeaverbirdDrawing }

/**
 * The row shape of app/chronicle/components/Reference.tsx (`ROW`, `ROW_CLASS`), written here: that
 * module is a client module, and a constant imported from it into this server page arrives as a
 * client reference, not as the style.
 */
const ROW = {
  display: "flex", alignItems: "center", gap: 8, minWidth: 0, minHeight: 40, boxSizing: "border-box",
  padding: "3px 3px 3px 10px", border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10,
} as const
const ROW_CLASS = "miadi-row"

const ICON_BUTTON = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "0 0 auto",
  width: 34, height: 34, borderRadius: 9, border: `1px solid ${PALETTE.border}`,
} as const

async function viewFor(address: string): Promise<View> {
  const request = new Request("http://weaverbird.local/weaverbird", { headers: await headers() })
  const gate = await requireWeaverbirdReader(request)
  if (gate.response) {
    if (gate.response.status === 401) return { kind: "signin" }
    const body = (await gate.response.json().catch(() => ({}))) as { message?: string; error?: string }
    if (gate.response.status === 403) return { kind: "forbidden", message: body.message ?? "Your role does not open drawings in Weaverbird." }
    return { kind: "refused", status: gate.response.status, error: body.error ?? "The factory could not say who you are." }
  }
  if (!address) return { kind: "empty" }
  const result = await openDrawing(address, request)
  if (!result.ok) return { kind: "refused", status: result.status, error: result.error, hint: result.hint, checked: result.checked, room: result.room }
  return { kind: "drawing", drawing: result.drawing }
}

/** A notice. `plain` drops the row's border and fill, so an explanation never reads as a field (second pass U8). */
function Notice({ icon, children, tone = PALETTE.textDim, plain = false }: { icon: React.ReactNode; children: React.ReactNode; tone?: string; plain?: boolean }) {
  const shape = plain ? { display: "flex", gap: 8, padding: "2px 0 2px 11px" } : { ...ROW, padding: "9px 12px 9px 10px" }
  return (
    <div className={plain ? undefined : ROW_CLASS} style={{ ...shape, alignItems: "flex-start", color: tone, fontSize: 14, lineHeight: 1.45 }}>
      <span style={{ flex: "0 0 auto", display: "inline-flex", paddingTop: 2 }}>{icon}</span>
      <div style={{ minWidth: 0 }}>{children}</div>
    </div>
  )
}

/** An outbound row: kind icon and word, the identity in gold (it is the link), ArrowUpRight in the action column (U35). */
function OpenRow({ href, icon, kind, words, label, external = false, here = false }: { href: string; icon: React.ReactNode; kind: string; words: string; label: string; external?: boolean; here?: boolean }) {
  const Action = here ? ArrowRight : ArrowUpRight
  return (
    <a href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})} className={`${ROW_CLASS} miadi-press`} style={{ ...ROW, textDecoration: "none", fontFamily: FONT_MONO, fontSize: 11 }} title={label} aria-label={label}>
      <span style={{ flex: "0 0 auto", display: "inline-flex", color: PALETTE.faint }}>{icon}</span>
      <span style={{ color: PALETTE.faint, flex: "0 0 auto" }}>{kind}</span>
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0, flex: 1, direction: "rtl", textAlign: "left", color: PALETTE.accent }}>{"\u200e" + words + "\u200e"}</span>
      <span style={{ ...ICON_BUTTON, color: PALETTE.accent }} aria-hidden>
        <Action size={16} strokeWidth={1.9} />
      </span>
    </a>
  )
}

/** Where a repository's drawing was read: repository, ref, commit, how it was found, its pull request. */
function RepoFacts({ drawing }: { drawing: RepoDrawing }) {
  const f = FOUND[drawing.source.found]
  return (
    <>
      <span>{drawing.source.repository}</span>
      <span title={drawing.source.ref}>{drawing.source.ref}</span>
      <span title={drawing.source.commit}>{drawing.source.commit.slice(0, 8)}</span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: f.color }}>
        <f.Icon size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
        {f.word}
      </span>
      {drawing.source.pull && (
        <a
          href={drawing.source.pull.url}
          target="_blank"
          rel="noreferrer"
          title={`Open pull request #${drawing.source.pull.number} on GitHub, in a new tab${drawing.source.pull.title ? `: ${drawing.source.pull.title}` : ""}`}
          aria-label={`Open pull request #${drawing.source.pull.number} on GitHub, in a new tab`}
          // The link and its arrow, with a 35 px touch target that keeps the line's height (third pass U24).
          style={{ color: PALETTE.accent, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 2, padding: "9px 6px", margin: "-9px -6px" }}
          className="miadi-press"
        >
          #{drawing.source.pull.number}
          <ArrowUpRight size={12} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
        </a>
      )}
    </>
  )
}

/** Where an episode's drawing is kept: the episode, its marks, and the other episodes its number names. */
function EpisodeFacts({ drawing }: { drawing: EpisodeDrawing }) {
  const open = drawing.marks.filter((m) => m.status === "open").length
  const count = drawing.marks.length
  const alternates = drawing.source.alternates ?? []
  return (
    <>
      <span title={drawing.source.episode}>episode {drawing.source.number}</span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
        <MessageSquareText size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
        {count === 0 ? "no marks" : `${count} ${count === 1 ? "mark" : "marks"}`}
      </span>
      {/* The one state that waits on a person: its glyph, read first (critic, phase 2, U4). */}
      {open > 0 && (
        <a
          href="#weaverbird-marks-card"
          className="miadi-press"
          title={`Go to the ${open} open ${open === 1 ? "mark" : "marks"} under the drawing`}
          aria-label={`Go to the ${open} open ${open === 1 ? "mark" : "marks"} under the drawing`}
          style={{ display: "inline-flex", alignItems: "center", gap: 4, color: PALETTE.accent, textDecoration: "none", padding: "9px 6px", margin: "-9px -6px" }}
        >
          <CircleDashed size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          {open} open
          <ArrowDownToLine size={12} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
        </a>
      )}
      {count > 0 && open === 0 && (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <CircleCheck size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          none open
        </span>
      )}
      {alternates.length > 0 && (
        <span title={[drawing.source.episode, ...alternates].join("\n")} style={{ display: "inline-flex", alignItems: "center", gap: 4, color: SOUTH_INK }}>
          <TriangleAlert size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          first by folder name of {alternates.length + 1} episodes numbered {drawing.source.number}
        </span>
      )}
    </>
  )
}

const glyph = (Icon: typeof LogIn, color: string = PALETTE.faint) => <Icon size={16} strokeWidth={1.9} color={color} aria-hidden style={{ flex: "0 0 auto" }} />
const STATE_RANK: Record<string, number> = { open: 0, answered: 1, resolved: 2 }

/**
 * One mark, to read: its state, who left it, what it asks, what it points at, and an action that
 * opens its thread in the room, where it is answered. An open mark shows whole; the others are cut
 * at three lines and read whole in the room (critic, phase 2, U3).
 */
function MarkRow({ mark, href, label }: { mark: Mark; href: string; label: string }) {
  const state = MARK_STATE[mark.status] ?? MARK_STATE.open
  const replies = mark.replies?.length ?? 0
  const pointed = mark.elements && mark.elements.length > 0 ? mark.elements.join(", ") : mark.region ? "an area of the drawing" : null
  const clamp = mark.status === "open" ? {} : { display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" as const, overflow: "hidden" }
  // One shape at every width: who and when on the first line, what it is and what it points at on the last (critic, second pass U6).
  const about = [MARK_KIND[mark.kind] ?? mark.kind, state.word, ...(replies > 0 ? [`${replies} ${replies === 1 ? "reply" : "replies"}`] : []), ...(pointed ? [`on ${pointed}`] : [])].join(" · ")
  const Action = mark.status === "open" ? Reply : ArrowUpRight
  return (
    <div className={ROW_CLASS} style={{ ...ROW, alignItems: "flex-start", padding: "8px 3px 8px 10px" }}>
      <span title={state.word} style={{ flex: "0 0 auto", display: "inline-flex", paddingTop: 2 }}>
        {glyph(state.Icon, state.color)}
      </span>
      <div style={{ minWidth: 0, flex: 1, display: "grid", gap: 3 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, minWidth: 0 }}>
          <span style={{ color: PALETTE.textDim, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{mark.author.name}</span>
          <span title={mark.at} style={{ color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 11.5, flex: "0 0 auto" }}>
            {mark.author.role === "agent" ? "agent · " : ""}
            {mark.at.slice(0, 10)}
          </span>
        </div>
        <div style={{ color: PALETTE.text, fontSize: 14, lineHeight: 1.45, overflowWrap: "anywhere", ...clamp }}>{mark.text}</div>
        <div title={about} style={{ color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {about}
        </div>
      </div>
      <a href={href} className="miadi-press" title={label} aria-label={label} style={{ ...ICON_BUTTON, color: PALETTE.accent }}>
        <Action size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
      </a>
    </div>
  )
}

/** The row to the episode's room: full screen for a kind the room shows, where marks are made and answered. Above the board (critic, phase 2, U2 and U5). */
function RoomRow({ drawing }: { drawing: EpisodeDrawing }) {
  const s = drawing.source
  const shared = (s.alternates ?? []).length > 0
  const others = (s.alternates ?? []).map((folder) => (
    <OpenRow
      key={folder}
      href={`/weaverbird?address=${encodeURIComponent(`miadi-chronicle://${folder}/diagrams/${s.file}`)}`}
      here
      icon={glyph(Library)}
      kind={`also ${s.number}`}
      words={folder}
      label={`Open ${s.file} in the other episode numbered ${s.number}, ${folder}; this page opened ${s.episode}, the first by folder name`}
    />
  ))
  const room = s.full ? (
    <OpenRow href={s.url} icon={glyph(DoorOpen)} kind={`room ${s.number}`} words={shared ? s.episode : s.file} label={`Open ${s.file} full screen in episode ${s.number}'s room, where marks are made and answered`} />
  ) : (
    <OpenRow href={s.url} icon={glyph(DoorOpen)} kind="room" words={`episode ${s.number}`} label={`Open episode ${s.number}'s room; the room does not show a ${KIND_WORD[drawing.kind]} full screen`} />
  )
  return (
    <>
      {room}
      {others}
    </>
  )
}

/** The marks left on an episode's drawing, open ones first, in a card of their own (critic, phase 2, U7 and U10). */
function MarksCard({ drawing }: { drawing: EpisodeDrawing }) {
  const s = drawing.source
  const marks = [...drawing.marks].sort((a, b) => (STATE_RANK[a.status] ?? 0) - (STATE_RANK[b.status] ?? 0) || a.at.localeCompare(b.at))
  if (marks.length === 0) return null
  const room = s.url.split("?")[0]
  const more = marks.length - MARKS_SHOWN
  return (
    <section id="weaverbird-marks-card" aria-labelledby="weaverbird-marks" style={{ scrollMarginTop: 12, border: `1px solid ${PALETTE.border}`, borderRadius: 10, background: PALETTE.card, padding: 10, display: "grid", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap", paddingLeft: 1 }}>
        <h3 id="weaverbird-marks" style={{ margin: 0, fontSize: 14, fontWeight: 700, color: PALETTE.text }}>
          Marks
        </h3>
        <span style={{ color: PALETTE.faint, fontSize: 13 }}>read here, made and answered in the room</span>
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
        {marks.slice(0, MARKS_SHOWN).map((m) => (
          <li key={m.id}>
            <MarkRow
              mark={m}
              href={`${room}?mark=${encodeURIComponent(m.id)}`}
              label={`${m.status === "open" ? "Answer" : "Open the thread of"} ${m.author.name}'s ${MARK_KIND[m.kind] ?? m.kind} of ${m.at.slice(0, 10)} in episode ${s.number}'s room`}
            />
          </li>
        ))}
      </ul>
      {more > 0 && <OpenRow href={s.url} icon={glyph(MessageSquareText)} kind="room" words={`${more} more ${more === 1 ? "mark" : "marks"}`} label={`Read the other ${more} marks in episode ${s.number}'s room`} />}
    </section>
  )
}

/** Two examples, named as examples (critic, second pass U4): one kept in a repository, one in an episode. */
function Examples({ repository, episode }: { repository: string; episode: string }) {
  return (
    <section aria-labelledby="weaverbird-examples" style={{ display: "grid", gap: 8, marginTop: 4 }}>
      <h3 id="weaverbird-examples" style={{ margin: "0 0 0 11px", color: PALETTE.faint, fontSize: 13, fontWeight: 600 }}>
        Examples
      </h3>
      <OpenRow href={repository} here icon={glyph(FolderGit2)} kind="repository" words={EXAMPLE} label={`Open an example drawing kept in a repository: ${EXAMPLE}`} />
      <OpenRow href={episode} here icon={glyph(Library)} kind="episode" words={EPISODE_EXAMPLE} label={`Open an example drawing kept in an episode: ${EPISODE_EXAMPLE}`} />
    </section>
  )
}

export default async function WeaverbirdPage({ searchParams }: { searchParams: Promise<{ address?: string | string[] }> }) {
  const q = await searchParams
  const address = (Array.isArray(q.address) ? q.address[0] : q.address)?.trim() ?? ""
  const view = await viewFor(address)
  const origin = await originOf()
  const here = `/weaverbird${address ? `?address=${encodeURIComponent(address)}` : ""}`
  const exampleHref = `/weaverbird?address=${encodeURIComponent(EXAMPLE)}`
  const episodeExampleHref = `/weaverbird?address=${encodeURIComponent(EPISODE_EXAMPLE)}`
  const icon = (Icon: typeof LogIn, color: string = PALETTE.faint) => <Icon size={16} strokeWidth={1.9} color={color} aria-hidden style={{ flex: "0 0 auto" }} />

  return (
    <main style={{ minHeight: "100vh", background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS }}>
      <style>{`.weaverbird-address::placeholder { color: ${PALETTE.faint}; } .weaverbird-address { font-size: 12px; } @media (max-width: 600px) { .weaverbird-address { font-size: 16px; } } .weaverbird-address:focus-visible { outline: 2px solid ${PALETTE.accent}; outline-offset: 2px; border-radius: 6px; } .miadi-facts.weaverbird-facts > *::before { content: "·"; display: inline-block; width: 1.6em; margin: 0; text-align: center; color: ${PALETTE.faint2}; }`}</style>
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "20px 14px 48px", display: "grid", gap: 12 }}>
        <header style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
          <Waypoints size={20} strokeWidth={1.9} color={PALETTE.textDim} aria-hidden style={{ flex: "0 0 auto", alignSelf: "center" }} />
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Weaverbird</h1>
          <span style={{ color: PALETTE.faint, fontSize: 13 }}>drawings kept in repositories and episodes, opened with a Miadi token</span>
        </header>

        {/* Signed out or refused, the address field opens nothing: it is shown once the gate admits (critic U3). */}
        {view.kind !== "signin" && view.kind !== "forbidden" && (
        <form method="get" action="/weaverbird" className={ROW_CLASS} style={{ ...ROW }}>
          {icon(Link2)}
          <label htmlFor="weaverbird-address" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
            Drawing address
          </label>
          <input
            id="weaverbird-address"
            className="weaverbird-address"
            name="address"
            defaultValue={address}
            placeholder="rise:// or miadi-chronicle://"
            spellCheck={false}
            autoComplete="off"
            style={{ flex: 1, minWidth: 0, height: 32, background: "transparent", border: 0, color: PALETTE.textDim, fontFamily: FONT_MONO }}
          />
          <button type="submit" className="miadi-press" title="Open the drawing" aria-label="Open the drawing" style={{ ...ICON_BUTTON, color: PALETTE.accent }}>
            <ArrowRight size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          </button>
        </form>
        )}

        {view.kind === "signin" && (
          <>
            <Notice icon={icon(KeyRound)}>
              A drawing opens for a person signed in at /me, or for an agent that sends its own Miadi token as <code style={{ fontFamily: FONT_MONO, fontSize: 12 }}>Authorization: Bearer</code>. Nothing is drawn before that.
              {address && <AddressLine address={address} />}
            </Notice>
            {/* /me sends the person back here once they are in (second pass U4). */}
            <OpenRow href={`/me?next=${encodeURIComponent(here)}`} icon={icon(LogIn)} kind="sign in" words="/me" label={address ? "Sign in at /me, then come back to this drawing" : "Sign in at /me, then come back here"} />
            <CopyLine kind="agent" line={agentLine(origin, address || null)} />
          </>
        )}

        {view.kind === "forbidden" && (
          <>
            <Notice icon={icon(CircleSlash, SOUTH_INK)}>{view.message}</Notice>
            <OpenRow href={`/me?next=${encodeURIComponent(here)}`} icon={icon(LogIn)} kind="sign in" words="/me" label="Sign in as someone else at /me, then come back here" />
          </>
        )}

        {view.kind === "empty" && (
          <>
            <Notice plain icon={icon(Info)}>
              A drawing's address is its <code style={{ fontFamily: FONT_MONO, fontSize: 12 }}>rise://</code> address, pinned with <code style={{ fontFamily: FONT_MONO, fontSize: 12 }}>@&lt;branch&gt;</code>, <code style={{ fontFamily: FONT_MONO, fontSize: 12 }}>@pull/&lt;n&gt;</code> or <code style={{ fontFamily: FONT_MONO, fontSize: 12 }}>@&lt;commit&gt;</code>, or not pinned to open it where it lives now. A drawing an episode keeps is <code style={{ fontFamily: FONT_MONO, fontSize: 12, whiteSpace: "nowrap" }}>miadi-chronicle://&lt;episode&gt;/diagrams/&lt;file&gt;</code>, with its marks.
            </Notice>
            <Examples repository={exampleHref} episode={episodeExampleHref} />
          </>
        )}

        {view.kind === "refused" && (
          <Notice icon={icon(view.status === 502 ? TriangleAlert : CircleSlash, SOUTH_INK)}>
            <div style={{ color: PALETTE.text }}>{withMono(view.error)}</div>
            {view.hint && !view.error.startsWith("Not a drawing") && <div style={{ marginTop: 4, color: PALETTE.faint, fontSize: 13 }}>An address: {withMono(view.hint)}</div>}
            {address && !view.error.includes(address.split("@")[0].split("/").pop() || "\u0000") && <AddressLine address={address} />}
            {view.checked && view.checked.length > 0 && (
              <ol style={{ margin: "6px 0 0", paddingLeft: 18, color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 11, lineHeight: 1.6 }}>
                {view.checked.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ol>
            )}
          </Notice>
        )}
        {view.kind === "refused" && view.room && <OpenRow href={view.room.url} icon={icon(DoorOpen)} kind="room" words={`episode ${view.room.number}`} label={`Open episode ${view.room.number}'s room, where its drawings are`} />}
        {view.kind === "refused" && <Examples repository={exampleHref} episode={episodeExampleHref} />}

        {view.kind === "drawing" && (
          <>
            <div style={{ display: "grid", gap: 4 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
                <span style={{ color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 12 }}>{KIND_WORD[view.drawing.kind]}</span>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, overflowWrap: "anywhere" }}>{view.drawing.name}</h2>
              </div>
              {/* Every fact carries its dot and the line starts one dot left, clipped: a wrapped line never opens on a dot (critic U12). */}
              <div style={{ overflow: "hidden" }}>
              <div className="miadi-facts weaverbird-facts" style={{ color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 11.5, display: "flex", flexWrap: "wrap", rowGap: 2, marginLeft: "-1.6em" }}>
                {view.drawing.from === "repository" ? <RepoFacts drawing={view.drawing} /> : <EpisodeFacts drawing={view.drawing} />}
                {countsOf(view.drawing.kind, view.drawing.definition) && <span>{countsOf(view.drawing.kind, view.drawing.definition)}</span>}
              </div>
              </div>
            </div>
            {view.drawing.from === "episode" && <RoomRow drawing={view.drawing} />}
            <WeaverbirdBoard kind={view.drawing.kind} definition={view.drawing.definition} name={view.drawing.name} />
            {view.drawing.from === "episode" && <MarksCard drawing={view.drawing} />}
            {view.drawing.kind === "system" &&
              membersOf(view.drawing).map((m) => (
                <OpenRow key={m.path} href={`/weaverbird?address=${encodeURIComponent(m.address)}`} here icon={icon(Shapes)} kind={KIND_WORD[m.kind]} words={m.path} label={`Open ${m.path} in Weaverbird`} />
              ))}
            {view.drawing.from === "repository" && (
              <OpenRow
                href={view.drawing.source.url}
                external
                icon={icon(FileCode2)}
                kind="file"
                words={view.drawing.source.path.split("/").pop() ?? view.drawing.source.path}
                label={`Open ${view.drawing.source.path} at ${view.drawing.source.commit.slice(0, 8)} on GitHub, in a new tab`}
              />
            )}
            <CopyLine kind="agent" line={agentLine(origin, view.drawing.from === "repository" ? `${view.drawing.address.split("@")[0]}@${view.drawing.source.commit}` : view.drawing.address)} />
          </>
        )}
      </div>
    </main>
  )
}
