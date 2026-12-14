"use client"

import { useState, type ReactNode } from "react"
import {
  Check, ChevronDown, ChevronRight, CircleCheck, CircleDashed, CircleDot, CircleSlash, Clock, Copy, Cpu, Gauge, Handshake, Hash, Info, KeyRound, Link2,
  ScanEye, SquareTerminal, Terminal, UserRound, Users, type LucideIcon,
} from "lucide-react"
import { tideAccountAddress, type TideAccount } from "@miadi/tide-contract"
import { parseTmuxUri, tmuxCitation } from "@/app/chronicle/lib/dsl"
import { copyText } from "./copy-chip"
import { DomainBadge, domainColor, domainSignal } from "./domain-badge"
import { HOW_FOUND, type TeamAssignment, type TeamsAnswer } from "./team-badge"
import type { HostedDraft } from "@/lib/tide-drafts"
import { AgentStateChip } from "./session-frame"
import type { FrameAgent } from "@/lib/tide-session-frame"
import { paneTitle } from "@/lib/tide-pane-identity"
import { paneRowKey } from "@/lib/tide-account-rows"
import { reachWords, showsReach, type PaneReach } from "@/lib/session-reach-words"

// The identity rules live in a React-free module so they can be asserted
// directly (tests/tide-pane-identity.test.mjs). Re-exported here because this
// file is the cockpit's existing import surface for everything pane-shaped.
export { paneTitle, paneSearchText, herdrPaneSearchText, withPaneTitles } from "@/lib/tide-pane-identity"

export type PaneDrift = "new" | "moved" | "stale"

const LIVE = "#6cc28a"
const GOLD = "#d4a843"
const FAILED = "#ff7b72"
const FAINT = "#959595"

/**
 * Mobile rules for the pane cards, injected ONCE by app/tide/page.tsx — the only
 * mount point for this module. Per-card <style> tags would emit the same block
 * fifty times, so the component owns the CSS and the page owns the injection.
 *
 * Breakpoint 760px is shared with the page and the inspector: below it the
 * cockpit is a one-column list with the detail panel as a sheet.
 */
export const PANE_CARD_CSS = `
.tide-card { padding: 10px 12px; }
.tide-group { margin-bottom: 20px; }
.tide-group__head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.tide-card__acts { display: inline-flex; align-items: center; gap: 2px; flex: 0 0 auto; margin: -2px -4px 0 0; }
.tide-card__act {
  display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; padding: 0; border: 1px solid transparent; border-radius: 7px;
  color: #959595;
}
.tide-card__act:hover { color: #e8c471; }
.tide-card__act[aria-expanded="true"] { color: #d4a843; border-color: #d4a84355; }
.tide-card__act:focus-visible { outline: 2px solid #d4a843; outline-offset: 1px; }
.tide-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.tide-card__team {
  display: inline-flex; align-items: center; gap: 5px; min-width: 0; max-width: 100%;
  padding: 2px 8px; border-radius: 999px; border: 1px solid #404040; background: #242424;
  font-family: monospace; font-size: 11px; color: #f0f0f0;
}
.tide-card__team-id { flex: 0 0 auto; font-weight: 600; }
/* Where the session runs: its account at the head, at one place down the list, then its folder.
   The account is what tells two sessions of one name apart, so it is the heavier of the two. It is
   a fact of the row, not an action: no gold and no border. */
.tide-card__where { display: flex; align-items: baseline; gap: 8px; min-width: 0; margin-bottom: 4px; font-family: monospace; font-size: 11px; color: #d0d0d0; }
.tide-card__where .tide-card__cwd { flex: 1 1 auto; min-width: 0; word-break: break-all; }
/* Baseline, with the icon centred by the rule below: the address then sits on the folder's own line of text. */
.tide-card__account { display: inline-flex; align-items: baseline; gap: 4px; flex: 0 0 auto; font-weight: 600; color: #d0d0d0; }
.tide-card__account > svg { align-self: center; }
/* A row this cockpit lists and does not open: the state said in the row, glyph and words. */
.tide-card__closed { display: inline-flex; align-items: center; gap: 4px; flex: 0 0 auto; font-family: monospace; font-size: 11px; color: #d0d0d0; }
/* Whose session it is and what the reader may do with it: a state, in the row's dim text, never gold. */
.tide-card__reach { display: inline-flex; align-items: center; gap: 5px; flex: 0 1 auto; min-width: 0; font-family: monospace; font-size: 11px; color: #d0d0d0; }
.tide-card__team-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #d0d0d0; }
.tide-card__team.is-none { border-style: dashed; background: transparent; color: #959595; }
.tide-card__draft {
  display: inline-flex; align-items: center; gap: 5px; min-height: 22px;
  padding: 1px 8px; border-radius: 999px; border: 1px dashed #959595;
  font-family: monospace; font-size: 11px; color: #d0d0d0; cursor: pointer; white-space: nowrap;
}
.tide-card__draft:hover { color: #e8c471; border-color: #d4a843; }
.tide-card__draft:focus-visible { outline: 2px solid #d4a843; outline-offset: 1px; }
.tide-card__draft-state { color: #959595; }
/* A session a draft became: a fact about it, so a solid ring, not a draft's dashed one. */
.tide-card__draft--from { border-style: solid; border-color: #6a6a6a; }
/* A draft written here became another session: the way to it. The name is the link, so it is gold. */
.tide-card__draft--became { border-style: solid; border-color: #6a6a6a; max-width: 100%; }
/* Cut at its start, so the stamp that tells sibling sessions apart stays. */
.tide-card__draft-session { min-width: 0; overflow: hidden; text-overflow: ellipsis; direction: rtl; text-align: left; color: #d4a843; }
.tide-card__facts {
  display: flex; flex-direction: column; gap: 4px; margin: 2px 0 8px; padding: 8px 10px;
  background: #161616; border: 1px solid #2a2a2a; border-radius: 8px; cursor: default;
}
.tide-card__fact { display: flex; align-items: baseline; gap: 8px; min-width: 0; font-family: monospace; font-size: 11px; }
.tide-card__fact > svg { align-self: center; }
.tide-card__fact-name { flex: 0 0 56px; color: #959595; }
.tide-card__fact-value { flex: 1 1 auto; min-width: 0; color: #d0d0d0; overflow-wrap: anywhere; }
@media (max-width: 760px) {
  .tide-card { padding: 8px 10px; }
  /* A cwd is the tallest thing on a phone card — three wrapped lines of
     break-all path. Clamped, not truncated in JS: the full string stays in the
     DOM for select-and-copy and for the title tooltip. */
  .tide-card__cwd {
    display: -webkit-box; -webkit-box-orient: vertical;
    -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden;
  }
  .tide-card__cmd {
    display: -webkit-box; -webkit-box-orient: vertical;
    -webkit-line-clamp: 1; line-clamp: 1; overflow: hidden;
  }
  .tide-group { margin-bottom: 14px; }
  .tide-card__act { width: 34px; height: 34px; }
  .tide-card__draft { min-height: 34px; padding: 0 10px; }
  .tide-group__head { margin-bottom: 6px; }
}
`

export interface PaneData {
  tmux_pane: string      // e.g. "%56"
  /**
   * Owning tmux session name. OPTIONAL, and the optionality is the whole
   * design: the context snapshot only started carrying it alongside this
   * change, so a pane collected by an older daemon has no title and must
   * still render — as its pane id, never as an empty line.
   */
  session_name?: string
  /** Owning tmux window name. Optional for the same reason as `session_name`. */
  window_name?: string
  pid: number
  cwd: string
  domain_id: string | null
  domain_confidence: number
  is_active: boolean
  recent_commands: string[]
  captured_at: string
  /** The agent the runtime found in the pane (context snapshot `agent`), when one is known (jgwill/Miadi#1031). */
  agent?: FrameAgent | null
  /**
   * The Unix account whose tmux server holds the pane (jgwill/Miadi#1162). Absent from a daemon
   * older than the field, and then the pane is one of the account this cockpit runs in.
   */
  account?: TideAccount
  /**
   * What the reader holds on the session, as the listing resolved it (jgwill/Miadi#1165): their
   * own seat, full trust or witness, and whose session it is. Absent for a reader who is not a
   * signed-in person, and on a row that names no account.
   */
  reach?: PaneReach
  drift?: PaneDrift
}

/** Whose tmux server the cockpit reads, on which host (`/api/tide/health` `origin`). */
export interface TmuxOrigin {
  account: string
  host: string
}

/**
 * The session's address as the factory cites it: `miadi-tmux://<account>@<host>/<session>`.
 * The grammar reads `/` and `:` alike, and after `//` only the `/` form is a user, a host and a
 * path to a URL parser, which reads `:<session>` as a port (packages/inquiry-weave tmux-dsl).
 * Null when the origin is unknown (an older server) or the parts are not an address the grammar
 * reads back, so the cockpit never offers to copy something that does not open.
 */
export function paneTmuxAddress(pane: Pick<PaneData, "session_name" | "account">, origin: TmuxOrigin | null | undefined): string | null {
  const session = pane.session_name?.trim()
  // The pane's own account when it names one: a session of another account is addressed there (jgwill/Miadi#1165).
  const where = pane.account ? { account: pane.account.user, host: pane.account.host } : origin
  if (!where || !session) return null
  const parsed = parseTmuxUri(tmuxCitation({ account: where.account, host: where.host, session }))
  return parsed ? `miadi-tmux://${parsed.account}@${parsed.host}/${parsed.session}` : null
}

/** A card's discreet action: an icon, no fill until hovered, 28px (34px on a phone). */
function CardAction({
  label,
  onPress,
  expanded,
  children,
}: {
  label: string
  onPress: () => void
  expanded?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className="miadi-press tide-card__act"
      title={label}
      aria-label={label}
      aria-expanded={expanded}
      onClick={e => {
        // The card itself opens the inspector; an action on it does only its own act.
        e.stopPropagation()
        onPress()
      }}
      onKeyDown={e => e.stopPropagation()}
    >
      {children}
    </button>
  )
}

/** Copies the session's address, and says whether it did. */
function CopyAddress({ address }: { address: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle")
  const label =
    state === "done" ? "Copied" :
    state === "failed" ? "The clipboard refused the copy" :
    `Copy ${address}`
  return (
    <CardAction
      label={label}
      onPress={async () => {
        const ok = await copyText(address)
        setState(ok ? "done" : "failed")
        setTimeout(() => setState("idle"), ok ? 1600 : 2600)
      }}
    >
      {state === "done" ? (
        <Check size={15} strokeWidth={1.9} aria-hidden color={LIVE} style={{ flex: "0 0 auto" }} />
      ) : state === "failed" ? (
        <CircleSlash size={15} strokeWidth={1.9} aria-hidden color={FAILED} style={{ flex: "0 0 auto" }} />
      ) : (
        <Copy size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
      )}
      <span className="tide-sr" aria-live="polite">{state === "done" ? "copied" : state === "failed" ? "copy blocked" : ""}</span>
    </CardAction>
  )
}

/** One fact in the card's unfold: an icon, a word for what it is, the value in mono. */
function Fact({ icon: Icon, name, children, title }: { icon: LucideIcon; name: string; children: ReactNode; title?: string }) {
  return (
    <div className="tide-card__fact" title={title}>
      <Icon size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: FAINT }} />
      <span className="tide-card__fact-name">{name}</span>
      <span className="tide-card__fact-value" translate="no">{children}</span>
    </div>
  )
}

/** A session's team as `/api/tide/teams` resolved it, or null when the answer has not come (or names no session). */
export function paneTeam(pane: Pick<PaneData, "session_name">, teams: TeamsAnswer | null | undefined): TeamAssignment | null {
  const session = pane.session_name?.trim()
  if (!session || !teams) return null
  return teams.sessions[session] ?? { id: "unassigned", name: null, source: "no rule matched" }
}

/** Why a row of another account has no way in, naming the account this cockpit does open when it is known. */
const closedBecause = (ownAccount?: string) =>
  ownAccount ? `Not from this cockpit: it opens the sessions of ${ownAccount} only.` : "Not from this cockpit: it opens the sessions of the account it runs in only."

/**
 * The account the session runs in, as `<user>@<host>` (jgwill/Miadi#1165). One cockpit lists
 * the sessions of several accounts, and two of them can hold a session of the same name, so
 * every row that names its account says it.
 */
function AccountChip({ account }: { account: TideAccount }) {
  const address = tideAccountAddress(account)
  return (
    <span className="tide-card__account" title={`Account: ${address}. The Unix account this session runs in.`} translate="no">
      <UserRound size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
      {address}
    </span>
  )
}

/**
 * One icon per meaning on the cockpit: a witness reads, full trust steers, the own seat is the
 * reader's. The own seat is a key, not a person: the account's chip above it is the person glyph,
 * and two person glyphs one over the other read as one drawn twice (critic U34).
 */
export const REACH_ICON: Record<"own" | "full" | "witness", LucideIcon> = { own: KeyRound, full: Handshake, witness: ScanEye }

/**
 * Whose session a row is and what the reader may do with it (jgwill/Miadi#1165): "Guillaume's ·
 * you witness", "Mia's · full trust", "yours". A state, so a glyph and its words, never gold.
 */
function ReachChip({ reach, account }: { reach: PaneReach; account?: string }) {
  const words = reachWords(reach, { account })
  const Icon = REACH_ICON[words.kind]
  return (
    <span className="tide-card__reach" title={words.long}>
      <Icon size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
      {words.short}
    </span>
  )
}

/**
 * The team the session works for (the orchestration kit's teams/teams.json,
 * resolved by lib/factory-teams.ts). Shown, not chosen, here: the card opens
 * the inspector, whose team pill moves the session to another team.
 */
function TeamChip({ team }: { team: TeamAssignment }) {
  const assigned = team.id !== "unassigned"
  const how = HOW_FOUND[team.source] ?? team.source
  return (
    <span
      className={assigned ? "tide-card__team" : "tide-card__team is-none"}
      title={`Team: ${assigned ? `${team.id} ${team.name ?? ""}`.trim() : "none"} (${how}). Open the session to change it.`}
      translate="no"
    >
      <Users size={12} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
      {assigned ? (
        <>
          <span className="tide-card__team-id">{team.id}</span>
          {team.name && <span className="tide-card__team-name">{team.name}</span>}
        </>
      ) : (
        "no team"
      )}
    </span>
  )
}

/**
 * This session's prompt holds a draft (Episode 548): a label that is also the
 * way to it, the Drafts tab unfolded at that draft. Drafts are listed to their
 * author with their pane, so only the author sees this on a card.
 */
export function DraftChip({ drafts, onOpen, onOpenSession, compact = false }: {
  drafts: HostedDraft[]
  onOpen: (id: string) => void
  /** Opens a tmux session's pane in the cockpit: the way from a draft written here to the session it became. */
  onOpenSession?: (session: string) => void
  /** Without the state word, where the bar is short of room. */
  compact?: boolean
}) {
  // A draft written at this session's prompt that was sent: the session it became (jgwill/Miadi#1082).
  const sent = drafts.filter(d => d.became)
  // A started draft is the one this session came from (tide.draft.started, jgwill/Miadi#1080).
  const from = drafts.find(d => d.state === "started" && !d.became)
  const held = drafts.filter(d => d.state !== "started")
  return (
    <>
      {held.length > 0 && <HeldDraftChip drafts={held} onOpen={onOpen} compact={compact} />}
      {onOpenSession && sent.map(d => (
        <button
          key={d.id}
          type="button"
          className="miadi-press tide-card__draft tide-card__draft--became"
          title={`Draft ${d.id.slice(0, 8)}, written here, became session ${d.became}: open that session`}
          aria-label={`Draft ${d.id.slice(0, 8)}, written here, became session ${d.became}: open that session`}
          onClick={e => {
            e.stopPropagation()
            onOpenSession(d.became!)
          }}
          onKeyDown={e => e.stopPropagation()}
        >
          {/* State at the left, as the row in the pane and the chip of the session it became; the act at the right. */}
          <CircleCheck size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          became
          {!compact && <span className="tide-card__draft-session">{`\u200e${d.became}\u200e`}</span>}
          <SquareTerminal size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: "#d4a843" }} />
        </button>
      ))}
      {from && (
        <button
          type="button"
          className="miadi-press tide-card__draft tide-card__draft--from"
          title={`This session started from draft ${from.id.slice(0, 8)}: open it in Drafts`}
          aria-label={`This session started from draft ${from.id.slice(0, 8)}: open it in Drafts`}
          onClick={e => {
            e.stopPropagation()
            onOpen(from.id)
          }}
          onKeyDown={e => e.stopPropagation()}
        >
          <CircleCheck size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          {/* In the sheet's bar the session's name needs the room: one word, as the held draft's chip. */}
          {compact ? "draft" : "from draft"}
        </button>
      )}
    </>
  )
}

function HeldDraftChip({ drafts, onOpen, compact }: { drafts: HostedDraft[]; onOpen: (id: string) => void; compact: boolean }) {
  const first = drafts[0]
  if (!first) return null
  const many = drafts.length > 1
  const label = many
    ? `This session holds ${drafts.length} drafts: open the first, ${first.id.slice(0, 8)} (${first.state}), in Drafts`
    : `This session holds draft ${first.id.slice(0, 8)} (${first.state}): open it in Drafts`
  return (
    <button
      type="button"
      className="miadi-press tide-card__draft"
      title={label}
      aria-label={label}
      onClick={e => {
        e.stopPropagation()
        onOpen(first.id)
      }}
      onKeyDown={e => e.stopPropagation()}
    >
      <CircleDashed size={12} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
      {many ? `${drafts.length} drafts` : "draft"}
      {!compact && <span className="tide-card__draft-state">{first.state}</span>}
    </button>
  )
}

export function PaneCard({
  pane,
  selected,
  onClick,
  origin,
  team,
  drafts,
  onOpenDraft,
  onOpenSession,
  foreign,
  closed,
  ownAccount,
}: {
  pane: PaneData
  selected?: boolean
  /** The row has no way in from this cockpit: another account's session the listing gave the reader nothing on. */
  closed?: boolean
  /** Absent for a row that opens nothing: its name is then dim, since gold is what a person acts on. */
  onClick?: () => void
  /** The pane runs in an account other than the one this cockpit's routes act in (jgwill/Miadi#1165). */
  foreign?: boolean
  /** The address of the account this cockpit runs in, for the words of a row it does not open. */
  ownAccount?: string
  /** Account and host of the tmux server, for the session's `miadi-tmux:` address. */
  origin?: TmuxOrigin | null
  /** The session's team; null while `/api/tide/teams` has not answered. */
  team?: TeamAssignment | null
  /** Drafts whose prompt is in this session, and the way to one in the Drafts tab. */
  drafts?: HostedDraft[]
  onOpenDraft?: (id: string) => void
  /** Opens the session a draft written here became. */
  onOpenSession?: (session: string) => void
}) {
  const [open, setOpen] = useState(false)
  const color = domainColor(pane.domain_id)
  const title = paneTitle(pane)
  const address = paneTmuxAddress(pane, origin)
  const lastCmd = pane.recent_commands[pane.recent_commands.length - 1]
  const drift =
    pane.drift === "new" ? { label: "new", title: "New since last refresh", color: "#4a9e5c" } :
    pane.drift === "moved" ? { label: "~ moved", title: "Changed cwd/domain since last refresh", color: "#d4a843" } :
    pane.drift === "stale" ? { label: "fading", title: "Present in previous snapshot, missing now", color: "#686868" } :
    null
  const Chevron = selected ? ChevronDown : ChevronRight

  return (
    <div
      onClick={onClick}
      className="tide-card"
      data-pane={pane.tmux_pane}
      data-row={paneRowKey(pane, pane.tmux_pane)}
      style={{
        background: selected ? "#2a2a2a" : "#1e1e1e",
        // Longhand sides only — mixing `border` shorthand with `borderLeft`
        // triggers React's shorthand/non-shorthand rerender warning.
        // Open details turn the border gold, the unfold's colour; the domain keeps the left stripe.
        borderTop: `1px solid ${open ? GOLD : selected ? color : "#333"}`,
        borderRight: `1px solid ${open ? GOLD : selected ? color : "#333"}`,
        borderBottom: `1px solid ${open ? GOLD : selected ? color : "#333"}`,
        borderLeft: `3px solid ${color}`,
        borderRadius: 8,
        cursor: onClick ? "pointer" : "default",
        transition: "all .15s",
        // A row with no domain is dimmed. Not the selected row, and not a row of another account
        // than the cockpit's: domains are mapped for the cockpit's own account, and at 0.6 the
        // words that say whose the session is fell to 4.3:1 on the selected ground (critic U23).
        opacity: pane.drift === "stale" ? 0.35 : pane.domain_id || foreign || selected ? 1 : 0.6,
      }}
    >
      {/* The top line is the session's whole name and nothing else but two
          discreet actions. It used to share the line with the pane id, ACTIVE
          and the confidence bar, which cut "mctgo-2611220428-t8-miadi…" to
          "mctgo-2611220428-t8-mi…" on a phone: the part that tells two sessions
          of the same minute apart. Those moved to the bottom line and the pane
          id into the unfold. A name with no break point wraps anywhere. */}
      <div style={{ display: "flex", alignItems: "flex-start", gap: 6, marginBottom: 5 }}>
        <span
          title={title ? `session ${pane.session_name ?? "?"} · window ${pane.window_name ?? "?"}` : "tmux pane id"}
          translate="no"
          style={{
            fontFamily: "monospace", fontSize: 12, color: onClick ? "#d4a843" : "#d0d0d0", fontWeight: 600,
            flex: "1 1 auto", minWidth: 0, overflowWrap: "anywhere", lineHeight: 1.45,
            paddingTop: 4,
          }}
        >
          {title ?? pane.tmux_pane}
        </span>
        <span className="tide-card__acts">
          <CardAction
            label={open ? "Close the session's details" : "Show the session's details"}
            expanded={open}
            onPress={() => setOpen(v => !v)}
          >
            <Info size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          </CardAction>
          {address && <CopyAddress address={address} />}
        </span>
      </div>

      <div className="tide-card__where">
        {pane.account && <AccountChip account={pane.account} />}
        <div className="tide-card__cwd" title={pane.cwd}>{pane.cwd}</div>
      </div>

      {lastCmd && (
        <div className="tide-card__cmd" title={lastCmd} style={{ fontFamily: "monospace", fontSize: 10, color: "#686868", marginBottom: 6, wordBreak: "break-all" }}>
          <span style={{ color: "#4a9e5c" }}>$ </span>
          <span style={{ color: "#959595" }}>{lastCmd.length > 80 ? lastCmd.slice(0, 80) + "…" : lastCmd}</span>
        </div>
      )}

      {open && (
        <div className="tide-card__facts" onClick={e => e.stopPropagation()}>
          <Fact icon={Hash} name="pane" title="tmux pane id — the address steering targets">{pane.tmux_pane}</Fact>
          {pane.account && <Fact icon={UserRound} name="account" title="The Unix account this session runs in">{tideAccountAddress(pane.account)}</Fact>}
          {closed && <Fact icon={CircleSlash} name="opens">{closedBecause(ownAccount)}</Fact>}
          {showsReach(pane.reach, foreign ?? false) && (
            <Fact icon={REACH_ICON[reachWords(pane.reach).kind]} name="you hold">{reachWords(pane.reach, { account: pane.account ? tideAccountAddress(pane.account) : null }).long}</Fact>
          )}
          <Fact icon={Cpu} name="pid">{pane.pid}</Fact>
          {team && (
            <Fact icon={Users} name="team">
              {team.id === "unassigned"
                ? `none · ${HOW_FOUND[team.source] ?? team.source}`
                : `${team.id}${team.name ? ` ${team.name}` : ""} · ${HOW_FOUND[team.source] ?? team.source}`}
            </Fact>
          )}
          <Fact icon={Gauge} name="domain">
            {[pane.domain_id ?? "unknown", `${pane.domain_confidence}%`, domainSignal(pane.domain_confidence)].filter(Boolean).join(" · ")}
          </Fact>
          {pane.captured_at && <Fact icon={Clock} name="seen" title={pane.captured_at}>{seenAt(pane.captured_at)}</Fact>}
          {pane.recent_commands.length > 1 && (
            <Fact icon={Terminal} name="recent" title={pane.recent_commands.join("\n")}>
              {pane.recent_commands.slice(-3).reverse().join("  ·  ")}
            </Fact>
          )}
          {address && <Fact icon={Link2} name="address" title={address}>{address}</Fact>}
        </div>
      )}

      {/* The bottom line reads like a row: state first (ACTIVE, what the agent
          is doing, drift), then where the session belongs (its team, its
          domain); the chevron alone holds the right edge. How sure tide is of
          the domain is in the details. */}
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", rowGap: 6, columnGap: 10, flex: "1 1 auto", minWidth: 0 }}>
          {closed && (
            <span className="tide-card__closed" title={closedBecause(ownAccount)}>
              <CircleSlash size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
              does not open here
            </span>
          )}
          {!closed && showsReach(pane.reach, foreign ?? false) && <ReachChip reach={pane.reach} account={pane.account ? tideAccountAddress(pane.account) : undefined} />}
          {pane.is_active && (
            <span style={{
              display: "inline-flex", alignItems: "center", gap: 4,
              fontSize: 10, padding: "1px 7px", borderRadius: 999,
              background: "#6cc28a1f", border: "1px solid #6cc28a80", color: LIVE,
              fontFamily: "monospace", letterSpacing: ".08em", flexShrink: 0,
            }}>
              <CircleDot size={10} strokeWidth={2.2} aria-hidden style={{ flex: "0 0 auto" }} />
              ACTIVE
            </span>
          )}
          <AgentStateChip agent={pane.agent} />
          {drift && (
            <span
              title={drift.title}
              style={{
                fontSize: 9, padding: "1px 6px", borderRadius: 999,
                background: `${drift.color}18`, border: `1px solid ${drift.color}55`,
                color: drift.color, fontFamily: "monospace", flexShrink: 0,
              }}
            >
              {drift.label}
            </span>
          )}
          {drafts && drafts.length > 0 && onOpenDraft && <DraftChip drafts={drafts} onOpen={onOpenDraft} onOpenSession={onOpenSession} />}
          {team && <TeamChip team={team} />}
          <DomainBadge domainId={pane.domain_id} confidence={pane.domain_confidence} />
        </div>
        {onClick && (
          <Chevron
            size={15}
            strokeWidth={1.9}
            aria-hidden
            color={selected ? GOLD : FAINT}
            style={{ flex: "0 0 auto" }}
          />
        )}
      </div>
    </div>
  )
}

/** "04:28:12", or the day too when it is not today. */
function seenAt(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const sameDay = d.toDateString() === new Date().toDateString()
  return sameDay ? d.toLocaleTimeString() : d.toLocaleString()
}

export function PaneGrid({
  panes,
  selectedPane,
  onSelect,
  origin,
  teams,
  draftHosts,
  onOpenDraft,
  onOpenSession,
  isForeign,
  ownAccount,
}: {
  panes: PaneData[]
  /** The selected row's key (`paneRowKey`): a pane id is one pane only inside one account. */
  selectedPane?: string
  onSelect: (pane: PaneData) => void
  origin?: TmuxOrigin | null
  teams?: TeamsAnswer | null
  draftHosts?: Record<string, HostedDraft[]>
  onOpenDraft?: (id: string) => void
  onOpenSession?: (session: string) => void
  /**
   * Whether a pane runs in an account other than the one this cockpit's own routes act in. Such
   * a row opens when the listing says what the reader holds on it (`reach`): the inspector then
   * names the account to every route. Without it the row is listed and does not open. Teams and
   * drafts are the factory account's records, keyed by session name, so they are not read for it.
   */
  isForeign?: (pane: PaneData) => boolean
  ownAccount?: string
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {panes.map((p, i) => {
        const key = paneRowKey(p, p.tmux_pane)
        const foreign = isForeign?.(p) ?? false
        const closed = foreign && !p.reach
        return (
          <PaneCard
            key={`${key}-${i}`}
            pane={p}
            selected={selectedPane === key}
            onClick={closed ? undefined : () => onSelect(p)}
            foreign={foreign}
            closed={closed}
            ownAccount={ownAccount}
            origin={origin}
            team={foreign ? null : paneTeam(p, teams)}
            drafts={!foreign && p.session_name ? draftHosts?.[p.session_name] : undefined}
            onOpenDraft={onOpenDraft}
            onOpenSession={onOpenSession}
          />
        )
      })}
    </div>
  )
}

export function DomainGroup({
  domainId,
  panes,
  selectedPane,
  onSelect,
  origin,
  teams,
  draftHosts,
  onOpenDraft,
  onOpenSession,
  isForeign,
  ownAccount,
}: {
  domainId: string | null
  panes: PaneData[]
  selectedPane?: string
  onSelect: (pane: PaneData) => void
  origin?: TmuxOrigin | null
  teams?: TeamsAnswer | null
  draftHosts?: Record<string, HostedDraft[]>
  onOpenDraft?: (id: string) => void
  onOpenSession?: (session: string) => void
  isForeign?: (pane: PaneData) => boolean
  ownAccount?: string
}) {
  const color = domainColor(domainId)
  const label = domainId ?? "unknown"

  return (
    <div className="tide-group">
      <div className="tide-group__head">
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: color }} />
        <span style={{ fontFamily: "monospace", fontSize: 13, color, fontWeight: 600 }}>{label}</span>
        <span style={{ fontFamily: "monospace", fontSize: 11, color: "#555" }}>{panes.length} panes</span>
      </div>
      <PaneGrid panes={panes} selectedPane={selectedPane} onSelect={onSelect} origin={origin} teams={teams} draftHosts={draftHosts} onOpenDraft={onOpenDraft} onOpenSession={onOpenSession} isForeign={isForeign} ownAccount={ownAccount} />
    </div>
  )
}

// ── herdr (additive — the tmux card above is untouched) ─────────────────────

/** Cockpit-facing herdr pane row (subset of @miadi/tide-contract TideHerdrPaneInfo). */
export interface HerdrPaneData {
  /** Session-scoped herdr pane id (e.g. "w1:p2") — stale after a herdr restart. */
  pane_id: string
  /** Durable label set via `herdr pane rename`; survives restarts, wins for steering. */
  label?: string
  agent_status?: string
  workspace_id?: string
  tab_id?: string
  cwd?: string
  terminal_title_stripped?: string
}

/** herdr accent — distinct from the domain palette so the two worlds read apart. */
export const HERDR_ACCENT = "#5b9bd4"

function agentStatusColor(status: string | undefined): string {
  switch (status) {
    case "working": return "#4a9e5c"
    case "blocked": return "#d4a843"
    case "done": return "#959595"
    case "idle": return "#686868"
    default: return "#555555"
  }
}

export function HerdrPaneCard({
  pane,
  selected,
  onClick,
}: {
  pane: HerdrPaneData
  selected?: boolean
  onClick?: () => void
}) {
  const statusColor = agentStatusColor(pane.agent_status)

  return (
    <div
      onClick={onClick}
      className="tide-card"
      style={{
        background: selected ? "#2a2a2a" : "#1e1e1e",
        // Longhand sides only — mixing `border` shorthand with `borderLeft`
        // triggers React's shorthand/non-shorthand rerender warning.
        borderTop: `1px solid ${selected ? HERDR_ACCENT : "#333"}`,
        borderRight: `1px solid ${selected ? HERDR_ACCENT : "#333"}`,
        borderBottom: `1px solid ${selected ? HERDR_ACCENT : "#333"}`,
        borderLeft: `3px solid ${HERDR_ACCENT}`,
        borderRadius: 8,
        cursor: onClick ? "pointer" : "default",
        transition: "all .15s",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
        {/* Same ordering rule as the tmux card: the name a person recognises
            leads, the id that steering targets follows. herdr's durable label
            is that name — it was already on the card, just behind the id. */}
        {pane.label ? (
          <>
            <span
              title="Durable pane label — steering targets this, so it survives herdr restarts"
              translate="no"
              style={{
                fontFamily: "monospace", fontSize: 12, color: HERDR_ACCENT, fontWeight: 600,
                flex: "0 1 auto", minWidth: 0,
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              }}
            >
              {pane.label}
            </span>
            <span
              title="herdr pane id — session-scoped, stale after a restart"
              translate="no"
              style={{ fontFamily: "monospace", fontSize: 10, color: "#6c6c6c", flexShrink: 0 }}
            >
              {pane.pane_id}
            </span>
          </>
        ) : (
          <span translate="no" style={{ fontFamily: "monospace", fontSize: 12, color: HERDR_ACCENT, fontWeight: 600, flexShrink: 0 }}>
            {pane.pane_id}
          </span>
        )}
        {pane.agent_status && (
          <span style={{
            fontSize: 9, padding: "1px 6px", borderRadius: 999,
            background: `${statusColor}22`, border: `1px solid ${statusColor}60`, color: statusColor,
            fontFamily: "monospace", letterSpacing: ".08em", flexShrink: 0,
          }}>{pane.agent_status.toUpperCase()}</span>
        )}
      </div>

      {pane.cwd && (
        <div className="tide-card__cwd" title={pane.cwd} style={{ fontFamily: "monospace", fontSize: 11, color: "#d0d0d0", marginBottom: 4, wordBreak: "break-all" }}>
          {pane.cwd}
        </div>
      )}

      {pane.terminal_title_stripped && (
        <div className="tide-card__cmd" title={pane.terminal_title_stripped} style={{ fontFamily: "monospace", fontSize: 10, color: "#686868", marginBottom: 6, wordBreak: "break-all" }}>
          {pane.terminal_title_stripped.length > 80
            ? pane.terminal_title_stripped.slice(0, 80) + "…"
            : pane.terminal_title_stripped}
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontFamily: "monospace", fontSize: 10, color: "#555" }}>
          {pane.tab_id ?? ""}
        </span>
        {onClick && (
          <span style={{ fontSize: 10, color: "#555", fontFamily: "monospace" }}>
            {selected ? "↓ inspecting" : "→ inspect"}
          </span>
        )}
      </div>
    </div>
  )
}

export function HerdrWorkspaceGroup({
  workspaceId,
  workspaceLabel,
  panes,
  selectedPane,
  onSelect,
}: {
  workspaceId: string
  workspaceLabel?: string
  panes: HerdrPaneData[]
  selectedPane?: string
  onSelect: (pane: HerdrPaneData) => void
}) {
  const label = workspaceLabel && workspaceLabel !== workspaceId
    ? `${workspaceLabel} (${workspaceId})`
    : workspaceId

  return (
    <div className="tide-group">
      <div className="tide-group__head">
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: HERDR_ACCENT }} />
        <span style={{ fontFamily: "monospace", fontSize: 13, color: HERDR_ACCENT, fontWeight: 600 }}>{label}</span>
        <span style={{ fontFamily: "monospace", fontSize: 11, color: "#555" }}>{panes.length} panes</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {panes.map(p => (
          <HerdrPaneCard
            key={`herdr:${p.pane_id}`}
            pane={p}
            selected={selectedPane === p.pane_id}
            onClick={() => onSelect(p)}
          />
        ))}
      </div>
    </div>
  )
}
