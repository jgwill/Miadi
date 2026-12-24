"use client"

import { useState, useCallback, useEffect, useMemo, useRef, type CSSProperties } from "react"
import Link from "next/link"
import { AlarmClock, AppWindow, ArrowLeft, CalendarDays, CircleCheck, CircleDashed, CircleSlash, Clock, Eye, EyeOff, History as HistoryIcon, LayoutList, Radio, RotateCw, Rows3, TriangleAlert, X, type LucideIcon } from "lucide-react"
import { DomainGroup, HerdrWorkspaceGroup, HERDR_ACCENT, PANE_CARD_CSS, REACH_ICON, type PaneData, type PaneDrift, type HerdrPaneData } from "@/components/tide/pane-card"
import { reachWords, type PaneReach } from "@/lib/session-reach-words"
import { paneSearchText, herdrPaneSearchText, withPaneTitles, isGroupVisible, dayStamp } from "@/lib/tide-pane-identity"
import { foreignRowTest, linkedRow, paneRowKey, parseAccountAddress, sameTideAccount, sessionKey } from "@/lib/tide-account-rows"
import { tideAccountAddress, type TideAccount } from "@miadi/tide-contract"
import { chromeRoom, isIOS } from "@/lib/tide-viewport"
import { PaneInspector, PANE_INSPECTOR_CSS, TIDE_VIEWPORT_EVENT, type InspectorTarget } from "@/components/tide/pane-inspector"
import { domainColor } from "@/components/tide/domain-badge"
import { ink } from "@/lib/ui-ink"
import { DragSheet, DRAG_SHEET_CSS } from "@/components/sheet/drag-sheet"
import { CompanionGlyphs, CompanionOpener, useFactoryAgents } from "@/components/tide/companion-opener"
import type { TeamsAnswer } from "@/components/tide/team-badge"
import { TeamStart, TEAM_START_CSS } from "@/components/tide/team-start"
import { useSessionMissions } from "@/components/tide/mission-badge"
import { DraftsCard, DRAFTS_CARD_CSS } from "@/components/tide/drafts-card"
import { SessionsCard, SESSIONS_CARD_CSS } from "@/components/tide/sessions-card"
import { PopMenu } from "@/components/tide/pop-menu"
import { cockpitSessionHref, paneListBehind, type HostedDraft } from "@/lib/tide-drafts"
import { mountedPath } from "@/lib/public-mount"
import { EMPTY_VIEW, readCockpitTab, readInspectorView, writeCockpitTab, writeInspectorView, type CockpitTab, type InspectorView } from "@/lib/tide-view-url"

/**
 * The cockpit's own CSS, injected once alongside the two component sheets.
 *
 * Why a stylesheet in a page of inline styles: the phone needs media queries,
 * `-webkit-overflow-scrolling`, `env(safe-area-inset-*)` and `::-webkit-scrollbar`,
 * and none of those can be expressed in a React style object. The rule is that
 * anything with a mobile variant moves here in FULL — desktop values included —
 * so a class never has to fight an inline style with `!important`. Values below
 * reproduce the desktop appearance exactly; only the 760px block is new.
 *
 * 760px is the breakpoint: below it the cockpit is one column with the detail
 * panel as a bottom sheet. pane-card and pane-inspector share that number.
 */
const TIDE_PAGE_CSS = `
/* min-height: a search that leaves two cards makes the page shorter than the
   screen, and the site's light body showed as a white band below the list. */
.tide-root { position: relative; min-height: 100vh; min-height: 100dvh; background: #0e0e0e; color: #f0f0f0; font-family: system-ui, sans-serif; padding-bottom: env(safe-area-inset-bottom); }
.tide-sentinel { position: absolute; top: 0; left: 0; width: 1px; pointer-events: none; }
.tide-sentinel--top { height: 8px; }
.tide-sentinel--fold { height: 120px; }

/* Sticky at every width: the tabs are the cockpit's navigation, and a person low in the list reaches them too. */
.tide-head { position: sticky; top: 0; z-index: 30; border-bottom: 1px solid #222; padding: 12px 24px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; background: #111; }
.tide-head__docs { display: inline-flex; align-items: center; gap: 4px; min-height: 34px; padding: 0 4px; border-radius: 6px; color: #959595; text-decoration: none; font-size: 12px; font-family: monospace; }
.tide-head__title { display: flex; align-items: center; gap: 8px; }
.tide-head__name { font-family: monospace; font-size: 14px; font-weight: 700; }
.tide-head__spacer { flex: 1; }
.tide-head__ts { font-family: monospace; font-size: 11px; color: #959595; }
.tide-status__button { display: inline-flex; align-items: center; gap: 5px; min-height: 34px; padding: 0 6px; border: 0; border-radius: 6px; color: #959595; font: inherit; cursor: pointer; white-space: nowrap; }
.tide-status__button[aria-expanded="true"] { color: #d4a843; }
.tide-status__button:focus-visible { outline: 2px solid #d4a843; outline-offset: 1px; }
.tide-status__age { color: #d0d0d0; }
.tide-status { display: flex; flex-direction: column; gap: 8px; padding: 2px; font-family: system-ui, sans-serif; font-size: 12.5px; line-height: 1.45; color: #d0d0d0; white-space: normal; }
.tide-status__line { display: grid; grid-template-columns: 18px minmax(0, 1fr); column-gap: 8px; align-items: start; }
.tide-status__line > svg { margin-top: 2px; color: #959595; }
.tide-head__refresh { display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; padding: 0; border: 1px solid #404040; color: #d0d0d0; border-radius: 8px; cursor: pointer; }
.tide-head__refresh:disabled { cursor: default; }
.tide-panel-fault { display: flex; gap: 12px; align-items: flex-start; margin: 8px 0 16px; padding: 14px 16px; border: 1px solid #5a1a1a; border-radius: 10px; background: #221515; color: #f0d8d4; font-size: 13px; line-height: 1.55; }
.tide-panel-fault__why { margin-top: 4px; font-family: monospace; font-size: 12px; color: #ff7b72; overflow-wrap: anywhere; }
.tide-panel-fault__how { margin-top: 4px; font-size: 12px; color: #d0d0d0; }
.tide-panel-fault > div { flex: 1 1 auto; }
/* A square that a narrow row cannot squeeze (critic U6). */
.tide-fault-reread { flex: 0 0 auto; width: 34px !important; height: 34px !important; margin-left: auto; }
.tide-head__spin { animation: tide-head-spin 1s linear infinite; }
@keyframes tide-head-spin { to { transform: rotate(360deg) } }
/* One line while the cockpit reads: the list below stays in view (jgwill/Miadi#1254). */
.tide-reach { display: flex; align-items: center; gap: 10px; padding: 8px 12px; margin: 8px 0; border: 1px solid #2a2418; border-radius: 8px; background: #14120d; color: #c9bfa8; font-family: monospace; font-size: 12px; }
.tide-reach__dial { flex: 0 0 auto; }
.tide-reach__needle { transform-origin: 12px 12px; animation: tide-head-spin 1.6s linear infinite; }
.tide-reach__blip { animation: tide-reach-blip 1.6s ease-in-out infinite; }
@keyframes tide-reach-blip { 0%, 100% { opacity: .25 } 50% { opacity: 1 } }
.tide-reach__secs { margin-left: auto; color: #8a8270; font-variant-numeric: tabular-nums; }
.tide-head__glyphs { display: inline-flex; align-items: center; }
.tide-head__break { display: none; }

/* What the left column shows: the panes, the drafts, or a new session. The inspector stays beside it. */
.tide-tabs { display: inline-flex; align-items: stretch; gap: 2px; flex-shrink: 0; }
.tide-tab { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; padding: 0 10px; border: 0; border-bottom: 2px solid transparent; border-radius: 8px 8px 0 0; color: #d0d0d0; font-family: inherit; font-size: 13px; cursor: pointer; white-space: nowrap; }
.tide-tab[aria-selected="true"] { color: #d4a843; border-bottom-color: #d4a843; }
.tide-tab__count { font-family: monospace; font-size: 11px; color: #959595; }
.tide-tab__armed { display: inline-flex; align-items: center; gap: 3px; font-family: monospace; font-size: 11px; color: #d4a843; }
.tide-tab__became { display: inline-flex; align-items: center; gap: 3px; font-family: monospace; font-size: 11px; color: #6cc28a; }

.tide-banner { margin: 16px 24px; padding: 10px 14px; border-radius: 8px; font-family: monospace; font-size: 12px; }
.tide-fault { margin: 8px 24px; padding: 8px 12px; border-radius: 8px; font-family: monospace; font-size: 12px; }

.tide-summary__row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.tide-summary__bar { height: 6px; border-radius: 3px; flex-shrink: 0; }

.tide-chiprail { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 14px; }
/* The domain counts, at the right end of the chip row. */
.tide-chiprail__summary { margin-left: auto; padding-left: 8px; min-width: 0; flex: 0 1 auto; }
.tide-find__summary { display: none; }

.tide-chip { flex: 0 0 auto; display: inline-flex; align-items: center; border-radius: 999px; padding: 3px 10px; cursor: pointer; font-family: monospace; font-size: 11px; white-space: nowrap; }

.tide-find { display: flex; align-items: center; gap: 8px; margin-bottom: 14px; }
.tide-find__label { font-family: monospace; font-size: 10px; letter-spacing: .1em; text-transform: uppercase; color: #959595; flex-shrink: 0; }
/* min-width: 0 on a flex child that is an input is not optional — an input
   carries an intrinsic default size and without it this row overflows the
   360px column instead of the field shrinking. */
.tide-find__input {
  flex: 1 1 auto; min-width: 0;
  background: #161616; border: 1px solid #2a2a2a; border-radius: 8px;
  color: #f0f0f0; font-family: monospace; font-size: 12px; padding: 7px 10px;
  -webkit-appearance: none; appearance: none;
}
.tide-find__input::placeholder { color: #959595; }
/* The clear button beside the field already clears it and states the match
   count. The browser's own blue cancel mark was a second clear control. */
.tide-find__input::-webkit-search-cancel-button { -webkit-appearance: none; appearance: none; display: none; }
.tide-find__input:focus { outline: none; border-color: #d4a84360; background: #1a1a1a; }
.tide-find__clear {
  flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px;
  background: #1a1a1a; border: 1px solid #333; color: #959595;
  border-radius: 999px; padding: 5px 12px; cursor: pointer;
  font-family: monospace; font-size: 11px; white-space: nowrap;
}
.tide-find__today {
  flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center;
  width: 34px; height: 34px; padding: 0; border: 1px solid #2a2a2a; border-radius: 8px; color: #d0d0d0;
}
.tide-find__today[aria-pressed="true"] { color: #d4a843; border-color: #d4a84380; }
.tide-find__today:focus-visible { outline: 2px solid #d4a843; outline-offset: 1px; }

/* Accounts that resolve to the reader and that this cockpit could not read: named, so their absence from the list is said. */
.tide-accounts-held { display: flex; align-items: flex-start; gap: 8px; margin: -4px 0 14px; font-family: monospace; font-size: 11px; line-height: 1.5; color: #959595; }
.tide-accounts-held > svg { margin-top: 2px; }
.tide-accounts-held b { font-weight: 600; color: #d0d0d0; }
.tide-panel-hidden { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 10px 14px; margin-bottom: 16px; border-radius: 8px; border: 1px solid #2a2a2a; background: #161616; font-family: monospace; font-size: 12px; line-height: 1.6; color: #959595; }
.tide-panel-hidden button { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 14px; border-radius: 8px; border: 1px solid #404040; color: #d4a843; cursor: pointer; }
.tide-accounts-held--list { flex-wrap: wrap; gap: 6px; color: #d0d0d0; }
/* One account of the list: pressed, it finds that account's rows, which may sit in a domain the list folds away. */
.tide-accounts-held__one {
  display: inline-flex; align-items: center; gap: 6px; min-width: 0; min-height: 28px; padding: 2px 10px;
  border: 1px solid #2a2a2a; border-radius: 999px; background: transparent; color: #d0d0d0;
  font: inherit; text-align: left; cursor: pointer;
}
.tide-accounts-held__one > svg { color: #959595; margin-top: 0; }
.tide-accounts-held__one[aria-pressed="true"] { border-color: #d4a84380; }
.tide-accounts-held__one[aria-pressed="true"] b, .tide-accounts-held__one[aria-pressed="true"] > svg { color: #d4a843; }
.tide-accounts-held__one:focus-visible { outline: 2px solid #d4a843; outline-offset: 1px; }
.tide-accounts-held__facts { display: inline-flex; flex-wrap: wrap; min-width: 0; color: #959595; }
@media (max-width: 760px) { .tide-accounts-held__one { min-height: 34px; } }

.tide-herdr { margin-top: 24px; }
.tide-herdr__head { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; padding-top: 12px; border-top: 1px solid #1a1a1a; }

.tide-grid { display: grid; grid-template-columns: var(--tide-cols, minmax(0, 1fr)); gap: 0; }
.tide-list { width: 100%; padding: 16px 24px; border-right: var(--tide-list-border, none); max-width: var(--tide-list-max, none); margin: var(--tide-list-margin, 0); }
/* A pane picked low in the list opened above the fold (jgwill/Miadi#936), for two reasons. The grid
   stretched the panel to the list's full height, so it had nowhere to stick: align-self. And the
   site's layout wraps every page in overflow: hidden, a scroll container that never scrolls, so a
   sticky box inside it stays put: clip cuts the same overflow without being one. */
/* z-index over the header's: a sticky box is a stacking context, so its full-screen inspector and menus
   can only rise above the header if the box does. Beside the list it sits under the header and never meets it. */
.tide-detail { padding: 16px 24px; position: sticky; top: var(--tide-head-h, 62px); align-self: start; z-index: 31; }
:has(> .tide-root) { overflow: clip; }
.tide-scrim, .tide-sheet-handle { display: none; }
/* The list folded away beside an open pane (the bar's ⇤): the conversation takes the width. Desktop only. */
@media (min-width: 761px) { .tide-grid.is-list-collapsed .tide-list { display: none; } }

@media (max-width: 760px) {
  .tide-head {
    position: sticky; top: 0; z-index: 30;
    padding: 8px 12px; gap: 8px; row-gap: 4px; flex-wrap: wrap;
    background: rgba(17, 17, 17, .95);
    -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
  }
  /* Two deliberate lines instead of one squeezed one: the live row is
     name · transport · refresh, and the reference row below it carries the
     docs link and the snapshot time. \`__break\` is the forced wrap. */
  .tide-head__title { order: 1; }
  .tide-head__transport { order: 2; }
  /* The word goes first: name, glyph, transport and refresh must share one line at 400px. */
  .tide-head__transport-word { display: none; }
  .tide-head__glyphs { order: 2; }
  .tide-head__spacer { order: 3; }
  .tide-head__refresh { order: 4; width: 44px; height: 44px; }
  .tide-head__break { display: block; order: 5; flex: 0 0 100%; height: 0; }
  /* Last, directly above what they choose. */
  .tide-tabs { order: 8; flex: 0 0 100%; min-width: 0; display: flex; overflow-x: auto; scrollbar-width: none; }
  .tide-tabs::-webkit-scrollbar { display: none; }
  .tide-tab { flex: 1 0 auto; padding: 0 2px; gap: 4px; font-size: 12px; }
  .tide-head__docs { order: 6; }
  .tide-head__ts { order: 7; margin-left: auto; align-self: center; }
  /* Condensed: the reference row folds away once the list is scrolled. It
     comes back at the top — nothing is permanently out of reach, which is the
     line between condensing a header and removing something to aim at. */
  .tide-head.is-condensed { padding-top: 5px; padding-bottom: 5px; }
  .tide-head.is-condensed .tide-head__docs,
  .tide-head.is-condensed .tide-head__ts,
  .tide-head.is-condensed .tide-head__break { display: none; }
  .tide-head.is-condensed .tide-head__name { font-size: 12px; }

  .tide-banner { margin: 10px 12px; }
  .tide-fault { margin: 6px 12px; }

  .tide-summary__row { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
  .tide-summary__row::-webkit-scrollbar { display: none; }
  .tide-summary__bar { height: 4px; }

  /* One 44px rail instead of two or three wrapped rows of 28px chips: bigger
     targets in less vertical space, and the overflow scrolls inside the rail
     rather than pushing the page sideways. */
  .tide-chiprail { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch; margin-bottom: 10px; }
  .tide-chiprail::-webkit-scrollbar { display: none; }
  .tide-chip { min-height: 44px; padding: 0 14px; font-size: 12px; }

  /* The find row wraps on a phone rather than squeezing: the field gets the
     full width on its own line and the clear button keeps a 44px target. 16px
     on the input is the iOS rule — anything smaller and Safari zooms the page
     on focus, which on this surface means losing the list you were searching. */
  /* Line one: FIND at the left, the domain counts at the right. Line two: the
     field, the match count with its clear, and the today button at the end. */
  .tide-find { flex-wrap: wrap; row-gap: 6px; margin-bottom: 10px; }
  .tide-find__label { order: 1; }
  .tide-find__input { flex: 1 1 0; order: 3; min-height: 44px; font-size: 16px; }
  .tide-find__clear { order: 3; min-height: 44px; padding: 0 10px; }
  .tide-find__today { order: 3; width: 44px; height: 44px; }
  .tide-chiprail__summary { display: none; }
  .tide-find__summary { display: block; order: 1; flex: 0 1 auto; min-width: 0; margin-left: auto; }
  .tide-find::after { content: ""; order: 2; flex: 0 0 100%; height: 0; }

  .tide-herdr { margin-top: 16px; }
  .tide-herdr__head { margin-bottom: 8px; padding-top: 10px; flex-wrap: wrap; row-gap: 2px; }
  .tide-herdr__hint { flex-basis: 100%; }

  .tide-grid { grid-template-columns: minmax(0, 1fr); }
  .tide-list { padding: 12px; border-right: none; max-width: none; margin: 0; }

  /* The detail panel stops competing with the list for 390px and becomes a
     sheet over it. \`position: fixed\` takes it out of the grid entirely, so the
     list keeps the full width underneath. */
  .tide-detail {
    /* A shell, not a scroller (review a425d070, second pass): the sheet holds the
       handle and the inspector, and only the conversation inside scrolls. When the
       whole sheet scrolled, dragging the agent's words moved everything, and the
       composer rode up and down with it. Sized to the visible viewport
       (--tide-vvtop, --tide-vvh, set by useVisibleViewport below), so Safari's
       toolbar and the keyboard cannot push the composer out of reach. */
    position: fixed; left: 0; right: 0; bottom: auto; z-index: 50;
    top: calc(var(--tide-vvtop, 0px) + 8px);
    height: calc(100vh - 8px);
    height: calc(var(--tide-vvh, 100dvh) - 8px);
    display: flex; flex-direction: column; overflow: hidden; overscroll-behavior: none;
    padding: 0;
    background: #0e0e0e; border-top: 1px solid #3a3a3a;
    border-radius: 14px 14px 0 0;
    box-shadow: 0 -14px 40px rgba(0, 0, 0, .7);
    animation: tide-sheet-in .18s ease-out;
  }
  /* While typing, the visible viewport ends above the keyboard's AutoFill
     pills, and the strip they float on showed the list behind the sheet. A
     second shadow in the composer's colour paints that strip (jgwill/Miadi#838). */
  html[data-tide-keyboard] .tide-detail { box-shadow: 0 -14px 40px rgba(0, 0, 0, .7), 0 160px 0 0 #151515; }
  /* Page behind an open sheet stays still: a drag that reached the list
     scrolled it and moved Safari's toolbar, which resized the sheet. */
  html.tide-sheet-open, html.tide-sheet-open body { overflow: hidden; overscroll-behavior: none; }
  .tide-scrim {
    display: block; position: fixed; inset: 0; z-index: 40;
    border: 0; padding: 0; background: rgba(0, 0, 0, .55);
    animation: tide-fade .18s ease-out;
  }
  /* The handle drags — the gesture is components/sheet (DragSheet), and the
     phase styling it needs rides in with DRAG_SHEET_CSS below. What is here is
     only what the grabber LOOKS like on this surface.

     A rounded bar at the top of a bottom sheet is a promise every phone has
     already made, so the old tap-only button read as a dead end: thumbs pulled
     it, nothing moved, and the list looked unreachable. 20px: the top edge of
     the sheet is where a thumb pulls from, and every pixel above the bar is a
     pixel the conversation does not get (jgwill/Miadi#838). While the keyboard
     is up the sheet is not closed by a drag, so the grabber steps aside.
     \`touch-action: none\` because the gesture is ours — the browser must not
     scroll the sheet or pull-to-refresh the page out from under it. */
  .tide-sheet-handle {
    display: flex; align-items: center; justify-content: center; flex: 0 0 auto;
    position: relative; z-index: 3;
    width: 100%; height: 20px; padding: 0; border: 0;
    background: #0e0e0e; cursor: grab;
    touch-action: none; -webkit-tap-highlight-color: transparent;
  }
  .tide-sheet-handle:active { cursor: grabbing; }
  .tide-sheet-handle span {
    width: 44px; height: 4px; border-radius: 2px; background: #5a5a5a;
    transition: background .15s ease, width .15s ease;
  }
  .tide-sheet-handle:active span { background: #8a8a8a; width: 56px; }
  html[data-tide-keyboard] .tide-sheet-handle { display: none; }
}

@keyframes tide-sheet-in { from { transform: translateY(16px); opacity: .5 } to { transform: none; opacity: 1 } }
@keyframes tide-fade { from { opacity: 0 } to { opacity: 1 } }
@media (prefers-reduced-motion: reduce) {
  .tide-detail, .tide-scrim, .tide-head__spin, .tide-reach__needle, .tide-reach__blip { animation: none; }
}
`

interface ContextSnapshot {
  snapshot_id: string
  timestamp: string
  domain_summary: Record<string, number>
  terminals: PaneData[]
  /**
   * The accounts this answer lists (jgwill/Miadi#1165): the factory's own, the one the cockpit's
   * routes act in, and each other account that resolves to the reader. Absent from an older server.
   */
  accounts?: { address: string; account: TideAccount; factory: boolean; capability?: PaneReach["capability"]; owner?: string; reachable: boolean; reason?: string; listed: number }[]
}

/**
 * GET /api/tide/herdr wire shape. Always 200: `available: false` + error is
 * the NORMAL "herdr not running" state (the section simply hides). Pane rows
 * come from the loose herdr contract, so pane_id is optional on the wire —
 * rows without one are dropped before rendering.
 */
interface HerdrInventoryData {
  available: boolean
  error?: string
  captured_at?: string
  workspaces?: Array<{ workspace_id?: string; label?: string }>
  panes?: Array<Partial<HerdrPaneData>>
}

/**
 * GET /api/tide/terminals wire shape — LIVE tmux, read at request time.
 * Deliberately NOT /api/tide/context: that route serves the navigator daemon's
 * last written snapshot, and the daemon died 2026-06-13, so its terminals list
 * is a corpse ~47 days old. A pane created after that date can never appear in
 * it, which is why every tmux deep link missed. `pane_id` carries the `%`.
 */
interface TerminalRow {
  session_name: string
  /** tmux #{window_name}. Optional on the wire: an older tide binary omits it. */
  window_name?: string
  pane_id: string
  /** The account whose tmux server holds the pane (jgwill/Miadi#1162). Absent from a tide older than the field. */
  account?: TideAccount
  /** What the reader holds on the session, as the listing resolved it (jgwill/Miadi#1165). */
  reach?: PaneReach
  cwd: string
  command?: string
  pane_active?: boolean
  pid?: number
  domain_id?: string | null
  domain_confidence?: number
}

/** Why a tide fetch did not produce usable data. The kind decides the wording. */
interface TideFault {
  kind: "auth" | "server" | "network" | "malformed"
  status: number | null
  message: string
}

type TideFetchResult<T> =
  // `headers` rides along on success because freshness is not part of the body:
  // /api/tide/terminals answers a BARE ARRAY (the arrival resolver checks
  // Array.isArray), so the age of the inventory it served can only travel in
  // headers. A cockpit that shows a cached list without its age is telling a
  // half-truth, which is the class of defect this whole surface exists to end.
  | { ok: true; data: T; headers: Headers }
  | ({ ok: false; body: unknown } & TideFault)

/**
 * Every tide fetch goes through here, and the reason is the whole bug class this
 * cockpit kept meeting: `res.json()` RESOLVES on a 401, because the gate answers
 * JSON. Parsing without reading `res.ok` hands the renderer a body shaped like
 * {error, message}, and the first property access off it throws.
 *
 * Status is classified BEFORE the body is trusted, and the raw body is returned
 * alongside the fault so a caller with a contract for a non-2xx — the herdr
 * route's documented 503 carrying `available: false` — can still honour it.
 */
/**
 * Every tide read gives up after this long. A read with no end left the page loading and the
 * refresh button disabled for good, which reads as an empty cockpit (jgwill/Miadi#1031).
 */
const TIDE_FETCH_TIMEOUT_MS = 25_000
/**
 * How long a cockpit read keeps asking before its fault is shown. A phone drops a request when it
 * sleeps or changes network ("Load failed"), and the server can take tens of seconds while the
 * wheel answers who is looking. Both pass: the cockpit asks again quietly, and says the fault only
 * when this much time has gone by without an answer (jgwill/Miadi#1254).
 */
const REACH_PATIENCE_MS = 90_000
/** The pane list is read again this often while the page is in view (jgwill/Miadi#1031). */
const LIVE_CONTEXT_MS = 30_000
/** While the list is behind a draft that launches or just became a session (jgwill/Miadi#1082). */
const SOON_MS = 5_000

/** The gateway statuses: the server behind the cockpit did not answer, whatever the route. */
const GATEWAY_STATUS: Record<number, string> = { 502: "Bad Gateway", 503: "Service Unavailable", 504: "Gateway Timeout" }

async function tideFetch<T>(url: string, init?: RequestInit, timeoutMs = TIDE_FETCH_TIMEOUT_MS): Promise<TideFetchResult<T>> {
  let res: Response
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), timeoutMs)
  try {
    res = await fetch(url, { cache: "no-store", ...init, signal: abort.signal })
  } catch (e) {
    clearTimeout(timer)
    if (abort.signal.aborted) {
      return {
        ok: false, body: null, kind: "network", status: null,
        message: `${url} did not answer in ${Math.round(timeoutMs / 1000)} s: the server or the tide runtime behind it is stuck`,
      }
    }
    return {
      ok: false, body: null, kind: "network", status: null,
      message: `could not reach the portal — ${e instanceof Error ? e.message : "network error"}`,
    }
  }
  clearTimeout(timer)
  let body: unknown = null
  try { body = await res.json() } catch { body = null }
  const serverMsg =
    body && typeof body === "object" && typeof (body as { error?: unknown }).error === "string"
      ? (body as { error: string }).error
      : null

  if (res.status === 401 || res.status === 403) {
    return {
      ok: false, body, kind: "auth", status: res.status,
      message: "locked — this cockpit needs an operator credential",
    }
  }
  if (GATEWAY_STATUS[res.status]) {
    // What a tunnel or proxy answers when the server behind it is down or restarting
    // (2026-11-14: /admin answered "502: Bad gateway" while the panes stayed empty).
    return {
      ok: false, body, kind: "server", status: res.status,
      message: `${url} answered ${res.status} ${GATEWAY_STATUS[res.status]}: the server behind the cockpit is down or restarting. This is a fault, not an empty list.`,
    }
  }
  if (!res.ok) {
    return {
      ok: false, body, kind: res.status >= 500 ? "server" : "malformed", status: res.status,
      message: `${url} answered ${res.status}${serverMsg ? ` · ${serverMsg}` : ""}`,
    }
  }
  if (serverMsg) {
    return { ok: false, body, kind: "server", status: res.status, message: serverMsg }
  }
  if (body === null || typeof body !== "object") {
    return { ok: false, body, kind: "malformed", status: res.status, message: `${url} did not answer JSON` }
  }
  return { ok: true, data: body as T, headers: res.headers }
}

/** A fault worth asking again: no answer at all, or a gateway's answer while the server restarts. */
function passing(f: TideFault): boolean {
  return f.kind === "network" || (f.kind === "server" && f.status !== null && f.status in GATEWAY_STATUS)
}

/**
 * A GET that asks again after a passing fault until it is answered or REACH_PATIENCE_MS has gone
 * by since `since`. One try may use all the time left: a slow answer is still an answer. `wanted`
 * ends the asking when a newer refresh has taken over. A refusal or a server's own error is said
 * at once; only writes are never asked twice, so this is for reads alone.
 */
async function tideRead<T>(url: string, since = Date.now(), wanted: () => boolean = () => true): Promise<TideFetchResult<T>> {
  const end = since + REACH_PATIENCE_MS
  let pause = 2_000
  for (;;) {
    const r = await tideFetch<T>(url, undefined, Math.max(5_000, end - Date.now()))
    if (r.ok || !passing(r) || !wanted()) return r
    if (Date.now() + pause >= end) {
      return { ...r, message: `${r.message} (asked for ${Math.round((Date.now() - since) / 1000)} s)` }
    }
    await new Promise(resolve => setTimeout(resolve, pause))
    if (!wanted()) return r
    pause = Math.min(pause * 2, 10_000)
  }
}

/** The one line said while the cockpit reads: a small dial, what it is doing, the seconds so far. */
function Reaching({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1_000)
    return () => clearInterval(t)
  }, [])
  const secs = Math.max(0, Math.floor((now - since) / 1000))
  return (
    <div className="tide-reach" role="status" aria-live="polite">
      <svg className="tide-reach__dial" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" fill="none" stroke="#3a3326" strokeWidth="1.8" />
        <path d="M12 2.5v2.2M21.5 12h-2.2M12 21.5v-2.2M2.5 12h2.2" stroke="#5a4f3a" strokeWidth="1.6" strokeLinecap="round" />
        <path className="tide-reach__needle" d="M12 12V5" stroke="#d4a843" strokeWidth="2" strokeLinecap="round" />
        <circle className="tide-reach__blip" cx="12" cy="12" r="2" fill="#d4a843" />
      </svg>
      <span>{secs < 10 ? "Reading the cockpit" : "Still reading the cockpit: the server or the phone's connection is slow"}</span>
      <span className="tide-reach__secs">{secs} s</span>
    </div>
  )
}

/**
 * Freshness of the tmux inventory, read from the headers
 * `app/api/tide/terminals/route.ts` sets. THREE STATES, and the cockpit must
 * never collapse them:
 *   • fresh       — collected just now.
 *   • stale       — a cached snapshot, age shown, a refresh running behind it.
 *   • unavailable — `terminalsFault` is set; this object is null and NOTHING is
 *                   known about any pane. Never rendered as "gone".
 *
 * Why a cache exists at all: `tide operator terminals` needs ~115s on this host
 * because it makes 1 + 2×N tmux server round-trips for N panes (~1.1s each here,
 * 41 sessions), re-asking tmux per pane for session/window/env that its own bulk
 * `list-panes -a -F` call already returned. Measured 2026-08-07.
 */
interface TerminalsMeta {
  freshness: "fresh" | "stale"
  ageMs: number
  collectedAt: string | null
  collectionMs: number | null
  panes: number
}

function readTerminalsMeta(h: Headers, rows: number): TerminalsMeta | null {
  const freshness = h.get("x-tide-inventory-freshness")
  if (freshness !== "fresh" && freshness !== "stale") return null
  const num = (name: string) => {
    const v = Number(h.get(name))
    return Number.isFinite(v) ? v : null
  }
  return {
    freshness,
    ageMs: num("x-tide-inventory-age-ms") ?? 0,
    collectedAt: h.get("x-tide-inventory-collected-at"),
    collectionMs: num("x-tide-collection-ms"),
    panes: num("x-tide-inventory-panes") ?? rows,
  }
}

/**
 * The header's clock, and the status behind it. The cached-inventory notice was a
 * three-line banner over the list on every arrival, saying what a person rarely
 * needs first. The clock now carries it: a History glyph while the tmux list is
 * a cached read (its age beside it once that is ten minutes or more), and a tap
 * opens what the banner said, one fact per line. A cache is still never silent:
 * the glyph is there whenever the list is not fresh.
 */
function StatusClock({ snapshotAt, meta, health }: { snapshotAt: string; meta: TerminalsMeta | null; health: HealthData | null }) {
  const cached = meta?.freshness === "stale"
  const old = cached && meta.ageMs >= 10 * 60_000
  const Glyph = cached ? HistoryIcon : Clock
  const said = cached
    ? `tmux list cached, collected ${ageWords(meta.ageMs)}: open the cockpit's status`
    : "Open the cockpit's status"
  return (
    <PopMenu
      buttonClassName="tide-status__button miadi-press"
      title={said}
      ariaLabel={said}
      align="end"
      label={
        <>
          <Glyph size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: cached ? "#d0d0d0" : "#959595" }} />
          {new Date(snapshotAt).toLocaleTimeString()}
          {old && <span className="tide-status__age">{ageWords(meta.ageMs)}</span>}
        </>
      }
    >
      {() => (
        <div className="tide-status">
          <div className="tide-status__line">
            <Clock size={14} strokeWidth={1.9} aria-hidden />
            <span>Context read at {new Date(snapshotAt).toLocaleTimeString()}</span>
          </div>
          {meta && (
            <div className="tide-status__line">
              <Rows3 size={14} strokeWidth={1.9} aria-hidden />
              <span>
                tmux list: {meta.panes} pane{meta.panes === 1 ? "" : "s"}, collected {ageWords(meta.ageMs)}
                {meta.collectionMs !== null ? ` in ${(meta.collectionMs / 1000).toFixed(0)} s` : ""}
              </span>
            </div>
          )}
          {cached && (
            <div className="tide-status__line">
              <HistoryIcon size={14} strokeWidth={1.9} aria-hidden />
              <span>
                A cached copy. Every claim about a pane, &ldquo;not here&rdquo; included, is as old as it. A newer read
                runs behind the page; reload to pick it up.
              </span>
            </div>
          )}
          {health?.transport && (
            <div className="tide-status__line">
              <Radio size={14} strokeWidth={1.9} aria-hidden />
              <span>
                {health.transport.effective === "socket" ? "tide daemon on its socket" : "tide CLI fallback"}
                {health.daemon?.error ? `: ${health.daemon.error}` : ""}
              </span>
            </div>
          )}
        </div>
      )}
    </PopMenu>
  )
}

/** "just now" / "4m ago" — an age a person reads, not a millisecond count. */
function ageWords(ms: number): string {
  if (ms < 45_000) return "just now"
  const mins = Math.round(ms / 60_000)
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  return `${hours}h ${mins % 60}m ago`
}

/**
 * A live tmux row rendered as the pane shape the cards and inspector already
 * speak. `tmux_pane` keeps its `%` — PaneInspector strips it before calling the
 * peek and steer routes, which now accept either spelling.
 */
function terminalToPane(t: TerminalRow): PaneData {
  return {
    tmux_pane: t.pane_id,
    // These two were on the wire all along and were dropped right here. The
    // live inventory has carried session_name since the deep-link fix, and
    // window_name since the runtime started collecting it; the cockpit simply
    // never read them, which is why every card said "%22" and nothing else.
    session_name: t.session_name,
    window_name: t.window_name,
    ...(t.account ? { account: t.account } : {}),
    ...(t.reach ? { reach: t.reach } : {}),
    pid: t.pid ?? 0,
    cwd: t.cwd,
    domain_id: t.domain_id ?? null,
    domain_confidence: t.domain_confidence ?? 0,
    is_active: t.pane_active ?? false,
    recent_commands: t.command ? [t.command] : [],
    captured_at: new Date().toISOString(),
  }
}

/** A context body is a snapshot only if it carries the array the renderer maps. */
function isContextSnapshot(v: unknown): v is ContextSnapshot {
  const o = v as ContextSnapshot | null
  return !!o && Array.isArray(o.terminals)
}

/** Health is health only if it carries the object the badge reads. */
function isHealthData(v: unknown): v is HealthData {
  const o = v as HealthData | null
  return !!o && typeof o.transport === "object" && o.transport !== null
}

interface HealthData {
  ok: boolean
  transport: {
    selected: "socket" | "cli"
    effective: "socket" | "cli"
    fallback: "cli"
    socketPath: string
    socketAvailable: boolean
  }
  daemon: { pinged: boolean; ok: boolean; error: string | null }
  /** Whose tmux server, on which host: the session address's other two parts. Absent from older servers. */
  origin?: { account: string; host: string } | null
  timestamp: string
}

/**
 * Transport status — surfaces GET /api/tide/health so the operator sees WHICH
 * transport is serving live context (daemon socket vs CLI fallback) and whether
 * the daemon is actually answering, before reading context or steering a pane.
 */
function TransportBadge({ health }: { health: HealthData | null }) {
  // `!health?.transport`, not `!health`. This line rendered the whole cockpit as
  // a 500 for anyone arriving from off-host: /api/tide/health answers 401 with a
  // JSON body, res.json() RESOLVES on it, and the old code cast {error, message}
  // to HealthData and read .transport.effective off undefined — a TypeError in
  // render, caught by app/error.tsx, which shows "Something went wrong" and hides
  // the cause outside development. The classifier in tideFetch is the real fix;
  // this guard is the second wall, because a type assertion over res.json() is a
  // promise the compiler cannot keep.
  if (!health?.transport) return null
  const onSocket = health.transport.effective === "socket"
  const color = onSocket ? "#4a9e5c" : "#d4a843"
  const label = onSocket ? "socket" : "cli"
  const detail = onSocket
    ? `daemon live · ${health.transport.socketPath}`
    : health.daemon?.error ?? `CLI fallback · ${health.transport.socketPath}`
  return (
    <span
      className="tide-head__transport"
      title={`transport: ${health.transport.effective} (selected ${health.transport.selected}, fallback ${health.transport.fallback})\ndaemon ok: ${health.daemon?.ok ?? "unknown"}\n${detail}`}
      style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        padding: "3px 9px", borderRadius: 999,
        border: `1px solid ${color}55`, background: `${color}12`,
        fontFamily: "monospace", fontSize: 11, color, whiteSpace: "nowrap",
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: color, flexShrink: 0 }} />
      <span className="tide-head__transport-word">transport: </span>{label}
      {!onSocket && <span style={{ color: "#686868", fontSize: 9 }}>daemon down</span>}
    </span>
  )
}

const PAGE_GROUND = "#0e0e0e"

function DomainSummaryBar({ summary }: { summary: Record<string, number> }) {
  const entries = Object.entries(summary ?? {}).sort((a, b) => b[1] - a[1])
  const total = entries.reduce((s, [, n]) => s + n, 0)
  return (
    <div className="tide-summary__row">
      {entries.map(([id, count]) => {
        const color = domainColor(id === "unknown" ? null : id)
        return (
          <div key={id} style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
            {/* `min(…px, 22vw)` caps the bar on a phone without a media query
                and without touching the desktop reading: at any width past
                ~730px the pixel term always wins, so the 160px scale is
                unchanged there. */}
            {/* Through ink(): a domain colour is data and must still read on the page's ground.
                "unknown" is a muted solid grey, never an opacity, which halves contrast. */}
            <div
              className="tide-summary__bar"
              style={{
                width: `min(${Math.max(24, (count / total) * 160)}px, 22vw)`,
                background: id === "unknown" ? "#5c5c5c" : ink(color, PAGE_GROUND, 3),
              }}
            />
            <span style={{ fontFamily: "monospace", fontSize: 11, color: id === "unknown" ? "#959595" : ink(color, PAGE_GROUND), whiteSpace: "nowrap" }}>
              {id} <span style={{ color: "#959595" }}>{count}</span>
            </span>
          </div>
        )
      })}
    </div>
  )
}

function panesWithDrift(
  current: ContextSnapshot | null,
  previous: ContextSnapshot | null,
): PaneData[] {
  if (!current) return []

  const currentTerms = Array.isArray(current.terminals) ? current.terminals : []
  // By row key, not pane id: two accounts each number their panes from %0 (jgwill/Miadi#1165).
  const rowKey = (pane: PaneData) => paneRowKey(pane, pane.tmux_pane)
  const previousByPane = new Map(previous?.terminals?.map(pane => [rowKey(pane), pane]) ?? [])
  const currentPaneIds = new Set(currentTerms.map(rowKey))

  const livePanes = currentTerms.map(pane => {
    const prior = previousByPane.get(rowKey(pane))
    let drift: PaneDrift | undefined
    if (previous) {
      if (!prior) {
        drift = "new"
      } else if (
        prior.cwd !== pane.cwd ||
        prior.domain_id !== pane.domain_id ||
        prior.pid !== pane.pid
      ) {
        drift = "moved"
      }
    }
    return drift ? { ...pane, drift } : pane
  })

  const stalePanes =
    previous?.terminals
      .filter(pane => !currentPaneIds.has(rowKey(pane)))
      .map(pane => ({ ...pane, is_active: false, drift: "stale" as const })) ?? []

  return [...livePanes, ...stalePanes]
}

/**
 * The visible part of the viewport as CSS variables on <html>, while a pane is
 * open: --tide-vvh (its height), --tide-vvtop (its offset), `data-tide-keyboard`
 * when the on-screen keyboard is up, and `data-tide-room` for what floats over
 * the bottom of the page (lib/tide-viewport.ts). The phone sheet and full screen
 * size themselves with them, so the composer sits just above the keyboard or
 * Safari's bar, with no empty band under it (jgwill/Miadi#838).
 *
 * A focused field on a touch screen is the keyboard: on iOS 26 the heights
 * alone never said so, and the conversation lost all its room to the composer.
 */
function useVisibleViewport(active: boolean) {
  useEffect(() => {
    const vv = typeof window === "undefined" ? null : window.visualViewport
    if (!active || !vv) return
    const root = document.documentElement
    const touch = window.matchMedia("(pointer: coarse)")
    const ios = isIOS(navigator.userAgent, navigator.maxTouchPoints)
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    const typingNow = () => {
      const el = document.activeElement
      if (!touch.matches || !(el instanceof HTMLElement) || !el.closest(".tide-detail, .tide-inspector")) return false
      return el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit"].includes(el.type))
    }
    // The visual viewport's height last seen with nothing focused, at this width: the keyboard is
    // down when a focused field's viewport is back to it (iOS's key that puts the keyboard away
    // keeps the field focused, and the composer's row stayed hidden, Guillaume 2026-11-22).
    let baseline: { width: number; height: number } | null = null
    let frame = 0
    const apply = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const typing = typingNow()
        if (baseline && baseline.width !== window.innerWidth) baseline = null
        if (!typing) baseline = { width: window.innerWidth, height: vv.height }
        const room = chromeRoom({
          innerHeight: window.innerHeight,
          screenHeight: window.screen.height,
          vvHeight: vv.height,
          vvBaseline: baseline?.height,
          typing,
          ios,
          standalone,
        })
        root.style.setProperty("--tide-vvh", `${Math.round(vv.height)}px`)
        root.style.setProperty("--tide-vvtop", `${Math.round(vv.offsetTop)}px`)
        root.toggleAttribute("data-tide-keyboard", room.keyboard)
        if (room.bottom === "none") root.removeAttribute("data-tide-room")
        else root.setAttribute("data-tide-room", room.bottom)
      })
    }
    apply()
    vv.addEventListener("resize", apply)
    vv.addEventListener("scroll", apply)
    document.addEventListener("focusin", apply)
    document.addEventListener("focusout", apply)
    // The screen as it is when it is used (jgwill/Miadi#1121): a rotation, the window's own
    // resize, and the inspector entering or leaving full screen read it again.
    window.addEventListener("resize", apply)
    window.addEventListener("orientationchange", apply)
    window.addEventListener(TIDE_VIEWPORT_EVENT, apply)
    return () => {
      cancelAnimationFrame(frame)
      vv.removeEventListener("resize", apply)
      vv.removeEventListener("scroll", apply)
      document.removeEventListener("focusin", apply)
      document.removeEventListener("focusout", apply)
      window.removeEventListener("resize", apply)
      window.removeEventListener("orientationchange", apply)
      window.removeEventListener(TIDE_VIEWPORT_EVENT, apply)
      root.style.removeProperty("--tide-vvh")
      root.style.removeProperty("--tide-vvtop")
      root.removeAttribute("data-tide-keyboard")
      root.removeAttribute("data-tide-room")
    }
  }, [active])
}

/**
 * Beside the list (desktop), the inspector ends at the bottom of the window
 * wherever the panel starts: below the header and any banner at first, at the
 * top once the page has scrolled and the column sticks. `--tide-avail` on the
 * detail column is the height left, so the composer always sits at the bottom
 * of the screen, as a chat input does (jgwill/Miadi#817).
 */
function useDetailFit(active: boolean) {
  useEffect(() => {
    if (!active) return
    let frame = 0
    const fit = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>(".tide-detail")
        if (!el) return
        const top = Math.max(0, el.getBoundingClientRect().top)
        // 16px: the column's own top padding; 16px left under the panel.
        el.style.setProperty("--tide-avail", `${Math.max(420, Math.round(window.innerHeight - top - 32))}px`)
      })
    }
    fit()
    document.addEventListener("scroll", fit, { capture: true, passive: true })
    window.addEventListener("resize", fit)
    const watch = new ResizeObserver(fit)
    watch.observe(document.body)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener("scroll", fit, { capture: true })
      window.removeEventListener("resize", fit)
      watch.disconnect()
    }
  }, [active])
}

const TABS: { id: CockpitTab; word: string; icon: LucideIcon }[] = [
  { id: "panes", word: "Panes", icon: LayoutList },
  { id: "sessions", word: "Sessions", icon: HistoryIcon },
  { id: "drafts", word: "Drafts", icon: CircleDashed },
  { id: "new", word: "New session", icon: AppWindow },
]

export default function TideLivePage() {
  const [snapshots, setSnapshots] = useState<{
    current: ContextSnapshot | null
    previous: ContextSnapshot | null
  }>({ current: null, previous: null })
  const snapshot = snapshots.current
  const previousSnapshot = snapshots.previous
  const [health, setHealth] = useState<HealthData | null>(null)
  // The account this cockpit's own routes act in (jgwill/Miadi#1165): the listing names it, and the
  // health answer does before the first listing. A pane of another account opens when the listing
  // says what the reader holds on it, and every route is then told its account.
  const factory = useMemo<TideAccount | null>(
    () => snapshot?.accounts?.find(a => a.factory)?.account ?? (health?.origin ? { user: health.origin.account, host: health.origin.host } : null),
    [snapshot, health],
  )
  const factoryRef = useRef(factory)
  factoryRef.current = factory
  const [herdr, setHerdr] = useState<HerdrInventoryData | null>(null)
  const [terminals, setTerminals] = useState<TerminalRow[] | null>(null)
  const [terminalsMeta, setTerminalsMeta] = useState<TerminalsMeta | null>(null)
  const [healthFault, setHealthFault] = useState<TideFault | null>(null)
  const [herdrFault, setHerdrFault] = useState<TideFault | null>(null)
  const [terminalsFault, setTerminalsFault] = useState<TideFault | null>(null)
  const [loading, setLoading] = useState(false)
  // When the read the person is waiting on began; null when none is out.
  const [readingSince, setReadingSince] = useState<number | null>(null)
  // Whether the first inventory read has happened: only it may honour the link's `fresh=1`.
  const freshSpent = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<InspectorTarget | null>(null)
  // Each session's team, from the orchestration kit's teams.json (jgwill/Miadi#817).
  const [teams, setTeams] = useState<TeamsAnswer | null>(null)
  const loadTeams = useCallback((since?: number, wanted?: () => boolean) => {
    tideRead<TeamsAnswer>("/api/tide/teams", since, wanted).then(r => {
      if (r.ok && r.data && typeof r.data.sessions === "object") setTeams(r.data)
    })
  }, [])
  // The missions each session works on, for the bar's way to /missions (jgwill/Miadi#868).
  const { missions } = useSessionMissions()
  // The companions in the header, and whose opener is shown (none by default).
  const agents = useFactoryAgents()
  const [openSeat, setOpenSeat] = useState<string | null>(null)
  const [listCollapsed, setListCollapsed] = useState(false)
  // What the left column shows, in the URL beside the open pane (lib/tide-view-url.ts).
  const [tab, setTab] = useState<CockpitTab>("panes")
  const [newTeam, setNewTeam] = useState<string | null>(null)
  // The prepared session the New session part is filled from (jgwill/Miadi#1022): its id, never its prompt.
  const [newPrepared, setNewPrepared] = useState<string | null>(null)
  const [draftCount, setDraftCount] = useState<number | null>(null)
  // Drafts armed to send at a moment. With the card behind a tab, the tab has to say so.
  const [draftsArmed, setDraftsArmed] = useState(0)
  // Drafts that became their session while the cockpit watched (jgwill/Miadi#1080): the tab says so from any tab.
  const [becameSessions, setBecameSessions] = useState<string[]>([])
  const draftsBecame = becameSessions.length
  const onDraftCount = useCallback((count: number, armed: number) => {
    setDraftCount(count)
    setDraftsArmed(armed)
  }, [])
  const [draftsReload, setDraftsReload] = useState(0)
  // Which tmux session holds which draft (the Drafts tab's listing), so a pane card can say so,
  // and the draft a card asked to see there (Episode 548: from the draft to its pane and back).
  const [draftHosts, setDraftHosts] = useState<Record<string, HostedDraft[]>>({})
  // Which session each recent draft became (tide.draft.started, jgwill/Miadi#1080), so the card of
  // that session leads back to the draft. One map for the cards: a session's drafts, then what it came from.
  const [draftStarts, setDraftStarts] = useState<Record<string, HostedDraft[]>>({})
  const sessionDrafts = useMemo(() => {
    const out: Record<string, HostedDraft[]> = { ...draftHosts }
    for (const [session, list] of Object.entries(draftStarts)) out[session] = [...(out[session] ?? []), ...list]
    return out
  }, [draftHosts, draftStarts])
  const [draftFocus, setDraftFocus] = useState<{ id: string; n: number } | null>(null)
  // Each tab keeps where it was: a short tab shrinks the page, and the list would lose its place.
  const tabScroll = useRef<Partial<Record<CockpitTab, number>>>({})
  const chooseTab = useCallback((next: CockpitTab) => {
    // The panels are in the list's column: a folded list would show nothing under the tab.
    setListCollapsed(false)
    setTab(was => {
      tabScroll.current[was] = window.scrollY
      return next
    })
  }, [])
  useEffect(() => {
    window.scrollTo(0, tabScroll.current[tab] ?? 0)
  }, [tab])
  useEffect(() => {
    const linked = readCockpitTab(new URLSearchParams(window.location.search))
    setTab(linked.tab)
    setNewTeam(linked.team)
    setNewPrepared(linked.prepared)
  }, [])
  useVisibleViewport(selected !== null)
  useDetailFit(selected !== null)
  // Deep link from a voice card: /tide?mux=herdr&session=…&label=…&pane=…&from=<msgId>
  //
  // William's requirement was "immediately" — arriving must be enough, with no
  // pane picker and no second lookup. So this resolves the query against panes
  // already in state and opens the inspector, which already renders a steering
  // textarea and auto-peeks 40 live screen lines.
  //
  // `label` is the authority and `pane` is the hint: a herdr pane id does not
  // survive a restart, a label does, and only a third of panes carry one. When
  // the label misses we fall back to the pane id — and when THAT misses we leave
  // nothing selected rather than selecting a neighbour, because a reused pane
  // belongs to someone else now.
  //
  // Read from window.location rather than useSearchParams: this is a client
  // component and reading location in an effect avoids forcing a Suspense
  // boundary around the whole cockpit for one optional parameter.
  // Deep link from a voice card: /tide?mux=herdr&session=…&label=…&pane=…&from=<msgId>
  //
  // "Immediately" is the acceptance criterion — arriving is meant to be enough.
  // So this resolves the query against panes already in state and opens the
  // inspector, which already renders a steering textarea and auto-peeks live
  // screen lines. `label` is the authority and `pane` is the hint: a herdr pane id
  // does not survive a restart, a label does, and only a third of panes carry one.
  //
  // THREE MISS STATES, not one. The first version conflated two and dropped the
  // third: both branches early-returned on an empty list *before* setting
  // steerApplied, so when /api/tide/herdr answers `available: false` the effect
  // retried forever, no message was ever set, and he stared at a cockpit that
  // said nothing about why he was there. Found by the design lane, not by me.
  //   A  the named pane is not in a loaded inventory  → "that pane is not here"
  //   B  the label resolves to a DIFFERENT id than the link carried → say both
  //   C  herdr is not answering at all → nothing is known to be gone
  //   D  we were REFUSED the lookup → nothing is known, and it is not the herd's
  //      fault. Added 2026-07-30 after William tapped a card from his phone and
  //      met a bare 500: a 401 was being read as `available: false` and rendered
  //      as "herdr is not answering… reload once herdr is back", sending him to
  //      wait on a machine that was never down.
  //   D2 the inventory itself could not be COLLECTED → same class as C, and it
  //      was the live defect on 2026-08-07: /api/tide/terminals answered 500
  //      (an 8s timeout on a command that legitimately needs ~114s), the fetch
  //      set `terminals` to `[]` so the arrival would not hang forever, and an
  //      empty-because-unreadable inventory then rendered as "That pane is not
  //      here." for a pane that was alive. An inventory we could not read is not
  //      an inventory that came back empty — the same distinction the herdr
  //      branch already makes, missing on the tmux side.
  const [steerFrom, setSteerFrom] = useState<string | null>(null)
  const [steerMiss, setSteerMiss] = useState<{
    kind: "gone" | "unavailable" | "drifted" | "locked" | "elsewhere"
    addr: string
    resolved?: string
    /** For `elsewhere`: the account the link's session runs in, which this cockpit does not open. */
    account?: string
    /** For `elsewhere`: false when this cockpit holds no row of that account, so nothing is known of the session. */
    listed?: boolean
    /** Which inventory could not answer — the wording differs, and naming the
     *  wrong one sends a person to restart a service that was never involved. */
    source?: "herdr" | "tmux"
  } | null>(null)
  const [steerApplied, setSteerApplied] = useState(false)
  // What the open pane shows (full screen, annotating, the part in focus), kept in
  // the URL beside it. `linkedView` is what the arriving link asked for, handed to
  // the inspector of that pane only, once (lib/tide-view-url.ts). A ref, not state:
  // a tap on a reply part changes it, and as state every tap re-rendered all the
  // panes of the list, a quarter to half a second each in WebKit (2026-10-30).
  const paneView = useRef<InspectorView>(EMPTY_VIEW)
  const [linkedView, setLinkedView] = useState<{ pane: string; view: InspectorView } | null>(null)

  // Any 401/403 on a surface an arrival depends on. Checked BEFORE the mux
  // branches, because it explains them: an inventory we were refused is not an
  // inventory that came back empty.
  const locked =
    healthFault?.kind === "auth" || herdrFault?.kind === "auth" || terminalsFault?.kind === "auth"

  useEffect(() => {
    if (steerApplied) return
    const q = new URLSearchParams(window.location.search)
    const mux = q.get("mux")
    if (!mux) { setSteerApplied(true); return }

    const label = q.get("label")
    const paneId = q.get("pane")
    const addr = [label && `label ${label}`, paneId, q.get("session") && `session ${q.get("session")}`]
      .filter(Boolean)
      .join(" · ")

    if (locked) { setSteerMiss({ kind: "locked", addr }); setSteerApplied(true); return }

    if (mux === "herdr") {
      // `herdr === null` means the fetch has not resolved yet — wait. Anything
      // else means it answered, and an answer of "unavailable" is state C.
      if (herdr === null) return
      if (!herdr.available) {
        setSteerMiss({ kind: "unavailable", addr, source: "herdr" }); setSteerApplied(true); return
      }
      const panes = (herdr.panes ?? []).filter(
        (pn): pn is HerdrPaneData => typeof pn.pane_id === "string",
      )
      const byLabel = label ? panes.find(pn => pn.label === label) : undefined
      const byId = paneId ? panes.find(pn => pn.pane_id === paneId) : undefined
      const hit = byLabel ?? byId
      if (!hit) {
        setSteerMiss({ kind: "gone", addr, source: "herdr" }); setSteerApplied(true); return
      }
      setSelected({ kind: "herdr", pane: hit })
      setLinkedView({ pane: hit.pane_id, view: readInspectorView(q) })
      paneView.current = readInspectorView(q)
      setSteerFrom(q.get("from"))
      // State B: the durable label won, and it points somewhere else now. herdr's
      // client deliberately does not re-validate a label-resolved id, so this is
      // the seam where a stale label overrides a correct one. Say it rather than
      // resolve it quietly.
      if (byLabel && paneId && byLabel.pane_id !== paneId) {
        setSteerMiss({ kind: "drifted", addr, resolved: byLabel.pane_id, source: "herdr" })
      }
      setSteerApplied(true)
      return
    }

    if (mux === "tmux") {
      // Three defects lived here, and each made a tmux arrival miss on its own.
      //
      // The source was snapshots.current.terminals — the navigator daemon's last
      // written file, and that daemon died 2026-06-13. Pane %118 was born on
      // 07-24 and could never appear in it. /api/tide/terminals reads live tmux.
      //
      // The `%` was stripped from the wrong operand: `t.tmux_pane` carries it on
      // the wire ("%3", "%118"), so `"%118" === "118"` was false for every link
      // ever published. Both sides are normalised now.
      //
      // And `session` was never on the context wire at all — the
      // `as unknown as { session?: string }` cast existed to silence a compiler
      // that was right. The live rows carry `session_name`.
      // State D2, checked BEFORE the list, because it explains the list. The
      // fetch turns any failure into `[]` so this effect cannot wait forever —
      // which means an empty `terminals` is ambiguous and only the fault can
      // disambiguate it. Auth faults are already handled above as `locked`.
      if (terminalsFault) {
        setSteerMiss({ kind: "unavailable", addr, source: "tmux" }); setSteerApplied(true); return
      }
      if (terminals === null) return
      const session = q.get("session")
      const norm = (s: string) => s.replace(/^%/, "")
      // Inside the one account the link names, and the factory's own when it names none: a pane id
      // or a session name is one pane only inside one account (jgwill/Miadi#1165).
      const hit = linkedRow(terminals, factoryRef.current, { account: q.get("account"), session, pane: paneId })
      if (!hit) {
        // A link that names another account this cockpit holds no row of: nothing is known about that
        // session, so it is not called gone, and the factory's session of that name is not the row
        // left under the hand (critic U11).
        const named = parseAccountAddress(q.get("account"))
        const own = factoryRef.current
        if (named && !(own && sameTideAccount(named, own)) && !terminals.some((t) => t.account && sameTideAccount(t.account, named))) {
          if (session) setQuery(sessionKey(named, session))
          setSteerMiss({ kind: "elsewhere", addr, account: tideAccountAddress(named), listed: false, source: "tmux" })
          setSteerApplied(true)
          return
        }
        setSteerMiss({ kind: "gone", addr, source: "tmux" }); setSteerApplied(true); return
      }
      // A session of another account the listing gives the reader nothing on is listed and does not
      // open here. The list is narrowed to that session of that account, so the factory's session of
      // the same name is not the row left under the hand, and the notice says what happened (critic U1).
      if (hit.account && !hit.reach && foreignRowTest(terminals, factoryRef.current)(hit)) {
        setQuery(sessionKey(hit.account, hit.session_name))
        setSteerMiss({ kind: "elsewhere", addr, account: tideAccountAddress(hit.account), source: "tmux" })
        setSteerApplied(true)
        return
      }
      const pane = terminalToPane(hit)
      setSelected({ kind: "tmux", pane })
      setLinkedView({ pane: paneRowKey(pane, pane.tmux_pane), view: readInspectorView(q) })
      paneView.current = readInspectorView(q)
      setSteerFrom(q.get("from"))
      // Same disclosure the herdr branch makes: the link named one address and a
      // different one answered. Say both rather than resolve it quietly.
      if (paneId && norm(hit.pane_id) !== norm(paneId)) {
        setSteerMiss({
          kind: "drifted", addr, source: "tmux",
          resolved: `${hit.session_name} · ${hit.pane_id}`,
        })
      }
      setSteerApplied(true)
    }
  }, [herdr, terminals, terminalsFault, locked, steerApplied])

  // The open pane lives in the URL, in the grammar a voice card already links
  // with (mux, session, pane, label), so a pane can be bookmarked, opened on
  // another device, or survive a reload: the arrival effect above reads it back.
  // replaceState, not pushState, so opening panes does not stack history. Held
  // until the incoming link has been applied, or it would be stripped unread.
  // History.prototype is called directly: Next wraps history.replaceState with a
  // second native call, and WebKit throws past 100 calls in 10s.
  const urlInputs = useRef({ selected, steerApplied, tab, newTeam, newPrepared })
  urlInputs.current = { selected, steerApplied, tab, newTeam, newPrepared }
  const writeUrl = useCallback(() => {
    const { selected, steerApplied, tab, newTeam, newPrepared } = urlInputs.current
    if (!steerApplied) return
    const url = new URL(window.location.href)
    const q = url.searchParams
    const before = q.toString()
    const linkedPane = q.get("pane")
    for (const k of ["mux", "session", "pane", "label", "account"]) q.delete(k)
    if (selected?.kind === "tmux") {
      q.set("mux", "tmux")
      if (selected.pane.session_name) q.set("session", selected.pane.session_name)
      q.set("pane", selected.pane.tmux_pane)
      // A pane of another account keeps its account in the link: a pane id is one pane only inside one account.
      const own = factoryRef.current
      if (selected.pane.account && own && !sameTideAccount(selected.pane.account, own)) q.set("account", tideAccountAddress(selected.pane.account))
    } else if (selected?.kind === "herdr") {
      q.set("mux", "herdr")
      q.set("pane", selected.pane.pane_id)
      if (selected.pane.label) q.set("label", selected.pane.label)
    }
    writeInspectorView(q, selected ? paneView.current : EMPTY_VIEW)
    writeCockpitTab(q, tab, newTeam, newPrepared)
    // `from` names the voice message that linked here; it stops being true
    // once a different pane is open, or none.
    if (!selected || q.get("pane") !== linkedPane) q.delete("from")
    // `fresh` asked the first read for a live inventory; once the link is applied it is spent.
    q.delete("fresh")
    if (q.toString() !== before) History.prototype.replaceState.call(window.history, window.history.state, "", url)
  }, [])
  useEffect(() => { writeUrl() }, [selected, steerApplied, tab, newTeam, newPrepared, writeUrl])
  const onPaneView = useCallback((view: InspectorView) => {
    paneView.current = view
    writeUrl()
  }, [writeUrl])
  // From a session's team badge. On a phone or in full screen the inspector covers the tab, so it closes.
  const openNewSession = useCallback((team: string) => {
    setNewTeam(team)
    chooseTab("new")
    if (paneView.current.full || window.matchMedia("(max-width: 760px)").matches) setSelected(null)
  }, [chooseTab])

  // The link's view belongs to the pane it named: once another pane, or none, is
  // open, it is spent, so reopening a pane later starts from the conversation.
  const selectedKey = selected ? (selected.kind === "tmux" ? paneRowKey(selected.pane, selected.pane.tmux_pane) : selected.pane.pane_id) : null
  // The address of the open pane's account when it is not the cockpit's own: the inspector names it to every route.
  // Named unless the pane is known to be the factory's own: while the factory is not known yet, the pane's account still travels, so no route falls back to this server's pane of the same number.
  const selectedAccount = selected?.kind === "tmux" && selected.pane.account && !(factory && sameTideAccount(selected.pane.account, factory)) ? tideAccountAddress(selected.pane.account) : null
  useEffect(() => {
    if (linkedView && linkedView.pane !== selectedKey) setLinkedView(null)
  }, [selectedKey, linkedView])

  const [domainFilter, setDomainFilter] = useState<string | null>(null)
  const [showUnknown, setShowUnknown] = useState(false)
  // Free-text find. The domain chips answer "which project", this answers
  // "which of the thirteen panes in it" — the question a pane id cannot.
  const [query, setQuery] = useState("")

  // Condensed sticky header.
  //
  // Scroll is NOT on the window here: app/layout.tsx wraps every page in
  // `<div className="flex-1 overflow-y-auto">`, so `window.scrollY` never moves
  // and a scroll listener on window would never fire. An IntersectionObserver
  // against the viewport reports correctly whatever element is doing the
  // scrolling, so it is the one mechanism that cannot be wrong about this.
  //
  // Two sentinels, absolutely positioned so they cost no layout: the header
  // folds once the fold sentinel (120px) has scrolled out, and unfolds only when
  // the top one (8px) is back in view. Folding takes 40px off the header. With a
  // single 40px sentinel that change crossed its own threshold, and on an iPhone
  // a drag near the top folded and unfolded the header until the list jumped back
  // to the top (2026-10-30). The class is set on the node, never through React
  // state, so a fold does not re-render the list.
  const headRef = useRef<HTMLDivElement | null>(null)
  const nearTop = useRef<HTMLDivElement | null>(null)
  const pastFold = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const head = headRef.current, top = nearTop.current, fold = pastFold.current
    if (!head || !top || !fold || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.target === top && entry.isIntersecting) head.classList.remove("is-condensed")
        if (entry.target === fold && !entry.isIntersecting) head.classList.add("is-condensed")
      }
    })
    io.observe(top)
    io.observe(fold)
    return () => io.disconnect()
  }, [])

  // The inspector sticks under the header, whose height changes as it wraps or condenses.
  useEffect(() => {
    const head = headRef.current
    if (!head || typeof ResizeObserver === "undefined") return
    const fit = () => document.documentElement.style.setProperty("--tide-head-h", `${head.offsetHeight}px`)
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(head)
    return () => watch.disconnect()
  }, [])

  // Health, herdr, the live terminal inventory and the teams: read beside the pane list, never awaited.
  const loadRest = useCallback((since: number, wanted: () => boolean) => {
    // Health and context refresh together: the operator always sees which
    // transport served this snapshot. Health never blocks the context view.
    tideRead<HealthData>("/api/tide/health", since, wanted).then(r => {
      if (!wanted()) return
      if (r.ok && isHealthData(r.data)) { setHealth(r.data); setHealthFault(null) }
      else {
        setHealth(null)
        setHealthFault(r.ok
          ? { kind: "malformed", status: 200, message: "health answered an unrecognised shape" }
          : r)
      }
    })
    // herdr inventory refreshes alongside, also non-blocking. The route has a
    // REAL contract for a non-2xx: 503 herdr_binary_unresolved still carries
    // `available: false`, and that is a fact about the herd worth keeping. A 401
    // carries no such fact and must never be read as one — being refused a look
    // is not the same as looking and finding nothing.
    tideRead<HerdrInventoryData>("/api/tide/herdr", since, wanted).then(r => {
      if (!wanted()) return
      if (r.ok) { setHerdr(r.data); setHerdrFault(null); return }
      const b = r.body as HerdrInventoryData | null
      if (r.kind !== "auth" && b && typeof b.available === "boolean") {
        setHerdr(b); setHerdrFault(null); return
      }
      setHerdr(null); setHerdrFault(r)
    })
    // The live tmux inventory a tmux-declared arrival resolves against. On
    // failure this becomes [] rather than null, because null means "not resolved
    // yet" to the arrival effect and a failed fetch must not make it wait forever
    // — the same defect the three miss states were written to end.
    // `fresh=1` comes with a pane /missions has just resumed (jgwill/Miadi#868): the cached
    // inventory cannot hold it yet, so the first read waits for a live one. Read here, in the
    // mount effect, never during render: on a client-side arrival (router.push) Next writes the
    // new URL in an insertion effect, after the render and before this effect.
    const fresh = !freshSpent.current && new URLSearchParams(window.location.search).get("fresh") === "1"
    freshSpent.current = true
    tideRead<TerminalRow[]>(`/api/tide/terminals${fresh ? "?fresh=1" : ""}`, since, wanted).then(r => {
      if (!wanted()) return
      if (r.ok && Array.isArray(r.data)) {
        setTerminals(r.data)
        setTerminalsFault(null)
        setTerminalsMeta(readTerminalsMeta(r.headers, r.data.length))
      } else {
        setTerminals([])
        setTerminalsFault(r.ok ? null : r)
        // An inventory we could not read has no age. Clearing this is what stops
        // the previous snapshot's freshness line from vouching for a failed read.
        setTerminalsMeta(null)
      }
    })
    loadTeams(since, wanted)
  }, [loadTeams])

  // One read at a time: the live refresh below skips a turn while a read is still out.
  const contextInFlight = useRef(false)
  // A refresh pressed while a read is out takes over: the older read stops asking and its answer is dropped.
  const readGen = useRef(0)
  const loadContext = useCallback(async (quiet = false, panesOnly = false) => {
    if (quiet && contextInFlight.current) return
    const gen = ++readGen.current
    const wanted = () => readGen.current === gen
    const since = Date.now()
    contextInFlight.current = true
    if (!quiet) {
      setLoading(true)
      setError(null)
      setReadingSince(since)
    }
    if (!panesOnly) loadRest(since, wanted)
    const r = await tideRead<ContextSnapshot>("/api/tide/context", since, wanted)
    if (!wanted()) return
    if (r.ok && isContextSnapshot(r.data)) {
      setSnapshots(prev => ({ current: r.data, previous: prev.current }))
      setError(null)
    } else {
      // The last list read stays on screen with its time, and the fault is said over it.
      // Emptying it made a failed refresh look like a host with no panes (jgwill/Miadi#1031).
      setError(r.ok ? "the context route answered an unrecognised shape" : r.message)
    }
    contextInFlight.current = false
    setLoading(false)
    setReadingSince(null)
  }, [loadRest])

  useEffect(() => { loadContext() }, [loadContext])

  // Live: the list is read again every LIVE_CONTEXT_MS while the page is in view, at once when
  // it comes back into view, and when the browser brings the page back from its history cache.
  useEffect(() => {
    document.documentElement.dataset.tideReady = "1"
    const again = () => { if (document.visibilityState === "visible") void loadContext(true) }
    const timer = setInterval(again, LIVE_CONTEXT_MS)
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) void loadContext() }
    document.addEventListener("visibilitychange", again)
    window.addEventListener("pageshow", onShow)
    return () => {
      delete document.documentElement.dataset.tideReady
      clearInterval(timer)
      document.removeEventListener("visibilitychange", again)
      window.removeEventListener("pageshow", onShow)
    }
  }, [loadContext])

  // Titles are grafted AFTER drift is computed: drift compares cwd/domain/pid,
  // and a pane that merely learned its own name has not moved.
  // Only among the panes of the factory's own account: a pane id names one pane inside one account,
  // and a pane of another account carries its own names (jgwill/Miadi#1165).
  const listedPanes = panesWithDrift(snapshot, previousSnapshot)
  const isForeign = foreignRowTest(listedPanes, factory)
  const foreignTerminal = foreignRowTest(terminals ?? [], factory)
  const titledOwn = withPaneTitles(listedPanes.filter(p => !isForeign(p)), terminals?.filter(t => !foreignTerminal(t)))
  let nextOwn = 0
  const driftPanes = listedPanes.map(p => (isForeign(p) ? p : titledOwn[nextOwn++]!))

  /** From a draft to the pane whose prompt holds it: the Panes tab, that pane open, its card in view. */
  const openDraftPane = (session: string): boolean => {
    // A draft is the factory account's: its session is looked for among that account's panes.
    const inSession = driftPanes.filter(p => p.session_name === session && !isForeign(p))
    const pane = inSession.find(p => p.is_active) ?? inSession[0]
    if (!pane) {
      // A session seconds old may not be in the list read so far: read it again now.
      void loadContext(true, true)
      return false
    }
    chooseTab("panes")
    setQuery("")
    setSelected({ kind: "tmux", pane })
    // After the tab has put back its own scroll.
    window.setTimeout(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      document.querySelector(`.tide-card[data-row="${CSS.escape(paneRowKey(pane, pane.tmux_pane))}"]`)
        ?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" })
    }, 60)
    return true
  }
  /** From a card to the session a draft written there became. Not in the list read so far: its address opens it. */
  const openBecameSession = (session: string) => {
    if (!openDraftPane(session)) window.location.assign(mountedPath(cockpitSessionHref(session)))
  }
  /** From a pane to the draft its prompt holds: the Drafts tab, that draft unfolded and in view. */
  const openDraft = (id: string) => {
    chooseTab("drafts")
    setDraftFocus(prev => ({ id, n: (prev?.n ?? 0) + 1 }))
    // On a phone or in full screen the pane's sheet covers the tab: it closes, as for a new session.
    if (paneView.current.full || window.matchMedia("(max-width: 760px)").matches) setSelected(null)
  }

  // A draft launching, or a session a draft just became that the list does not hold yet: the list is
  // read every SOON_MS instead of LIVE_CONTEXT_MS, and at once when a draft becomes its session (#1082).
  const listedSessions = new Set(driftPanes.filter(p => !isForeign(p)).map(p => p.session_name).filter((s): s is string => Boolean(s)))
  const behind = paneListBehind(draftHosts, becameSessions, listedSessions)
  // The pane list alone: health, herdr and the slow terminal inventory keep their 30 s, so they never stack.
  useEffect(() => {
    if (!behind) return
    const timer = setInterval(() => { if (document.visibilityState === "visible") void loadContext(true, true) }, SOON_MS)
    return () => clearInterval(timer)
  }, [behind, loadContext])
  useEffect(() => {
    if (draftsBecame > 0) void loadContext(true, true)
  }, [draftsBecame, loadContext])

  // Panes per domain, counted from the list itself so it agrees with the tab and the group headings.
  const paneCounts = driftPanes.reduce<Record<string, number>>((counts, t) => {
    const id = t.domain_id ?? "unknown"
    counts[id] = (counts[id] ?? 0) + 1
    return counts
  }, {})

  // What the operator typed into the find box, normalised once for both lists.
  const needle = query.trim().toLowerCase()

  const grouped = snapshot
    ? Object.entries(
        driftPanes.reduce<Record<string, PaneData[]>>((acc, t) => {
          const key = t.domain_id ?? "unknown"
          if (!acc[key]) acc[key] = []
          acc[key].push(t)
          return acc
        }, {})
      ).sort(([a], [b]) => {
        if (a === "unknown") return 1
        if (b === "unknown") return -1
        return (snapshot.domain_summary[b] ?? 0) - (snapshot.domain_summary[a] ?? 0)
      })
    : []

  const visibleGroups = grouped
    .filter(([id]) => isGroupVisible(id, { showUnknown, domainFilter, needle }))
    // A search that hid whole domains would hide the count too. Panes are
    // filtered inside their group and a group emptied by the search drops out,
    // so what remains is always "these panes, in these domains".
    .map(([id, panes]): [string, PaneData[]] => [
      id,
      needle ? panes.filter(p => paneSearchText(p, isForeign(p) ? null : teams?.sessions[p.session_name ?? ""]).includes(needle)) : panes,
    ])
    .filter(([, panes]) => panes.length > 0)

  /** What the page holds when it lists no group: the panes of the unknown one. */
  const hiddenPanes = grouped.reduce((n, [, panes]) => n + panes.length, 0)

  /** How many panes the search is hiding — said out loud, never silently. */
  const tmuxMatchCount = visibleGroups.reduce((n, [, panes]) => n + panes.length, 0)

  // herdr panes grouped by workspace (labels from the workspaces list).
  // Rows without a pane_id cannot be peeked or steered — dropped up front.
  const herdrGroups = (() => {
    if (!herdr?.available) return []
    const panes = (herdr.panes ?? []).filter(
      (p): p is HerdrPaneData => typeof p.pane_id === "string" && p.pane_id.length > 0,
    )
    const byWorkspace = panes.reduce<Record<string, HerdrPaneData[]>>((acc, p) => {
      const key = p.workspace_id ?? "unassigned"
      if (!acc[key]) acc[key] = []
      acc[key].push(p)
      return acc
    }, {})
    const labels = new Map(
      (herdr.workspaces ?? [])
        .filter(w => typeof w.workspace_id === "string" && w.workspace_id.length > 0)
        .map(w => [w.workspace_id as string, w.label]),
    )
    return Object.entries(byWorkspace)
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([id, ps]) => ({
        id,
        label: labels.get(id),
        // One box, both inventories. A find that silently skipped half the
        // cockpit would be worse than no find at all.
        panes: needle ? ps.filter(p => herdrPaneSearchText(p).includes(needle)) : ps,
      }))
      .filter(g => g.panes.length > 0)
  })()

  const herdrMatchCount = herdrGroups.reduce((n, g) => n + g.panes.length, 0)

  return (
    <div className="tide-root">
      <style>{`${TIDE_PAGE_CSS}\n${PANE_CARD_CSS}\n${PANE_INSPECTOR_CSS}\n${DRAG_SHEET_CSS}\n${DRAFTS_CARD_CSS}\n${SESSIONS_CARD_CSS}\n${TEAM_START_CSS}`}</style>
      <div ref={nearTop} className="tide-sentinel tide-sentinel--top" aria-hidden="true" />
      <div ref={pastFold} className="tide-sentinel tide-sentinel--fold" aria-hidden="true" />

      {/* Header */}
      <div ref={headRef} className="tide-head">
        <Link href="/docs/miadi-agent/tide" className="tide-head__docs miadi-press">
          <ArrowLeft size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          tide docs
        </Link>
        <div className="tide-head__title">
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#d4a843", flexShrink: 0 }} />
          <span className="tide-head__name">tide · cockpit</span>
        </div>
        <span className="tide-head__glyphs">
          <CompanionGlyphs agents={agents} open={openSeat} onToggle={key => setOpenSeat(v => (v === key ? null : key))} />
        </span>
        <div className="tide-tabs" role="tablist" aria-label="What the cockpit shows">
          {TABS.map(({ id, word, icon: Icon }) => {
            const count = id === "panes" ? (snapshot ? driftPanes.length : null) : id === "drafts" ? draftCount : null
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={`tide-tab-${id}`}
                aria-selected={tab === id}
                aria-controls={`tide-panel-${id}`}
                className="tide-tab miadi-press"
                onClick={() => chooseTab(id)}
                onKeyDown={e => {
                  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
                  const at = TABS.findIndex(t => t.id === id)
                  const to = TABS[(at + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length].id
                  chooseTab(to)
                  document.getElementById(`tide-tab-${to}`)?.focus()
                }}
              >
                <Icon size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                {word}
                {count !== null && <span className="tide-tab__count">{count}</span>}
                {id === "drafts" && draftsArmed > 0 && (
                  <span className="tide-tab__armed" title={`${draftsArmed} armed to send at a moment`} aria-label={`${draftsArmed} armed to send`}>
                    <AlarmClock size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                    {draftsArmed}
                  </span>
                )}
                {id === "drafts" && draftsBecame > 0 && (
                  <span className="tide-tab__became" title={`${draftsBecame} became ${draftsBecame === 1 ? "its session" : "their sessions"} just now`} aria-label={`${draftsBecame} became ${draftsBecame === 1 ? "a session" : "sessions"} just now`}>
                    <CircleCheck size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                    {draftsBecame}
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <div className="tide-head__spacer" />
        <TransportBadge health={health} />
        {snapshot && (
          <span className="tide-head__ts">
            <StatusClock snapshotAt={snapshot.timestamp} meta={terminalsMeta} health={health} />
          </span>
        )}
        <button
          onClick={() => {
            void loadContext()
            setDraftsReload(n => n + 1)
          }}
          className="tide-head__refresh miadi-press"
          title="Read the panes and the drafts again"
          aria-label="Read the panes and the drafts again"
        >
          <RotateCw size={15} strokeWidth={1.9} aria-hidden className={loading ? "tide-head__spin" : undefined} style={{ flex: "0 0 auto" }} />
        </button>
        {/* Forces the phone header's second line; display:none above 760px. */}
        <span className="tide-head__break" aria-hidden="true" />
      </div>

      {openSeat && <CompanionOpener seat={openSeat} />}

      {loading && readingSince !== null && <Reaching key={readingSince} since={readingSince} />}

      {error && snapshot && (
        <div className="tide-banner" role="alert" style={{ background: "#2a1a1a", border: "1px solid #5a1a1a", color: "#ff7b72", display: "flex", gap: 8, alignItems: "flex-start" }}>
          <TriangleAlert size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", marginTop: 2 }} />
          <span style={{ flex: "1 1 auto", minWidth: 0 }}>
            The last refresh failed: {error} The panes below are the list read at{" "}
            {new Date(snapshot.timestamp).toLocaleTimeString()}.
          </span>
          <button
            type="button"
            onClick={() => void loadContext()}
            className="tide-head__refresh tide-fault-reread miadi-press"
            title="Read the pane list again now"
            aria-label="Read the pane list again now"
          >
            <RotateCw size={15} strokeWidth={1.9} aria-hidden className={loading ? "tide-head__spin" : undefined} style={{ flex: "0 0 auto" }} />
          </button>
        </div>
      )}

      {/* A fault that produces no arrival miss is still worth saying out loud —
          otherwise a refused inventory renders as an empty herd, which is the
          same lie one section over. */}
      {[healthFault, herdrFault, terminalsFault].filter((f): f is TideFault => f !== null).map((f, i) => (
        <div
          key={`${f.kind}-${i}`}
          role="status"
          aria-live="polite"
          className="tide-fault"
          style={{
            background: f.kind === "auth" ? "#1a1508" : "#2a1a1a",
            border: `1px solid ${f.kind === "auth" ? "#4a3a1a" : "#5a1a1a"}`,
            color: f.kind === "auth" ? "#d8d0c0" : "#ef4444",
          }}
        >
          {f.message}
        </div>
      ))}

      {/* Layout comes from CSS custom properties rather than a literal
          `gridTemplateColumns`, so the 760px block can collapse to one column
          without an inline style to out-shout. */}
      <div
        className={selected && listCollapsed ? "tide-grid is-list-collapsed" : "tide-grid"}
        style={{
          "--tide-cols": selected && !listCollapsed ? "minmax(0,1fr) minmax(0,1fr)" : "minmax(0,1fr)",
          "--tide-list-border": selected ? "1px solid #1a1a1a" : "none",
          "--tide-list-max": selected ? "none" : "860px",
          "--tide-list-margin": selected ? "0" : "0 auto",
        } as CSSProperties}
      >

        {/* Left: pane list */}
        <div className="tide-list">

          {/* Every place an agent ran on this account, found by a word and brought back (jgwill/Miadi#1190). */}
          <SessionsCard active={tab === "sessions"} onOpenSession={openBecameSession} />

          {/* Sessions being prepared, and the author's way to withdraw one (jgwill/Miadi#691). */}
          <DraftsCard
            active={tab === "drafts"}
            reload={draftsReload}
            onCount={onDraftCount}
            onHosts={setDraftHosts}
            onStarts={setDraftStarts}
            onBecame={setBecameSessions}
            onOpenPane={openDraftPane}
            focus={draftFocus}
          />

          {/* A session on a team, started from here (jgwill/Miadi#936). */}
          <TeamStart active={tab === "new"} team={newTeam} onTeam={setNewTeam} prepared={newPrepared} onPrepared={setNewPrepared} />

          {/* Kept mounted when another tab shows: a few hundred panes are slow to draw again in WebKit. */}
          <div id="tide-panel-panes" role="tabpanel" aria-labelledby="tide-tab-panes" hidden={tab !== "panes"}>

          {/* Filter row */}
          {snapshot && (
            <div className="tide-chiprail">
              <button
                onClick={() => setDomainFilter(null)}
                className="tide-chip"
                style={{
                  background: !domainFilter ? "#d4a843" : "#1a1a1a",
                  color: !domainFilter ? "#1a1a1a" : "#959595",
                  border: "1px solid #333",
                }}
              >all</button>
              {Object.keys(snapshot.domain_summary).filter(d => d !== "unknown").map(id => (
                <button key={id}
                  onClick={() => setDomainFilter(id)}
                  className="tide-chip"
                  style={{
                    background: domainFilter === id ? domainColor(id) + "30" : "#1a1a1a",
                    color: domainFilter === id ? domainColor(id) : "#959595",
                    border: `1px solid ${domainFilter === id ? domainColor(id) + "80" : "#333"}`,
                  }}
                >{id}</button>
              ))}
              <button
                onClick={() => setShowUnknown(v => !v)}
                className="tide-chip"
                style={{
                  background: showUnknown ? "#33333330" : "#1a1a1a",
                  color: "#959595", border: "1px solid #2a2a2a",
                }}
              >{showUnknown ? "hide" : "show"} unknown</button>
              {/* The domain counts sit in the room the chips leave on their
                  right, instead of a line of their own above them. Counted from
                  the panes the list shows, so they agree with the tab and the
                  group headings; `domain_summary` also counts desktop windows,
                  which nothing here lists. */}
              <span className="tide-chiprail__summary">
                <DomainSummaryBar summary={paneCounts} />
              </span>
            </div>
          )}

          {/* Find. The domain chips narrow to a project; this narrows to a pane
              BY NAME, which is the whole point of putting names on the cards —
              a title you can read but not search is still thirteen rows to
              scroll. Matches title, pane id, cwd, domain and last command, so
              the habits people already have (typing a path, typing "%22") keep
              working. Not debounced: the list is in memory and a few hundred
              string compares per keystroke is nothing. */}
          {snapshot && (
            <div className="tide-find">
              <label className="tide-find__label" htmlFor="tide-find">find</label>
              {/* On a phone the chip row scrolls sideways and the counts would
                  sit past its end, so there they take the free line beside FIND. */}
              <span className="tide-find__summary">
                <DomainSummaryBar summary={paneCounts} />
              </span>
              <input
                id="tide-find"
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="session, window, account, path, %pane…"
                autoComplete="off"
                spellCheck={false}
                className="tide-find__input"
              />
              {needle && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="tide-find__clear"
                  aria-label="Clear the search"
                >
                  {/* The count is the honesty: a filtered list that does not say
                      it is filtered is how a live pane reads as a gone pane. */}
                  {tmuxMatchCount + herdrMatchCount} match
                  {tmuxMatchCount + herdrMatchCount === 1 ? "" : "es"}
                  <X size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                </button>
              )}
              {/* Today's sessions in one press: session names carry a yyMMddHHmm
                  stamp, so today's yyMMdd ("261122") finds every one started today.
                  Last in the row, so the match count appearing never moves it from
                  under the finger. A second press clears it. */}
              {(() => {
                const today = dayStamp()
                const on = needle === today
                return (
                  <button
                    type="button"
                    // No focus after: on a phone that would raise the keyboard over the results it found.
                    onClick={() => setQuery(on ? "" : today)}
                    className="miadi-press tide-find__today"
                    title={on ? `Clear today's sessions (${today})` : `Find today's sessions (${today})`}
                    aria-label={on ? `Clear today's sessions, ${today}` : `Find today's sessions, ${today}`}
                    aria-pressed={on}
                  >
                    <CalendarDays size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                  </button>
                )
              })()}
            </div>
          )}

          {/* Whose sessions this list holds for the reader, account by account, and what they may do
              with each (jgwill/Miadi#1165). Said once here when a relation or a second account is in
              the list, so no row has to be opened to learn it. */}
          {(() => {
            const held = (snapshot?.accounts ?? []).filter((a) => a.reachable && a.capability)
            if (held.length === 0 || (held.length === 1 && held[0]!.factory && held[0]!.capability === "own")) return null
            return (
              <div className="tide-accounts-held tide-accounts-held--list" role="group" aria-label="The accounts whose sessions you are listed. Press one to find its panes.">
                {held.map((a) => {
                  const words = reachWords({ capability: a.capability!, owner: a.owner }, { account: a.address })
                  const Icon = REACH_ICON[words.kind]
                  const panes = `${a.listed} pane${a.listed === 1 ? "" : "s"}`
                  // The account's rows may all sit in the domain the list folds away: pressing it finds them.
                  const on = needle === a.address.toLowerCase()
                  return (
                    <button
                      key={a.address}
                      type="button"
                      className="tide-accounts-held__one miadi-press"
                      aria-pressed={on}
                      title={on ? "Show every pane again" : `${words.long} Press to find its ${panes}.`}
                      aria-label={on ? `Clear the search for ${a.address}` : `Find the ${panes} of ${a.address}: ${words.facts.join(", ")}`}
                      onClick={() => setQuery(on ? "" : a.address)}
                    >
                      <Icon size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                      <b translate="no">{a.address}</b>
                      <span className="miadi-facts tide-accounts-held__facts">
                        {words.facts.map((fact) => <span key={fact}>{fact}</span>)}
                        <span>{panes}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            )
          })()}

          {/* Accounts that resolve to the reader and could not be read: named with the reason, so a
              list does not read as the whole of what the reader holds (jgwill/Miadi#1165). */}
          {(() => {
            const unread = (snapshot?.accounts ?? []).filter((a) => !a.factory && !a.reachable)
            if (unread.length === 0) return null
            return (
              <div className="tide-accounts-held" role="note">
                <CircleSlash size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                <span>
                  not listed:{" "}
                  {unread.map((a, i) => (
                    <span key={a.address}>{i > 0 ? ", " : ""}<b translate="no">{a.address}</b> ({a.reason ?? "not read"})</span>
                  ))}
                  .
                </span>
              </div>
            )
          })()}

          {/* A search that matches nothing must say so. Otherwise the cockpit
              renders an empty column, which is indistinguishable from an
              inventory that came back empty — the exact lie the fault banners
              above exist to prevent. */}
          {/* Not for a link to an account this cockpit lists no session of: the notice below says that
              one fact, and asking tmux again would not find a session of an account it does not read. */}
          {snapshot && needle && tmuxMatchCount + herdrMatchCount === 0 && !(steerMiss?.kind === "elsewhere" && steerMiss.listed === false) && (
            <div
              role="status"
              aria-live="polite"
              style={{
                padding: "14px 16px", marginBottom: 16, borderRadius: 8,
                border: "1px solid #2a2a2a", background: "#161616",
                fontFamily: "monospace", fontSize: 12, color: "#8a8a8a", lineHeight: 1.6,
              }}
            >
              No pane matches <span style={{ color: "#d4a843" }} translate="no">{query.trim()}</span>.
              {domainFilter && ` The search is limited to the ${domainFilter} domain; choose “all” to search every pane.`}
              {" "}This filters the panes already loaded; it does not ask tmux again.
            </div>
          )}

          {/* An account whose panes are all in the unknown group read as an empty cockpit: "Panes 3", and nothing
              under it (the whole walk of jgwill/Miadi#1197). */}
          {snapshot && !needle && !domainFilter && !showUnknown && visibleGroups.length === 0 && grouped.length > 0 && (
            <div className="tide-panel-hidden" role="status">
              <EyeOff size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
              <span style={{ flex: "1 1 180px" }}>{hiddenPanes === 1 ? "1 pane is" : `${hiddenPanes} panes are`} not listed: no domain is known for {hiddenPanes === 1 ? "it" : "them"}.</span>
              <button type="button" className="miadi-press" onClick={() => setShowUnknown(true)}>
                <Eye size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                {hiddenPanes === 1 ? "List it" : "List them"}
              </button>
            </div>
          )}

          {/* No list was ever read: the fault takes the panel, so an empty column is never
              what a failing server looks like (jgwill/Miadi#1031). */}
          {!loading && !snapshot && error && (
            <div role="alert" className="tide-panel-fault">
              <TriangleAlert size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: "#ff7b72", marginTop: 2 }} />
              <div style={{ minWidth: 0 }}>
                <strong>The pane list could not be read.</strong>
                <div className="tide-panel-fault__why">{error}</div>
                <div className="tide-panel-fault__how">
                  The cockpit asks again every {LIVE_CONTEXT_MS / 1000} s while this page is open.
                </div>
              </div>
              <button
                type="button"
                onClick={() => void loadContext()}
                className="tide-head__refresh tide-fault-reread miadi-press"
                title="Read the pane list again now"
                aria-label="Read the pane list again now"
              >
                <RotateCw size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
              </button>
            </div>
          )}

          {/* Arrival notice. He tapped a promise on his phone and arrived here; the
              honest answer belongs in the document flow, above the inventory —
              not a toast (it auto-dismisses, and he came FOR this answer) and not
              a modal (there is nothing to confirm). Focus is deliberately NOT
              moved: he may want the herd list, not the notice. */}
          {steerMiss && (
            <div
              role="status"
              aria-live="polite"
              style={{
                marginBottom: 16, padding: "12px 14px",
                border: "1px solid #4a3a1a", borderRadius: 8, background: "#1a1508",
                fontSize: 13, lineHeight: 1.6, color: "#d8d0c0",
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong style={{ color: "#e8dcc0" }}>
                    {steerMiss.kind === "locked"
                      ? "Locked — this cockpit needs an operator credential."
                      : steerMiss.kind === "unavailable"
                        ? steerMiss.source === "tmux"
                          ? "The tmux inventory could not be read."
                          : "herdr is not answering on this host."
                        : steerMiss.kind === "drifted"
                          ? "The label moved."
                          : steerMiss.kind === "elsewhere"
                            ? steerMiss.listed === false
                              ? "That session is in an account this cockpit does not list, and nothing was opened."
                              : "That session runs in another account, and it was not opened."
                            : "That pane is not here."}
                  </strong>
                  <div style={{ marginTop: 6 }}>
                    This message named{" "}
                    <span style={{ fontFamily: "monospace", color: "#f0e6d0" }} translate="no">
                      {steerMiss.addr || "an address"}
                    </span>
                    {steerMiss.kind === "drifted" && steerMiss.resolved ? (
                      <>
                        {" "}— the label now resolves to{" "}
                        <span style={{ fontFamily: "monospace", color: "#f0e6d0" }} translate="no">
                          {steerMiss.resolved}
                        </span>
                        . The pane opened is the one the label points at now, not the one the link
                        carried. Read the screen before you send.
                      </>
                    ) : steerMiss.kind === "elsewhere" ? (
                      <>
                        {" "}in{" "}
                        <span style={{ fontFamily: "monospace", color: "#f0e6d0" }} translate="no">{steerMiss.account}</span>
                        {steerMiss.listed === false ? ". This cockpit lists no session of that account, so nothing is known about this one. " : ". It is listed below. "}
                        {factory ? <>This cockpit opens the sessions of <span style={{ fontFamily: "monospace", color: "#f0e6d0" }} translate="no">{tideAccountAddress(factory)}</span> only</> : "This cockpit opens the sessions of the account it runs in only"}
                        . A session of the same name there is another session.
                      </>
                    ) : steerMiss.kind === "locked" ? (
                      <>
                        {" "}— and the portal refused to look it up from this address. Nothing is
                        known about that pane: it is not gone, it is not quiet, it was never asked
                        about. Open this from the host itself, or arrive over a network the portal
                        already trusts.
                      </>
                    ) : steerMiss.kind === "unavailable" && steerMiss.source === "tmux" ? (
                      <>
                        {" "}— and the portal could not enumerate tmux, so <em>nothing is known to be
                        gone</em>. That pane may well be alive and holding your reply; the list simply
                        did not answer. The red line above says why. Reload to try the inventory again.
                      </>
                    ) : steerMiss.kind === "unavailable" ? (
                      <>
                        {" "}— and nothing could be looked up, so <em>nothing is known to be gone</em>.
                        Reload once herdr is back.
                      </>
                    ) : (
                      <>
                        {steerMiss.source === "tmux" && terminalsMeta ? (
                          <>
                            {" "}— absent from a tmux inventory of {terminalsMeta.panes} panes
                            collected {ageWords(terminalsMeta.ageMs)}
                            {terminalsMeta.freshness === "stale" ? ", which is a cached snapshot" : ""}.
                          </>
                        ) : (
                          "."
                        )}{" "}
                        Nothing was selected. A pane id that has been reused belongs to someone else
                        now, so the cockpit will not choose a neighbour for you.
                      </>
                    )}
                  </div>
                  {(steerMiss.kind !== "elsewhere" || steerFrom) && <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                    {steerMiss.kind !== "elsewhere" && <button
                      onClick={() => { setSteerMiss(null); setSteerApplied(false); loadContext() }}
                      style={{
                        minHeight: 44, padding: "0 14px", background: "#2a2210",
                        color: "#f0e6d0", border: "1px solid #5a4a24", borderRadius: 6,
                        cursor: "pointer", fontFamily: "monospace", fontSize: 12,
                        display: "inline-flex", alignItems: "center", gap: 8,
                      }}
                    >
                      <RotateCw size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                      {steerMiss.source === "tmux" ? "Reload the inventory" : "Reload the herd"}
                    </button>}
                    {steerFrom && (
                      <a
                        href={`/voice#${steerFrom}`}
                        style={{
                          minHeight: 44, display: "inline-flex", alignItems: "center",
                          padding: "0 14px", background: "transparent", color: "#c8bca0",
                          border: "1px solid #3a3020", borderRadius: 6,
                          textDecoration: "none", fontFamily: "monospace", fontSize: 12,
                        }}
                      >
                        Back to the message
                      </a>
                    )}
                  </div>}
                </div>
                <button
                  onClick={() => setSteerMiss(null)}
                  aria-label="Dismiss this notice"
                  style={{
                    minWidth: 44, minHeight: 44, background: "transparent",
                    color: "#8a8070", border: "none", cursor: "pointer", fontSize: 18,
                  }}
                >
                  ×
                </button>
              </div>
            </div>
          )}

          {visibleGroups.map(([id, panes]) => (
            <DomainGroup
              key={id}
              domainId={id === "unknown" ? null : id}
              panes={panes}
              selectedPane={selected?.kind === "tmux" ? paneRowKey(selected.pane, selected.pane.tmux_pane) : undefined}
              origin={health?.origin ?? null}
              teams={teams}
              draftHosts={sessionDrafts}
              onOpenDraft={openDraft}
              onOpenSession={openBecameSession}
              isForeign={isForeign}
              ownAccount={factory ? tideAccountAddress(factory) : undefined}
              onSelect={p =>
                setSelected(prev =>
                  prev?.kind === "tmux" && paneRowKey(prev.pane, prev.pane.tmux_pane) === paneRowKey(p, p.tmux_pane)
                    ? null
                    : { kind: "tmux", pane: p },
                )
              }
            />
          ))}

          {/* herdr section — only when the herdr CLI answered (available: true). */}
          {herdrGroups.length > 0 && (
            <div className="tide-herdr">
              <div className="tide-herdr__head">
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: HERDR_ACCENT, flexShrink: 0 }} />
                <span style={{ fontFamily: "monospace", fontSize: 13, fontWeight: 700, color: HERDR_ACCENT }}>herdr</span>
                <span className="tide-herdr__hint" style={{ fontFamily: "monospace", fontSize: 10, color: "#555" }}>
                  session-scoped ids · labels survive restarts
                </span>
              </div>
              {herdrGroups.map(g => (
                <HerdrWorkspaceGroup
                  key={`herdr-ws:${g.id}`}
                  workspaceId={g.id}
                  workspaceLabel={g.label}
                  panes={g.panes}
                  selectedPane={selected?.kind === "herdr" ? selected.pane.pane_id : undefined}
                  onSelect={p =>
                    setSelected(prev =>
                      prev?.kind === "herdr" && prev.pane.pane_id === p.pane_id
                        ? null
                        : { kind: "herdr", pane: p },
                    )
                  }
                />
              ))}
            </div>
          )}
          </div>
        </div>

        {/* Right on a desktop, a bottom sheet on a phone — same component, same
            state, same close path. The scrim and the handle are display:none
            above 760px, so the desktop column is exactly what it was. */}
        {selected && (
          <DragSheet
            onClose={() => setSelected(null)}
            className="tide-detail"
            scrimClassName="tide-scrim"
            handleClassName="tide-sheet-handle"
            handleLabel="Drag down or press to close pane details"
            scrimLabel="Close pane details"
            lockClassName="tide-sheet-open"
          >
            <PaneInspector
              target={selected}
              onClose={() => setSelected(null)}
              teams={teams}
              missions={missions}
              onTeamsChanged={loadTeams}
              onNewSession={openNewSession}
              listCollapsed={listCollapsed}
              onToggleList={() => setListCollapsed(v => !v)}
              initialView={linkedView && linkedView.pane === selectedKey ? linkedView.view : null}
              onViewChange={onPaneView}
              draftHosts={sessionDrafts}
              onOpenDraft={openDraft}
              onOpenSession={openDraftPane}
              liveSessions={listedSessions}
              account={selectedAccount}
              // Two accounts can each hold a pane %0: the inspector starts again when the account changes.
              key={selectedAccount ?? "own"}
            />
          </DragSheet>
        )}
      </div>
    </div>
  )
}
