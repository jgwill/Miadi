"use client"

import { Fragment, useState, useCallback, useEffect, useRef, useMemo, useDeferredValue, type CSSProperties } from "react"
import type { PaneData, HerdrPaneData } from "./pane-card"
import { tideAccountAddress } from "@miadi/tide-contract"
import { DraftChip, HERDR_ACCENT, REACH_ICON, paneTitle, paneTmuxAddress } from "./pane-card"
import { reachWords, showsReach } from "@/lib/session-reach-words"
import type { HostedDraft } from "@/lib/tide-drafts"
import { DomainBadge } from "./domain-badge"
import { ReplyAnnotator, type ReplyAnnotatorHandle } from "./reply-annotator"
import { useAutoGrow } from "./use-autogrow"
import { PopMenu } from "./pop-menu"
import { ArrowDown, ArrowDownToLine, ArrowLeft, ArrowUp, ArrowUpRight, CircleCheck, CircleDashed, CircleDot, CircleSlash, CircleX, CornerDownLeft, Ellipsis, Keyboard, LoaderCircle, Maximize2, MessagesSquare, Minimize2, Monitor, PanelLeftClose, PanelLeftOpen, PenLine, LogIn, RotateCw, Send, Share2, SquareTerminal, ToggleLeft, ToggleRight, TriangleAlert, WrapText, X, type LucideIcon } from "lucide-react"
import { TeamBadge, type TeamsAnswer } from "./team-badge"
import { CompanionBadge } from "./companion-badge"
import { MissionBadge, type SessionMissions } from "./mission-badge"
import { CopyChip } from "./copy-chip"
import type { InspectorView } from "@/lib/tide-view-url"
import { useTideIdentity } from "./use-tide-identity"
import { composerKey, switchComposer, type ComposerTexts } from "@/lib/tide-composer-text"
import { isAgentBusy, isSessionBusy, scriptRuns, startFollow, nextFollow, isFollowing, FOLLOW_POLL_MS, FOLLOW_TIMEOUT_MS, type FollowState } from "@/lib/tide-agent-activity"
import { sessionFrame, type FrameAgent } from "@/lib/tide-session-frame"
import { steerMax } from "@/lib/tide-steer-message"
import { mountedPath } from "@/lib/public-mount"
import { signInHref } from "@/lib/community/return-path"
import { SessionFrameStrip, SESSION_FRAME_CSS } from "./session-frame"
import { DialogueNavBar, Highlight, DIALOGUE_NAV_CSS } from "./dialogue-nav"
import { dialogueIndex, entryClock, humanWords, searchDialogue, toolNamesLine, toolShortName } from "@/lib/tide-dialogue-nav"

/**
 * Inspector CSS, injected ONCE by app/tide/page.tsx alongside PANE_CARD_CSS.
 * Breakpoint 760px is shared with the page: below it this panel is rendered
 * inside a bottom sheet (`.tide-detail`), which is the scroll container the
 * sticky header here sticks to.
 *
 * Everything the phone needs that an inline style cannot express lives here:
 * media queries, `-webkit-overflow-scrolling`, and the 16px input rule that
 * stops iOS Safari zooming the page when the steer box takes focus.
 */
export const PANE_INSPECTOR_CSS = `
/* No overflow: hidden here: the bar's menus open over the body. The corners are on the bar and the composer instead. */
.tide-inspector { background: #1a1a1a; border: 1px solid #333; border-radius: 12px; font-family: monospace; display: flex; flex-direction: column; }
.tide-inspector__head { display: flex; align-items: center; gap: 8px; padding: 8px 10px 8px 14px; border-bottom: 1px solid #2a2a2a; background: #141414; border-radius: 12px 12px 0 0; }
.tide-inspector__title { font-size: 13px; font-weight: 700; flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tide-inspector__id { font-size: 11px; color: #959595; flex-shrink: 0; }
.tide-inspector__cwd { color: #8a8a8a; font-size: 11px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tide-inspector__body { padding: 12px 16px; flex: 1 1 auto; min-height: 0; position: relative; }
/* One square button per action in the bar. */
.tide-icon { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; min-width: 30px; height: 30px; padding: 0 6px; background: none; border: 1px solid #333; color: #a0a0a0; border-radius: 6px; cursor: pointer; font-size: 14px; line-height: 1; font-family: inherit; }
.tide-icon:hover { border-color: #4a4a4a; color: #e0e0e0; }
.tide-icon:disabled { cursor: default; opacity: .6; }
.tide-icon[aria-pressed="true"] { border-color: #d4a84380; color: #d4a843; }
.tide-spin { display: inline-block; animation: tide-spin 1s linear infinite; }
@keyframes tide-spin { to { transform: rotate(360deg) } }
.tide-pill { display: inline-flex; align-items: center; flex-shrink: 0; padding: 2px 9px; border-radius: 999px; border: 1px dashed #3a4a58; background: none; color: #7d93a6; font-family: inherit; font-size: 11px; cursor: pointer; }
.tide-pill.is-set { border-style: solid; border-color: #404040; color: #d0d0d0; }
/* The team's name beside its id where the bar has room; a phone keeps the id alone (jgwill/Miadi#838). */
.tide-team__name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 26ch; }
@media (max-width: 760px) { .tide-team__name { display: none; } }
/* Beside the list the bar is narrow too: the session's own name keeps the room, and the team its id (jgwill/Miadi#936). */
@media (min-width: 761px) { .tide-inspector:not(.is-full) .tide-inspector__head { container-type: inline-size; } }
@container (max-width: 640px) { .tide-team__name { display: none; } .tide-inspector__domain { white-space: nowrap; } }
/* The panel under a bar button (copy targets, team). */
.tide-pop { position: relative; display: inline-flex; flex-shrink: 0; }
.tide-pop__panel { position: absolute; top: calc(100% + 6px); z-index: 70; min-width: 280px; max-width: min(360px, 86vw); max-height: calc(100vh - 160px); overflow-y: auto; background: #141414; border: 1px solid #3a3a3a; border-radius: 10px; box-shadow: 0 12px 30px rgba(0,0,0,.6); padding: 8px; }
.tide-pop__panel--end { right: 0; }
.tide-pop__panel--start { left: 0; }
.tide-pop__panel--up { top: auto; bottom: calc(100% + 6px); }
.tide-pop__list { display: flex; flex-direction: column; gap: 6px; align-items: stretch; }
.tide-pop__item { text-align: left; background: none; border: 1px solid #2a2a2a; color: #d0d0d0; border-radius: 6px; padding: 6px 9px; cursor: pointer; font-family: inherit; font-size: 11px; }
.tide-pop__item[aria-pressed="true"] { border-color: #d4a843; color: #f9f9f9; }
.tide-pop__item:disabled { opacity: .6; cursor: default; }
.tide-pop__item--icon { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; }
.tide-pop__key { color: #d0d0d0; }
.tide-pop__note { font-size: 10px; color: #8a8a8a; line-height: 1.5; word-break: break-word; }
.tide-pop__fault { font-size: 11px; color: #ef4444; }
.tide-pop__link { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; align-self: flex-start; font-size: 11px; color: #d4a843; text-decoration: none; padding: 0 4px; border-radius: 6px; }
.tide-pop__link:hover { text-decoration: underline; }
.tide-pop__start { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11px; color: #d0d0d0; }
.tide-pop__start > span:first-child { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tide-pop__list[data-tide-team-start] { width: min(400px, 86vw); }
.tide-pop__panel:has([data-tide-team-start]) { max-width: min(420px, 92vw); }
.tide-pop__note code { color: #c9b27a; }
/* The bar's ⋯ menu: how the output is shown, read again, copy (jgwill/Miadi#838). */
.tide-pop__label { font-size: 10px; letter-spacing: .08em; text-transform: uppercase; color: #959595; margin-top: 2px; }
.tide-pop__row { display: flex; gap: 6px; }
.tide-pop__row > .tide-pop__item { flex: 1 1 0; text-align: center; }
.tide-pop__item[aria-pressed="false"] { color: #8a8a8a; }
.tide-alert { padding: 8px 10px; background: #2a1a1a; border: 1px solid #5a1a1a; border-radius: 6px; font-size: 11px; color: #ef4444; margin-bottom: 8px; }
/* Nobody is signed in on this address: what is true, and the way through. Not a fault of the pane. */
.tide-signin { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 10px 12px; margin-bottom: 8px; background: #1c1c1c; border: 1px solid #404040; border-radius: 10px; font-family: system-ui, sans-serif; font-size: 12.5px; line-height: 1.45; color: #d0d0d0; }
.tide-signin__words { flex: 1 1 180px; min-width: 0; }
.tide-signin__host { font-family: monospace; color: #f0f0f0; overflow-wrap: anywhere; }
/* Its gold fill is set inline: miadi-press keeps an inline fill and would wash a class's (critic U1). */
.tide-signin__door { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 12px; border-radius: 8px; color: #151515; font-weight: 600; text-decoration: none; white-space: nowrap; }
.tide-signin__door:hover { background: #e8c471 !important; }
.tide-signin__door:focus-visible { outline: 2px solid #f9f9f9; outline-offset: 2px; }
/* A draft written in this pane became another session: one row, the whole of it the way there. */
.tide-became { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; width: 100%; min-height: 40px; padding: 3px 14px; border: 0; border-top: 1px solid #2a2a2a; background: #171717; font: inherit; font-size: 12px; color: #d0d0d0; text-align: left; cursor: pointer; }
.tide-became__word { flex: 0 0 auto; font-family: monospace; font-size: 11px; color: #959595; white-space: nowrap; }
/* Cut at its start: the stamp at the end of a session's name is what tells it from its siblings. */
.tide-became__name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; direction: rtl; text-align: left; font-family: monospace; color: #d4a843; }
.tide-became__go { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; color: #d4a843; }
.tide-became:focus-visible { outline: 2px solid #d4a843; outline-offset: -2px; }
.tide-became__missing { flex: 0 0 auto; display: flex; align-items: flex-start; gap: 7px; padding: 6px 14px 8px; background: #171717; font-size: 12px; line-height: 1.45; color: #ff7b72; }
.tide-became__missing code { font-family: monospace; overflow-wrap: anywhere; }
.tide-scrollback {
  background: #0a0a0a; border: 1px solid #2a2a2a; border-radius: 8px;
  padding: 10px 12px;
  max-height: 280px;
  overflow-y: auto;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
}
.tide-scrollback__meta { font-size: 10px; color: #959595; margin-bottom: 6px; white-space: nowrap; }
.tide-peek { margin: 0; font-size: 11px; line-height: 1.55; color: #d0d0d0; white-space: pre; }
.tide-peek--wrap { white-space: pre-wrap; word-break: break-word; }
.tide-scrollback--dialogue { max-height: 62vh; max-height: 62dvh; }
.tide-viewtab { background: none; border: 1px solid #2a2a2a; color: #8a8a8a; border-radius: 6px; padding: 3px 10px; cursor: pointer; font-size: 11px; font-family: monospace; }
.tide-viewtab[aria-pressed="true"] { border-color: #404040; color: #d0d0d0; }
.tide-viewtab:disabled { cursor: default; opacity: .5; }
.tide-dlg { display: flex; flex-direction: column; gap: 10px; font-size: 12px; line-height: 1.55; }
.tide-dlg__human { border-left: 2px solid var(--tide-accent, #d4a843); padding: 2px 0 2px 10px; color: #f0e6cc; white-space: pre-wrap; word-break: break-word; }
.tide-dlg__who { display: block; font-size: 10px; letter-spacing: .08em; text-transform: uppercase; color: #8a7a52; margin-bottom: 2px; }
.tide-dlg__agent { color: #d0d0d0; white-space: pre-wrap; word-break: break-word; }
.tide-dlg__tools { color: #959595; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tide-dlg__note summary { color: #8a8a8a; font-size: 11px; cursor: pointer; }
/* Verbatim: each tool call with its whole input and result (jgwill/Miadi#1031). */
.tide-dlg__call { border-left: 2px solid #2f2f2f; padding: 2px 0 2px 10px; font-size: 11px; }
.tide-dlg__call-head { color: #959595; font-family: monospace; }
.tide-dlg__call-head[data-pending] { color: #d4a843; }
.tide-dlg__call-head[data-error] { color: #ff7b72; }
/* A running script's head: its glyph is the live green, its words stay neutral (critic U12). */
.tide-dlg__call-head[data-pending][data-script] { color: #d0d0d0; }
/* A Code Mode script's calls (jgwill/Miadi#1113): one line each, a path cut at its start. */
.tide-dlg__script-call { display: flex; align-items: center; min-width: 0; padding-left: 14px; color: #959595; font-size: 11px; white-space: nowrap; }
.tide-dlg__script-call--nested { padding-left: 30px; }
.tide-dlg__script-call[data-error] { color: #ff7b72; }
.tide-dlg__script-call-name { flex: 0 0 auto; margin-right: 5px; }
.tide-dlg__script-call-brief { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.tide-dlg__script-call-brief--path { direction: rtl; text-align: left; }
.tide-dlg__call pre { margin: 4px 0 0; font-family: monospace; font-size: 11px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; color: #c8c8c8; }
.tide-dlg__call pre:last-child { color: #b0b0b0; }
.tide-steer-wrap { position: relative; flex: 1 1 auto; min-width: 0; display: flex; }
.tide-steer-wrap .tide-steer-input { flex: 1 1 auto; min-width: 0; }
/* The count is a line of its own over the box, never over the text typed (critic U3), and
   stays while the keyboard is up. */
.tide-steer-count { display: flex; align-items: center; justify-content: flex-end; gap: 5px; font-family: monospace; font-size: 11px; color: #959595; }
.tide-steer-count[data-over] { color: #ff7b72; font-size: 12px; }
.tide-dlg__label { display: block; margin-top: 4px; font-family: monospace; font-size: 10px; letter-spacing: .06em; color: #959595; }
.tide-dlg__note div { color: #a0a0a0; white-space: pre-wrap; word-break: break-word; margin-top: 6px; }
/* Sent, agent working, answered, an error: one line over the top of the
   conversation. It takes no room, so nothing under it moves when it comes and goes. */
.tide-toast { position: absolute; top: 18px; right: 24px; z-index: 5; max-width: calc(100% - 48px); display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px; border: 1px solid #2f3a2f; background: rgba(14, 14, 14, .92); color: #63c077; font-family: inherit; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; box-shadow: 0 4px 14px rgba(0,0,0,.5); }
/* Under the history bar when it shows, so a toast never covers its buttons. */
.tide-conv:not([hidden]):has(> .tide-hist) ~ .tide-toast { top: 62px; }
.tide-toast--busy { color: #d4a843; border-color: #4a3f22; }
.tide-toast--info { color: #a0a0a0; border-color: #333; }
.tide-toast--error { color: #ef4444; border-color: #5a1a1a; white-space: normal; border-radius: 10px; pointer-events: auto; cursor: pointer; text-align: left; }
.tide-follow__dot { flex-shrink: 0; width: 7px; height: 7px; border-radius: 50%; background: #d4a843; animation: tide-follow-pulse 1.2s ease-in-out infinite; }
@keyframes tide-follow-pulse { 0%, 100% { opacity: .35 } 50% { opacity: 1 } }
/* The composer: last in the panel, like a chat window's input. */
.tide-composer[hidden] { display: none; }
.tide-composer { border-top: 1px solid #242424; background: #151515; padding: 10px 14px; display: flex; flex-direction: column; gap: 8px; flex: 0 0 auto; border-radius: 0 0 12px 12px; }
.tide-composer__row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.tide-composer__row--sub { gap: 6px; flex-wrap: nowrap; }
/* The text and Send side by side, as every chat input has them. */
.tide-composer__row--main { align-items: flex-end; flex-wrap: nowrap; gap: 8px; }
.tide-composer__row--main .tide-steer-input { flex: 1 1 auto; min-width: 0; }
${SESSION_FRAME_CSS}
${DIALOGUE_NAV_CSS}
.tide-composer__spacer { flex: 1; }
/* Whose session this is and what the reader may do with it (jgwill/Miadi#1165): an icon in the header, its
   sentence on hover and in its panel. A state: dim, never gold. It stays in the header while the phone keyboard is up (critic U37). */
.tide-trust { color: #959595; }
.tide-trust__panel { width: min(320px, 86vw); }
.tide-trust__says { display: flex; align-items: flex-start; gap: 6px; font-family: monospace; font-size: 11px; color: #d0d0d0; }
.tide-trust__says > svg { flex: 0 0 auto; margin-top: 2px; color: #959595; }
.tide-enter { flex-shrink: 0; height: 28px; padding: 0 9px; background: none; border: 1px solid #333; color: #8a8a8a; border-radius: 6px; cursor: pointer; font-family: inherit; font-size: 12px; white-space: nowrap; }
.tide-enter[aria-pressed="true"] { border-color: #d4a84380; color: #d4a843; background: #d4a84314; }
/* The switch beside the text shows only while the phone keyboard hides the row under it. */
.tide-enter--inline { display: none; }
.tide-keys { display: inline-flex; gap: 4px; }
.tide-key { min-width: 34px; height: 28px; padding: 0 8px; background: #101010; border: 1px solid #3a3a3a; color: #e0e0e0; border-radius: 6px; cursor: pointer; font-family: inherit; font-size: 14px; line-height: 1; }
.tide-key:hover { border-color: #d4a84380; }
.tide-key:disabled { opacity: .6; cursor: default; }
.tide-steer-input { width: 100%; box-sizing: border-box; background: #0e0e0e; border: 1px solid #333; border-radius: 10px; color: #f0f0f0; font-family: monospace; font-size: 13px; line-height: 1.45; padding: 9px 12px; resize: none; outline: none; min-height: 40px; }
.tide-steer-input:focus { border-color: #d4a84366; }
.tide-send { flex-shrink: 0; display: inline-flex; align-items: center; gap: 7px; border: none; border-radius: 10px; padding: 0 16px; height: 40px; font-size: 13px; font-weight: 700; font-family: inherit; cursor: pointer; background: #2a2a2a; color: #a0a0a0; white-space: nowrap; }
.tide-send[data-ready="yes"] { background: #d4a843; color: #1c1c1c; }
.tide-send:disabled { cursor: default; }
.tide-preview { background: #0a0a0a; border: 1px solid #2a2a2a; border-radius: 8px; padding: 8px 12px; }
.tide-preview pre { margin: 0; font-size: 10px; color: #9fc6a8; white-space: pre-wrap; word-break: break-word; }
.tide-preview__label { font-size: 9px; letter-spacing: .08em; color: #555; margin-bottom: 4px; }
.tide-preview__note { font-size: 10px; color: #8a8a8a; margin-top: 6px; }
/* One shell in every mode (review a425d070, second pass): the bar at the top,
   the composer locked at the bottom, and between them the conversation, the only
   part that scrolls. Dragging the agent's words scrolls them, and nothing else
   moves. :not([hidden]) because a display rule would otherwise show a hidden view. */
.tide-inspector__body { display: flex; flex-direction: column; overflow: hidden; }
.tide-conv:not([hidden]) { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.tide-conv .tide-scrollback { flex: 1 1 auto; min-height: 0; max-height: none; }
.tide-annotate-wrap:not([hidden]) { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
/* Annotating is a chat too: the reply's parts scroll, and the note box opens under
   the part tapped, inside them. Under the parts: the folded review and deliver. */
.tide-annotate { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.tide-annotate .annotate { flex: 1 1 auto; min-height: 0; }
.tide-annotate .annotate > * { flex: 0 0 auto; }
.tide-annotate .annotate-blocks { flex: 1 1 auto; min-height: 64px; max-height: none; overflow-y: auto; }
.tide-annotate .annotate-box { max-height: 18vh; overflow-y: auto; }
.tide-annotate .annotate-review-box:not([open]) { padding-top: 6px; padding-bottom: 6px; }
/* The box under a part: "use selected words" and the signer share a line, the note and
   the kind with mark take one each. */
.tide-annotate .annotate-part > .annotate-composer { flex-direction: row; flex-wrap: wrap; align-items: center; column-gap: 10px; }
.tide-annotate .annotate-part > .annotate-composer > .annotate-note,
.tide-annotate .annotate-part > .annotate-composer > .annotate-error,
.tide-annotate .annotate-part > .annotate-composer > .annotate-author { flex: 1 1 100%; }
/* The marks a part holds are beside it; an empty list box under the note only takes room. */
.tide-annotate .annotate-box[data-annotate-marks]:not(:has(.annotate-mark)) { display: none; }
/* Beside the list (desktop) the panel's height is set by where it starts
   (--tide-avail, app/tide/page.tsx useDetailFit), never by its content, so the
   composer does not move when the conversation is short or a view changes. */
@media (min-width: 761px) {
  .tide-inspector:not(.is-full) { height: calc(100vh - 120px); height: var(--tide-avail, calc(100dvh - 120px)); min-height: 420px; }
}
.tide-inspector.is-full { position: fixed; left: 0; right: 0; bottom: auto; z-index: 60; top: var(--tide-vvtop, 0px); height: 100vh; height: var(--tide-vvh, 100dvh); border: none; border-radius: 0; background: #101010; }
.tide-inspector.is-full .tide-inspector__head, .tide-inspector.is-full .tide-composer { border-radius: 0; }
.tide-inspector.is-full .tide-conv:not([hidden]), .tide-inspector.is-full .tide-annotate-wrap:not([hidden]) { width: 100%; max-width: 1100px; margin: 0 auto; }
@media (min-width: 761px) { .tide-inspector.is-full .tide-composer { padding-bottom: calc(10px + env(safe-area-inset-bottom)); } }
/* Full screen on a tablet or a desktop takes the screen (jgwill/Miadi#1121): top to bottom of the
   layout viewport, whatever the visual viewport read last, so no band of the list shows under it.
   While the on-screen keyboard is up it is the visible part above the keyboard, as on a phone. */
@media (min-width: 761px) { html:not([data-tide-keyboard]) .tide-inspector.is-full { top: 0; bottom: 0; height: auto; } }
/* In full screen the reading area stretches in every view, the screen and herdr as the dialogue,
   by a rule of its own: the 280px and 62dvh caps never bind there (jgwill/Miadi#1121). */
.tide-inspector.is-full .tide-scrollback { flex: 1 1 auto; min-height: 0; max-height: none; }
/* The foot lines up with the reading column it serves (1100px, centred): the state strip's glyph
   and the composer start where the column's text starts, not at the screen's edge. */
@media (min-width: 761px) { .tide-inspector.is-full .tide-frame, .tide-inspector.is-full .tide-composer { padding-left: max(14px, calc((100% - 1100px) / 2 + 13px)); padding-right: max(14px, calc((100% - 1100px) / 2 + 13px)); } }
@media (prefers-reduced-motion: reduce) { .tide-follow__dot, .tide-spin { animation: none; } }
@media (max-width: 760px) {
  /* Inside the sheet the panel is the sheet and fills it: its own frame would double the border. */
  .tide-inspector { flex: 1 1 auto; min-height: 0; border: none; border-radius: 0; background: transparent; }
  .tide-inspector__head, .tide-composer { border-radius: 0; }
  /* One line: the name takes what the icons leave. The id, the domain and the
     folder are on the pane's card and in the ⋯ menu (jgwill/Miadi#838). */
  .tide-inspector__head { padding: 4px 8px 4px 12px; gap: 6px; flex-wrap: nowrap; }
  .tide-inspector__cwd, .tide-inspector__id, .tide-inspector__domain, .tide-wide-only { display: none; }
  .tide-inspector__title { flex: 1 1 auto; }
  /* The sheet is the frame: the conversation runs edge to edge, with no border
     or margin of its own, in the sheet and in full screen (jgwill/Miadi#838). */
  .tide-inspector__body { padding: 0; }
  .tide-annotate-wrap:not([hidden]) { padding: 6px 8px; }
  .tide-icon { min-width: 38px; height: 38px; }
  .tide-icon--list { display: none; }
  .tide-pill { min-height: 32px; }
  .tide-inspector__tap { min-height: 38px; }
  .tide-scrollback { padding: 8px 12px; border: none; border-radius: 0; }
  .tide-alert { margin: 6px 8px; }
  .tide-signin { margin: 6px 8px; }
  .tide-toast { top: 8px; right: 10px; max-width: calc(100% - 20px); }
  .tide-conv:not([hidden]):has(> .tide-hist) ~ .tide-toast { top: 56px; }
  /* Locked at the bottom of the sheet, with exactly the room that something
     floats over (data-tide-room, lib/tide-viewport.ts): the home indicator
     alone when the address bar is on top, Safari's tab bar when it is at the
     bottom, the keyboard's AutoFill pills while typing on iOS 26. */
  .tide-composer { padding: 6px 10px calc(env(safe-area-inset-bottom) + 6px); gap: 6px; }
  html[data-tide-room="tab-bar"] .tide-composer { padding-bottom: calc(env(safe-area-inset-bottom) + 96px); }
  html[data-tide-keyboard] .tide-composer { padding-bottom: 6px; }
  /* Full screen paints the strip under the keyboard's AutoFill pills as the sheet does (app/tide/page.tsx). */
  html[data-tide-keyboard] .tide-inspector.is-full { box-shadow: 0 160px 0 0 #151515; }
  /* While typing, the composer is the text and Send: the keys and the menus
     wait under the keyboard, and the conversation keeps the room. */
  html[data-tide-keyboard] .tide-composer__row--sub { display: none; }
  /* Its Enter switch comes up beside the text, as tall as the text box, the word under the icon. */
  html[data-tide-keyboard] .tide-enter--inline { display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; height: 44px; min-width: 50px; padding: 0 6px; font-size: 11px; }
  /* < 16px in a focused field is what makes iOS Safari zoom the whole page.
     One line when empty, three at most as it grows, then it scrolls inside. */
  .tide-steer-input { font-size: 16px !important; min-height: 44px; max-height: calc(3 * 1.45em + 20px); }
  .tide-send { height: 44px; }
  .tide-enter { height: 38px; }
  .tide-key { min-width: 40px; height: 38px; font-size: 16px; }
  /* On a phone the reply's parts keep at least 40% of the panel above the note box. */
  .tide-annotate .annotate-blocks { min-height: 40%; }
  /* A menu spans the screen on a phone, so it never runs past the edge (review
     F12), and opens under the bar of the visible viewport, keyboard or not. */
  .tide-pop { position: static; }
  .tide-pop__panel, .tide-pop__panel--start, .tide-pop__panel--end, .tide-pop__panel--up { position: fixed; left: 12px; right: 12px; top: calc(var(--tide-vvtop, 0px) + 72px); bottom: auto; max-width: none; }
}
`

/**
 * What the inspector points at — one tmux pane or one herdr pane. The two id
 * grammars never mix: tmux "%56" (numeric index on the wire), herdr "w1:p2"
 * (session-scoped, sent verbatim, never stripped).
 */
export type InspectorTarget =
  | { kind: "tmux"; pane: PaneData }
  | { kind: "herdr"; pane: HerdrPaneData }

interface ResolvedTarget {
  session_name: string
  window_name: string
  pane_id: string
  cwd: string
  command: string
  domain_id: string | null
  domain_confidence: number
  attach_command: string
  switch_command?: string
  select_pane_command?: string
}

interface PeekData {
  target: string
  resolved: ResolvedTarget | null
  content: string
  /** ironsilk ≥ 0.9.43: the pane is on the alternate screen and `content` is its screen alone (jgwill/Miadi#774). */
  alternate_screen?: boolean
}

/** Scrollback asked of a pane on the normal screen. At least 100 lines (jgwill/Miadi#774). */
const PEEK_LINES = 150
/** Asks app/tide/page.tsx useVisibleViewport to read the visible viewport now (jgwill/Miadi#1121). */
export const TIDE_VIEWPORT_EVENT = "tide:viewport"
/** While the inspector is open, the screen is read again this long after the last read ended. */
const LIVE_PEEK_MS = 3000
/** The dialogue costs a transcript parse, so it is read again less often. */
const LIVE_DIALOGUE_MS = 6000
/** The verbatim reading carries every tool result (700 KB for a 90-entry session, 2026-11-16), so it is read again less often still. */
const LIVE_VERBATIM_MS = 15000
/** A pane whose agent is not known yet (a session still starting) is asked again this often, for this long (jgwill/Miadi#1031). */
const DIALOGUE_RETRY_MS = 5000
const DIALOGUE_WAIT_MS = 3 * 60_000
/** The runtime's reasons that mean "not yet" rather than "never": no agent registered yet, no transcript written yet. */
const DIALOGUE_NOT_YET = /no agent session is known|no transcript found/
/** The composer shows the count from here on. */
const COUNT_FROM = 1000

const peekText = (p: PeekData | HerdrPeekData | null) =>
  !p ? null : "multiplexer" in p ? p.text : p.content
const dialogueMark = (d: DialogueData | null) => {
  const last = d?.entries[d.entries.length - 1]
  // A call's result arrives without a new entry, so the last entry's calls are part of the mark.
  const calls = (last?.tools ?? []).map(t => `${t.pending ? "p" : "d"}${t.result?.length ?? 0}.${t.calls?.length ?? 0}${t.calls?.some(c => c.pending) ? "p" : ""}`).join(",")
  return d ? `${d.total}:${d.entries.length}:${last?.at ?? ""}:${last?.text.length ?? 0}:${calls}:${d.agent?.status ?? ""}` : null
}

/** herdr peek wire shape — has NO `resolved`/`content`; the text lives in `text`/`lines`. */
interface HerdrPeekData {
  multiplexer: "herdr"
  pane: string
  lines: string[]
  text: string
}

/** `/api/tide/transcript` — mirrors @miadi/tide's TideTranscriptResult (jgwill/Miadi#726). */
export interface DialogueEntry {
  role: "human" | "agent" | "tools" | "note"
  kind: string
  text: string
  at: string
  /** `pending`: no result yet. `input` and `result` only in the verbatim reading (jgwill/Miadi#1031). */
  tools?: DialogueTool[]
}
/** A Code Mode script carries its number and the calls it made (jgwill/Miadi#1113). */
export interface DialogueTool {
  name: string
  brief: string
  pending?: boolean
  input?: string
  result?: string
  is_error?: boolean
  script?: number
  calls?: { name: string; brief: string; pending?: boolean; is_error?: boolean }[]
}

/** `REPL #4 · 3 calls: Read the capture`: a script named with its number and its call count first, so a narrow row keeps the count (critic U7). */
const toolText = (t: DialogueTool) => {
  const name = t.script ? `${toolShortName(t.name)} #${t.script}` : toolShortName(t.name)
  const calls = t.calls?.length ? ` · ${t.calls.length} call${t.calls.length === 1 ? "" : "s"}` : ""
  return `${name}${calls}${t.brief ? `: ${t.brief}` : ""}`
}

const GLYPH_STYLE = { display: "inline-block", verticalAlign: "-1px", marginRight: 5, flex: "0 0 auto" } as const
/** A script's or a call's state as a glyph and a word: running, failed, done. */
const stateOf = (t: { pending?: boolean; is_error?: boolean }) =>
  t.pending ? { Icon: CircleDot, word: "running", color: "#6cc28a" } : t.is_error ? { Icon: CircleX, word: "failed", color: "#ff7b72" } : { Icon: CircleCheck, word: "done", color: undefined }

/** A script failed, or one of its calls did (critic U17). */
const scriptState = (t: DialogueTool) => stateOf({ pending: t.pending, is_error: t.is_error || !!t.calls?.some(c => c.is_error) })

/** The state glyph of a script on its compact line, or of a group of scripts: running when one runs, failed when one failed (critic U4). */
function ScriptGlyph({ t, group }: { t?: DialogueTool; group?: DialogueTool[] }) {
  const list = group ?? (t ? [t] : [])
  if (!list.length || !list.every(x => x.calls)) return null
  const states = list.map(scriptState)
  const s = states.find(x => x.word === "running") ?? states.find(x => x.word === "failed") ?? states[0]
  return <><s.Icon size={11} strokeWidth={1.9} aria-hidden style={{ ...GLYPH_STYLE, color: s.color }} /><span className="sr-only">{s.word}: </span></>
}

/** Tools whose brief is a path: cut at its start, so the file's name shows (critic U2). */
const PATH_TOOLS = new Set(["Read", "Write", "Edit", "MultiEdit", "NotebookEdit", "NotebookRead", "Glob", "Grep", "LS"])
/** A shell call from a script carries the folder the script set (`cd '<dir>' && …`): the command is what follows (critic U11). */
const callBrief = (c: { name: string; brief: string }) => (c.name === "Bash" ? c.brief.replace(/^(?:cd (?:'[^']*'|\S+) && )+/, "") : c.brief)

/** The calls a script made, one line each: its state a glyph and a word, a path cut at its start, the whole in `title`. */
function ScriptCalls({ calls, query, nested = false }: { calls: NonNullable<DialogueTool["calls"]>; query: string; nested?: boolean }) {
  return (
    <>
      {calls.map((c, k) => {
        const s = stateOf(c)
        const brief = callBrief(c)
        const path = PATH_TOOLS.has(c.name)
        return (
          <div key={k} className={`tide-dlg__script-call${nested ? " tide-dlg__script-call--nested" : ""}`} data-error={c.is_error ? "" : undefined} title={`${c.name}${brief ? `: ${brief}` : ""}`}>
            <s.Icon size={11} strokeWidth={1.9} aria-hidden style={{ ...GLYPH_STYLE, color: s.color }} />
            {!c.is_error && <span className="sr-only">{s.word}: </span>}
            <span className="tide-dlg__script-call-name">{toolShortName(c.name)}{c.is_error ? " · failed" : ""}{brief ? ":" : ""}</span>
            {brief && (
              <span className={`tide-dlg__script-call-brief${path ? " tide-dlg__script-call-brief--path" : ""}`}>
                {path ? "\u200E" : null}<Highlight text={brief} query={query} />{path ? "\u200E" : null}
              </span>
            )}
          </div>
        )
      })}
    </>
  )
}
interface DialogueData {
  agent: FrameAgent | null
  total: number
  entries: DialogueEntry[]
  error: string | null
}

const HUMAN_LABEL: Record<string, string> = { prompt: "you", queued: "you · while it worked", command: "command" }

/** The keys the cockpit can press in a tmux pane: @miadi/tide's PANE_KEYS, mirrored for the browser bundle. */
type PaneKeyName = "Up" | "Down" | "Enter"
// lucide icons for the bar and the composer (skills/miadi-ui-signature: every action is an icon).
const KEY_GLYPH: Record<PaneKeyName, LucideIcon> = { Up: ArrowUp, Down: ArrowDown, Enter: CornerDownLeft }
const ICON = { size: 16, strokeWidth: 1.9, "aria-hidden": true } as const

/**
 * The agent's conversation as the transcript holds it. The screen view cannot
 * show this: a Claude TUI draws on the alternate screen, so tmux keeps one
 * screenful of it however many lines are asked for. Each entry carries its index
 * (`data-entry`) so the history bar can go to it, and the entry a search stands
 * on is marked and, for a group of calls, opened to one line per call.
 */
export function DialogueView({ entries, verbatim = false, query = "", current = -1 }: { entries: DialogueEntry[]; verbatim?: boolean; query?: string; current?: number }) {
  const now = new Date()
  const hit = (i: number) => (i === current ? "current" : undefined)
  const at = (iso: string) => (iso ? new Date(iso).toLocaleString() : undefined)
  return (
    <div className="tide-dlg">
      {entries.map((e, i) => {
        const clock = entryClock(e.at, now)
        if (e.role === "tools" && verbatim) {
          return (
            <div key={i} data-entry={i} data-hit={hit(i)} className="tide-dlg" style={{ gap: 6 }}>
              {(e.tools ?? []).map((t, j) => (
                <div key={j} className="tide-dlg__call" title={at(e.at)}>
                  <div className="tide-dlg__call-head" data-pending={t.pending ? "" : undefined} data-error={t.is_error ? "" : undefined} data-script={t.calls ? "" : undefined}>
                    {j === 0 && clock && <span className="tide-dlg__clock" style={{ marginRight: 7 }}>{clock}</span>}
                    {t.pending && t.calls
                      ? <CircleDot size={12} strokeWidth={1.9} aria-hidden style={{ display: "inline-block", verticalAlign: "-2px", marginRight: 5, color: "#6cc28a" }} />
                      : t.pending
                      ? <CircleDashed size={12} strokeWidth={1.9} aria-hidden style={{ display: "inline-block", verticalAlign: "-2px", marginRight: 5 }} />
                      : t.is_error
                        ? <CircleX size={12} strokeWidth={1.9} aria-hidden style={{ display: "inline-block", verticalAlign: "-2px", marginRight: 5 }} />
                        : <CircleCheck size={12} strokeWidth={1.9} aria-hidden style={{ display: "inline-block", verticalAlign: "-2px", marginRight: 5 }} />}
                    {!t.pending && !t.is_error && <span className="sr-only">done: </span>}
                    <Highlight text={toolText(t)} query={query} />{t.pending ? " · no result yet" : t.is_error ? (t.calls ? " · failed" : " · error") : ""}
                  </div>
                  {t.calls?.length ? <ScriptCalls calls={t.calls} query={query} /> : null}
                  {t.input && <><span className="tide-dlg__label">input</span><pre><Highlight text={t.input} query={query} /></pre></>}
                  {typeof t.result === "string" && <><span className="tide-dlg__label">result</span><pre>{t.result ? <Highlight text={t.result} query={query} /> : "(empty)"}</pre></>}
                </div>
              ))}
            </div>
          )
        }
        if (e.role === "human") {
          return (
            <div key={i} data-entry={i} data-hit={hit(i)} className="tide-dlg__human" title={at(e.at)}>
              <span className="tide-dlg__who">
                {HUMAN_LABEL[e.kind] ?? "you"}
                {clock && <span className="tide-dlg__clock"> · {clock}</span>}
              </span>
              <Highlight text={humanWords(e.text)} query={query} />
            </div>
          )
        }
        if (e.role === "tools") {
          const tools = e.tools ?? []
          const first = tools[0]
          // One call is named with its brief; a group names every tool once, with its count.
          const inner = tools.reduce((n, t) => n + (t.calls?.length ?? 0), 0)
          // A Code Mode group is all scripts: say so once, with the calls they made (critic U10).
          const allScripts = tools.length > 0 && tools.every(t => t.calls)
          const line = tools.length === 1 && first
            ? toolText(first)
            : allScripts
              ? `${tools.length} scripts · ${inner} call${inner === 1 ? "" : "s"} inside them`
              : `${tools.length} tool calls · ${toolNamesLine(tools)}${inner ? ` · ${inner} calls inside scripts` : ""}`
          return (
            <div key={i} data-entry={i} data-hit={hit(i)} title={`${at(e.at) ?? ""}\n${tools.map(t => `${t.name}: ${t.brief}`).join("\n")}`}>
              <div className="tide-dlg__tools">
                {clock && <span className="tide-dlg__clock">{clock}</span>}
                ⎿ {tools.length === 1 && first ? <ScriptGlyph t={first} /> : allScripts ? <ScriptGlyph group={tools} /> : null}<Highlight text={line} query={query} />
              </div>
              {/* Each script's line, then its own calls under it (critic U3). */}
              {i === current && tools.map((t, j) => (
                <Fragment key={j}>
                  {tools.length > 1 && (
                    <div className="tide-dlg__tools tide-dlg__tool-line">
                      <ScriptGlyph t={t} /><Highlight text={toolText(t)} query={query} />
                    </div>
                  )}
                  {t.calls?.length ? <ScriptCalls calls={t.calls} query={query} nested={tools.length > 1} /> : null}
                </Fragment>
              ))}
            </div>
          )
        }
        if (e.role === "note") {
          return (
            <details key={i} data-entry={i} data-hit={hit(i)} className="tide-dlg__note" open={i === current || undefined}>
              <summary>conversation compacted · summary{clock ? ` · ${clock}` : ""}</summary>
              <div><Highlight text={e.text} query={query} /></div>
            </details>
          )
        }
        return <div key={i} data-entry={i} data-hit={hit(i)} className="tide-dlg__agent" title={at(e.at)}><Highlight text={e.text} query={query} /></div>
      })}
    </div>
  )
}

interface SteerResult {
  mode: "sent" | "preview"
  result: {
    target?: string
    submitted?: boolean
    literal_command?: string[]
    submit_command?: string[] | null
    multiplexer?: string
    [key: string]: unknown
  }
}

/** One line over the conversation saying what the last action did (jgwill/Miadi#838). */
interface Notice {
  id: number
  text: string
  tone: "ok" | "info" | "error"
  /** The commands a send ran, for a hover. */
  title?: string
}
/** A notice that is not an error leaves after this long. */
const NOTICE_MS = 4000

export interface PaneInspectorProps {
  target: InspectorTarget
  onClose: () => void
  /** GET /api/tide/teams, loaded by the page; the bar shows and changes this session's team. */
  teams?: TeamsAnswer | null
  /** /api/missions by tmux session, loaded by the page; the bar links this session's missions (jgwill/Miadi#868). */
  missions?: SessionMissions | null
  onTeamsChanged?: () => void
  /** Open the cockpit's New session tab on a team, from the team badge. */
  onNewSession?: (team: string) => void
  /** The page's pane list beside the inspector: the bar's first icon hides or shows it (desktop). */
  listCollapsed?: boolean
  onToggleList?: () => void
  /** The view a bookmark asked for (lib/tide-view-url.ts), applied once, to the pane it arrived with. */
  initialView?: InspectorView | null
  /** Full screen, annotating and the reply part in focus, each time one changes, so the page keeps them in its URL. */
  onViewChange?: (view: InspectorView) => void
  /** The drafts each tmux session holds (the Drafts tab's listing), and the way to one there. */
  draftHosts?: Record<string, HostedDraft[]>
  onOpenDraft?: (id: string) => void
  /** Opens a tmux session's pane in the cockpit; false when the pane list read so far does not hold it. */
  onOpenSession?: (session: string) => boolean
  /** The tmux sessions the pane list holds: a sent draft's session that is open (jgwill/Miadi#1120). */
  liveSessions?: ReadonlySet<string>
  /**
   * The address of the pane's account when it is not the cockpit's own (jgwill/Miadi#1165). It is
   * named to every route, which reads and types through the door of that account. The team, the
   * drafts, the missions and the marks are the cockpit account's records, so none is drawn for it.
   */
  account?: string | null
}

/**
 * One draft written in this pane that became another session: the whole row opens that session
 * in the cockpit. When the pane list read so far does not hold it, the row says so.
 */
function BecameRow({ draft, onOpen }: { draft: HostedDraft; onOpen: (session: string) => boolean }) {
  const [missing, setMissing] = useState(false)
  const name = draft.became ?? ""
  const label = `Draft ${draft.id.slice(0, 8)}, written in this pane, became session ${name}: open that session`
  return (
    <>
      <button type="button" className="miadi-press tide-became" title={label} aria-label={label} onClick={() => setMissing(!onOpen(name))}>
        <CircleCheck size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: "#959595" }} />
        <span className="tide-became__word">draft became</span>
        <span className="tide-became__name">{`\u200e${name}\u200e`}</span>
        <span className="tide-became__go"><SquareTerminal size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} /></span>
      </button>
      {missing && (
        <div className="tide-became__missing" role="alert">
          <TriangleAlert size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", marginTop: 1 }} />
          <span><code>{name}</code> is not in the pane list read so far. The list is being read again; the session may also have closed.</span>
        </div>
      )}
    </>
  )
}

export function PaneInspector({ target, onClose, teams = null, missions = null, onTeamsChanged, onNewSession, listCollapsed = false, onToggleList, initialView = null, onViewChange, draftHosts, onOpenDraft, onOpenSession, liveSessions, account = null }: PaneInspectorProps) {
  const isHerdr = target.kind === "herdr"
  // tmux steers by numeric index (id without "%"); herdr ids go verbatim — NEVER stripped.
  const paneParam = isHerdr ? target.pane.pane_id : target.pane.tmux_pane.replace("%", "")
  const displayId = isHerdr ? target.pane.pane_id : target.pane.tmux_pane
  // The session the person chose in the list: every steer names it, and the route types nothing when the pane sits elsewhere now.
  const expectSession = target.kind === "tmux" ? (target.pane.session_name?.trim() || null) : null
  // Two accounts can hold a session of one name and a pane of one id. Every pane this cockpit opens is in
  // its own account today, so the account is on the id's hover and in the copy list, and the header keeps
  // its width for the session's name (jgwill/Miadi#1165).
  const accountAddress = target.kind === "tmux" && target.pane.account ? tideAccountAddress(target.pane.account) : null
  // What the reader holds on this session, as the listing resolved it (jgwill/Miadi#1165). A
  // witness reads: no control that writes to the session is drawn for them, and none stands
  // disabled in its place. The routes refuse the same acts.
  const reach = target.kind === "tmux" ? target.pane.reach ?? null : null
  const reachSays = showsReach(reach, Boolean(account)) ? reachWords(reach, { account: accountAddress }) : null
  const writes = reachSays?.writes ?? true
  const ReachIcon = reachSays ? REACH_ICON[reachSays.kind] : null
  // The account is named once: the own seat's sentence already says it (critic U27).
  const reachLong = reachSays ? `${reachSays.long}${account && !reachSays.long.includes(account) ? ` Account ${account}.` : ""}` : ""
  // What the factory cites the session by: miadi-tmux://<account>@<host>/<session>.
  const factoryAddress = target.kind === "tmux" && target.pane.account ? paneTmuxAddress(target.pane, null) : null
  // Whose session this is and what the reader may do with it, then the share this session will
  // offer to another account (jgwill/Miadi#1165). Drawn in the trust icon's panel and in the menu.
  const sharing = target.kind === "tmux" ? (
    <>
      <div className="tide-pop__label">sharing</div>
      {reachSays && ReachIcon && (
        <div className="tide-pop__note tide-trust__says" data-reach={reachSays.kind}>
          <ReachIcon size={13} strokeWidth={1.9} aria-hidden />
          <span>{reachLong}</span>
        </div>
      )}
      <button type="button" className="tide-pop__item tide-pop__item--icon" disabled title="Sharing a session with another account comes here (jgwill/Miadi#1165)">
        <Share2 size={13} strokeWidth={1.9} aria-hidden /> share with another account · soon
      </button>
    </>
  ) : null
  const accountQuery = account ? `&account=${encodeURIComponent(account)}` : ""
  const ownRecords = !account
  // The pane's human name, if the list knew one. Same ordering rule the cards
  // follow — name leads, address follows — so the panel a person opens is
  // headed by the thing they clicked, not by the id they could not read.
  const displayTitle = isHerdr ? (target.pane.label ?? null) : paneTitle(target.pane)
  // Durable herdr label: always sent along so steering survives herdr restarts.
  const herdrLabel = isHerdr ? target.pane.label : undefined
  const accent = isHerdr ? HERDR_ACCENT : "#d4a843"

  const [peek, setPeek] = useState<PeekData | HerdrPeekData | null>(null)
  const [peekLoading, setPeekLoading] = useState(false)
  const [peekError, setPeekError] = useState<string | null>(null)
  // Soft wrap defaults ON — that is the behaviour this panel already had. OFF
  // is for TUI output whose columns only line up unwrapped; the horizontal
  // scroll it produces is contained by `.tide-scrollback`, never by the page.
  const [wrapPeek, setWrapPeek] = useState(true)

  // Dialogue vs screen. A tmux pane opens on its agent's dialogue, read from
  // the transcript; a pane with no agent session (a shell, a herdr pane) shows
  // the screen, which is all there is. jgwill/Miadi#726.
  const [view, setView] = useState<"dialogue" | "screen">(isHerdr ? "screen" : "dialogue")
  const [dialogue, setDialogue] = useState<DialogueData | null>(null)
  const [dialogueLoading, setDialogueLoading] = useState(false)
  const [dialogueError, setDialogueError] = useState<string | null>(null)
  // The pane's reads answered 401: nobody is signed in on this address. The list can still show on an
  // address that admits reads by its network (the tailnet), where the screen and the conversation need
  // a person. On 2026-11-24 an admin signed in at the public address read "Unauthorized" twice here.
  const [signedOut, setSignedOut] = useState(false)
  // Every tool call's whole input and result, read on demand: the verbatim reading (jgwill/Miadi#1031).
  const [verbatim, setVerbatim] = useState(false)
  // Why the verbatim reading was turned back off (a runtime older than ironsilk 0.9.81).
  const [verbatimError, setVerbatimError] = useState<string | null>(null)
  // The agent a 404 answer names: known, with no transcript written yet.
  const [startingAgent, setStartingAgent] = useState<FrameAgent | null>(null)
  const transcriptUrl = `/api/tide/transcript?pane=${paneParam}${verbatim && ownRecords ? "&verbatim=1" : ""}${accountQuery}`
  // Read through a ref so loadDialogue keeps one identity: the pane-change effect below
  // depends on it, and a new identity there would reset the inspector on every toggle.
  const transcriptUrlRef = useRef(transcriptUrl)
  transcriptUrlRef.current = transcriptUrl
  // The view went to the screen because no dialogue was found, not because the person chose it:
  // when the dialogue appears (an agent that was still starting) the view goes back to it.
  const autoScreen = useRef(false)
  const dialogueSeq = useRef(0)
  const loadDialogue = useCallback(async (quiet = false) => {
    if (isHerdr) return
    const seq = ++dialogueSeq.current
    if (!quiet) { setDialogueLoading(true); setDialogueError(null) }
    try {
      const r = await fetch(transcriptUrlRef.current)
      const data = await r.json().catch(() => null)
      // A later read owns the state; what this one read still answers its caller (the follow).
      if (seq !== dialogueSeq.current) return r.ok && data && !data.error ? (data as DialogueData) : null
      if (r.status === 401) {
        setSignedOut(true)
        setDialogue(null)
        setDialogueError(null)
        return
      }
      setSignedOut(false)
      if (r.status === 404 && data?.error) {
        // No agent conversation in this pane yet: the screen is the whole story for now. The agent
        // the runtime found is kept, so a session that has not written its transcript yet is not
        // "No agent known yet" (scout of 2026-11-24, A1, jgwill/Miadi#1113).
        setDialogue(null)
        setDialogueError(data.error)
        setStartingAgent(data.agent ?? null)
        setView(v => {
          if (v === "dialogue") autoScreen.current = true
          return "screen"
        })
        return
      }
      // A refusal's sentence says who may read; its `error` is the bare word "Forbidden".
      if (!r.ok || !data || data.error) throw new Error((r.status === 403 && data?.message) || data?.error || `transcript failed (${r.status})`)
      setDialogue(data)
      setDialogueError(null)
      setStartingAgent(null)
      if (autoScreen.current) {
        autoScreen.current = false
        setView("dialogue")
      }
      return data as DialogueData
    } catch (e) {
      const msg = e instanceof Error ? e.message : "transcript failed"
      if (seq === dialogueSeq.current && !quiet && transcriptUrlRef.current.includes("verbatim=1")) {
        // The dialogue already shown stays; the reading goes back to the briefed one and says why.
        setVerbatim(false)
        setVerbatimError(msg)
      } else if (seq === dialogueSeq.current && !quiet) setDialogueError(msg)
    } finally {
      if (seq === dialogueSeq.current) setDialogueLoading(false)
    }
    return null
  }, [isHerdr])
  // Turning the verbatim reading on or off reads the dialogue again at once.
  const verbatimShown = useRef(verbatim)
  useEffect(() => {
    if (verbatimShown.current === verbatim) return
    verbatimShown.current = verbatim
    void loadDialogue()
  }, [verbatim, loadDialogue])

  // Stick-to-bottom. A terminal's newest line is the one you came for, and the
  // container used to open scrolled to the OLDEST of forty. It follows the tail
  // on every refresh UNLESS the reader has scrolled up — then it holds position,
  // because yanking someone away from the line they are reading is worse than
  // making them scroll back down.
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const stickToBottom = useRef(true)
  // How many entries the dialogue held when the reader left its end, so the
  // conversation can say how many arrived since (null while at the end).
  const entryCount = useRef(0)
  const [seenCount, setSeenCount] = useState<number | null>(null)
  const onPeekScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 28
    stickToBottom.current = atEnd
    setSeenCount(prev => (atEnd ? null : prev ?? entryCount.current))
  }, [])
  // The history bar (components/tide/dialogue-nav.tsx): a search over the whole
  // dialogue, the turns a person started, and the two ends. Going to an entry
  // puts it near the top of the conversation and stops the tail from following.
  const [query, setQuery] = useState("")
  const deferredQuery = useDeferredValue(query)
  const [hitPos, setHitPos] = useState(-1)
  // A search goes to the first words it marked in the entry, a third down the conversation,
  // because a long reply can hold them far below its start.
  const goToEntry = useCallback((index: number, toMark = false) => {
    const sc = scrollRef.current
    const entry = sc?.querySelector<HTMLElement>(`[data-entry="${index}"]`)
    if (!sc || !entry) return
    const mark = toMark ? entry.querySelector<HTMLElement>("mark.tide-hit") : null
    const el = mark ?? entry
    stickToBottom.current = false
    if (!mark && !entry.previousElementSibling) { sc.scrollTop = 0; return }
    const room = mark ? sc.clientHeight / 3 : 12
    sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - room
  }, [])
  const goToEnd = useCallback((end: "start" | "newest") => {
    const sc = scrollRef.current
    if (!sc) return
    stickToBottom.current = end === "newest"
    sc.scrollTop = end === "newest" ? sc.scrollHeight : 0
  }, [])

  const [message, setMessage] = useState("")
  // Each pane keeps its own unsent text: opening another pane never carries words typed for
  // one session into another's message box (jgwill/Miadi#1123).
  const composerTexts = useRef<ComposerTexts>(new Map())
  const messageNow = useRef(message)
  messageNow.current = message
  const composerPane = useRef<string | null>(null)
  const steerInputRef = useRef<HTMLTextAreaElement>(null)
  useAutoGrow(steerInputRef, message, 25)
  // Enter is a permission (tide_submit): a person who does not hold it sees no
  // toggle and sends text only. The steer route refuses it for them as well.
  const identity = useTideIdentity()
  const maySubmit = identity.may("tide_submit")
  const [wantEnter, setWantEnter] = useState(true)
  const submitEnter = maySubmit && wantEnter

  // Full screen: the panel takes the viewport and the composer stays at its
  // bottom, as a chat window keeps its input (review a425d070). Escape leaves.
  const [full, setFull] = useState(false)
  // Entering or leaving full screen reads the visible viewport again (app/tide/page.tsx
  // useVisibleViewport): its size is the one in use, not the one last measured (jgwill/Miadi#1121).
  useEffect(() => {
    window.dispatchEvent(new Event(TIDE_VIEWPORT_EVENT))
  }, [full])
  useEffect(() => {
    if (!full) return
    const leave = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) setFull(false)
    }
    document.addEventListener("keydown", leave)
    return () => document.removeEventListener("keydown", leave)
  }, [full])

  // Annotating replaces the conversation with the agent's last reply, its
  // parts and the threads beside them. The annotator stays mounted while
  // hidden, so marks not yet delivered survive going back to the conversation.
  const annotator = useRef<ReplyAnnotatorHandle>(null)
  const [annotating, setAnnotating] = useState(false)
  const [replyLoading, setReplyLoading] = useState(false)
  const [replyBlocks, setReplyBlocks] = useState(0)
  // The reply part a person last tapped while annotating: the URL's `part`.
  const [part, setPart] = useState<number | null>(null)
  const fetchReply = useCallback(async () => {
    if (!annotator.current) return
    setReplyLoading(true)
    setReplyBlocks(await annotator.current.load())
    setReplyLoading(false)
  }, [])
  // Opening annotate fetches only when no reply is loaded yet: a second fetch
  // would start a fresh review and drop a draft (review F3). Read live.
  // Annotating opens in full screen ("to annotate full screen", review a425d070),
  // and going back to the conversation gives back the mode it came from.
  const fullBeforeAnnotate = useRef(false)
  const toggleAnnotate = useCallback(() => {
    const loaded = (annotator.current?.blocks() ?? 0) > 0
    if (!annotating) {
      fullBeforeAnnotate.current = full
      setFull(true)
      if (!loaded) void fetchReply()
    } else {
      setFull(fullBeforeAnnotate.current)
      setPart(null)
    }
    setAnnotating(!annotating)
  }, [annotating, full, fetchReply])

  // A bookmark's view, held until the pane-change reset below applies it, and the
  // page told of every view after that (lib/tide-view-url.ts). This effect sits
  // above that reset, so on the first render it still sees the view pending and
  // keeps quiet instead of reporting the closed view the page would write over it.
  const pendingView = useRef<InspectorView | null>(initialView)
  useEffect(() => {
    if (pendingView.current) return
    onViewChange?.({ full, annotate: annotating, part: annotating ? part : null })
  }, [full, annotating, part, onViewChange])
  const entries = dialogue?.entries
  useEffect(() => { entryCount.current = entries?.length ?? 0 }, [entries])
  const historyRows = useMemo(() => dialogueIndex(entries ?? []), [entries])
  const hits = useMemo(() => searchDialogue(entries ?? [], deferredQuery), [entries, deferredQuery])
  // A new search stands on its newest match: the end of the conversation is where the reader was.
  // The scroll waits for the render that opens the hit (a summary, a group's calls), so it
  // reaches the marked words and not the line above them (critic U1). `seq` lets the same hit go again.
  const [hitJump, setHitJump] = useState<{ index: number; seq: number } | null>(null)
  useEffect(() => { if (hitJump) goToEntry(hitJump.index, true) }, [hitJump, goToEntry])
  useEffect(() => {
    const last = hits.length - 1
    setHitPos(last)
    if (last >= 0) setHitJump(j => ({ index: hits[last], seq: (j?.seq ?? 0) + 1 }))
  }, [deferredQuery]) // eslint-disable-line react-hooks/exhaustive-deps -- a new search, not a refreshed dialogue
  const current = hitPos >= 0 && hitPos < hits.length ? hits[hitPos] : -1
  const stepHit = useCallback((dir: -1 | 1) => {
    if (!hits.length) return
    const next = hitPos < 0 ? hits.length - 1 : (hitPos + dir + hits.length) % hits.length
    setHitPos(next)
    setHitJump(j => ({ index: hits[next], seq: (j?.seq ?? 0) + 1 }))
  }, [hits, hitPos])
  // Follow the tail (declared above with stickToBottom). It runs again when full
  // screen or annotating changes the scroller's size, so the newest line stays in view.
  useEffect(() => {
    const el = scrollRef.current
    if (!el || !stickToBottom.current) return
    el.scrollTop = el.scrollHeight
  }, [peek, wrapPeek, dialogue, view, full, annotating])
  const [steerLoading, setSteerLoading] = useState(false)
  // What the last action did: sent, a key pressed, the agent answered, an error.
  // Shown over the conversation (`.tide-toast`); all but an error fade.
  const [notice, setNotice] = useState<Notice | null>(null)
  const noticeSeq = useRef(0)
  const say = useCallback((text: string, tone: Notice["tone"] = "ok", title?: string) => {
    setNotice({ id: ++noticeSeq.current, text, tone, title })
  }, [])
  useEffect(() => {
    if (!notice || notice.tone === "error") return
    const timer = setTimeout(() => setNotice(n => (n?.id === notice.id ? null : n)), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [notice])

  // Following the agent after the cockpit wrote to it (a send with Enter, or
  // delivered annotations). The scrollback refreshes every FOLLOW_POLL_MS while
  // the turn runs, and `replyEpoch` ticks once the agent has answered, so the
  // annotator loads the new reply. Before this the panel kept showing the old
  // screen and the old reply until both were refreshed by hand.
  const [follow, setFollow] = useState<FollowState | null>(null)
  const [replyEpoch, setReplyEpoch] = useState(0)
  const [followNow, setFollowNow] = useState(() => Date.now())
  const beginFollow = useCallback(() => {
    stickToBottom.current = true
    const t = Date.now()
    setFollowNow(t)
    setFollow(startFollow(t))
  }, [])

  // A peek cut off by a server restart is not a pane problem. systemd stops the
  // server's children with SIGTERM, and the route answers kind "killed"; while
  // the server is down, the fetch rejects or gets an answer that is not JSON.
  // Those ask again quietly, up to 6 times 1.5s apart. Every other error shows
  // at once. `peekSeq` drops a late answer for a pane that is no longer open.
  const peekSeq = useRef(0)
  const peekUrl = isHerdr
    ? `/api/tide/peek?pane=${encodeURIComponent(paneParam)}&lines=${PEEK_LINES}&multiplexer=herdr` +
      (herdrLabel ? `&paneLabel=${encodeURIComponent(herdrLabel)}` : "")
    : `/api/tide/peek?pane=${paneParam}&lines=${PEEK_LINES}${accountQuery}`
  const loadPeek = useCallback(async () => {
    const seq = ++peekSeq.current
    const PEEK_RETRIES = 6
    const PEEK_RETRY_MS = 1500
    setPeekLoading(true)
    setPeekError(null)
    try {
      const url = peekUrl
      for (let attempt = 0; ; attempt++) {
        const answer = await fetch(url).catch(() => null)
        if (answer?.status === 401) {
          if (seq === peekSeq.current) setSignedOut(true)
          return
        }
        const data = answer ? await answer.json().catch(() => null) : null
        const transient = data === null || data.kind === "killed"
        if (transient && attempt < PEEK_RETRIES) {
          await new Promise(resolve => setTimeout(resolve, PEEK_RETRY_MS))
          if (seq !== peekSeq.current) return
          continue
        }
        if (data === null) throw new Error("the server did not answer — it may be restarting; refresh to try again")
        if (data.error) throw new Error((answer?.status === 403 && data.message) || data.error)
        if (seq === peekSeq.current) {
          setPeek(data)
          setSignedOut(false)
        }
        return
      }
    } catch (e) {
      if (seq === peekSeq.current) setPeekError(e instanceof Error ? e.message : "peek failed")
    } finally {
      if (seq === peekSeq.current) setPeekLoading(false)
    }
  }, [peekUrl])

  // One poll per FOLLOW_POLL_MS while following. A poll that gets no screen
  // (a restart, a slow tmux) is time passing, not an answer.
  useEffect(() => {
    if (!follow || !isFollowing(follow)) return
    let cancelled = false
    const timer = setTimeout(async () => {
      // The dialogue follows the turn too, once per poll, so replies appear while the agent writes
      // them, in either view: a Code Mode script runs on after the turn ends, and only the
      // transcript says so, never the screen (jgwill/Miadi#1119).
      const [data, talk] = await Promise.all([fetch(peekUrl).then(r => r.json()).catch(() => null), loadDialogue(true)])
      if (cancelled) return
      const t = Date.now()
      setFollowNow(t)
      if (!data || data.error) {
        setFollow(f => (f && isFollowing(f) ? { ...f, checkedAt: t, phase: t - f.startedAt > FOLLOW_TIMEOUT_MS ? "timeout" : f.phase } : f))
        return
      }
      setPeek(data)
      const screen = typeof data.content === "string" ? data.content : typeof data.text === "string" ? data.text : ""
      setFollow(f => (f ? nextFollow(f, isSessionBusy(screen, talk?.entries), t) : f))
    }, FOLLOW_POLL_MS)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [follow, peekUrl, loadDialogue])
  useEffect(() => {
    if (follow?.phase === "done") {
      setReplyEpoch(e => e + 1)
      say("✓ agent answered")
    } else if (follow?.phase === "timeout") {
      say("stopped following after 15 min · ⋯ → read again", "info")
    }
  }, [follow?.phase, say])
  useEffect(() => {
    if (annotating && replyBlocks > 0) say(`${replyBlocks === 1 ? "1 part" : `${replyBlocks} parts`} · 👍 👎 beside each`, "info")
  }, [annotating, replyBlocks, say])

  // Live reading while the inspector is open. New output in the terminal used
  // to stay out of the panel until someone pressed refresh, so the panel showed
  // what was captured when the pane was opened (jgwill/Miadi#774). Each read is
  // scheduled after the previous one ends, a hidden tab reads nothing, and the
  // follow poll above takes over while it runs. A read that changed nothing
  // does not touch state, so a reader scrolled up keeps their place.
  const following = !!follow && isFollowing(follow)
  useEffect(() => {
    if (following || annotating || view !== "screen") return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      if (document.visibilityState === "visible") {
        const data = await fetch(peekUrl).then(r => r.json()).catch(() => null)
        if (cancelled) return
        if (data && !data.error) setPeek(prev => (peekText(prev) === peekText(data) ? prev : data))
      }
      if (!cancelled) timer = setTimeout(tick, LIVE_PEEK_MS)
    }
    timer = setTimeout(tick, LIVE_PEEK_MS)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [following, annotating, view, peekUrl])
  // A session at work (its turn runs, or a script it dispatched does) is read at the follow's pace,
  // so each output shows within seconds of landing in the transcript (jgwill/Miadi#1119).
  const atWork = dialogue?.agent?.status === "busy" || scriptRuns(dialogue?.entries)
  // Not while annotating: the conversation is hidden then, and re-rendering it each
  // time a working agent's transcript grows stalled the reply being marked on a phone.
  useEffect(() => {
    if (following || annotating || view !== "dialogue" || isHerdr) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      if (document.visibilityState === "visible") {
        const r = await fetch(transcriptUrl).catch(() => null)
        const data = r?.ok ? await r.json().catch(() => null) : null
        if (cancelled) return
        if (data && !data.error) setDialogue(prev => (dialogueMark(prev) === dialogueMark(data) ? prev : data))
      }
      if (!cancelled) timer = setTimeout(tick, atWork ? FOLLOW_POLL_MS : verbatim ? LIVE_VERBATIM_MS : LIVE_DIALOGUE_MS)
    }
    timer = setTimeout(tick, atWork ? FOLLOW_POLL_MS : verbatim ? LIVE_VERBATIM_MS : LIVE_DIALOGUE_MS)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [following, annotating, view, isHerdr, transcriptUrl, verbatim, atWork])
  // A session still starting has no agent or no transcript yet: ask again every
  // DIALOGUE_RETRY_MS, whatever the view, until the dialogue comes or
  // DIALOGUE_WAIT_MS pass. Before this the first 404 put the pane on its screen for
  // good, and a session opened from New session never showed its dialogue (jgwill/Miadi#1031).
  const dialogueWaits = !isHerdr && !dialogue && !!dialogueError && DIALOGUE_NOT_YET.test(dialogueError)
  const [waitingSince, setWaitingSince] = useState<number | null>(null)
  // "since 4 min" moves on its own while the panel is open.
  const [frameNow, setFrameNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setFrameNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!dialogueWaits) { setWaitingSince(null); return }
    const started = Date.now()
    setWaitingSince(started)
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      if (cancelled) return
      if (document.visibilityState === "visible") await loadDialogue(true)
      if (!cancelled && Date.now() - started < DIALOGUE_WAIT_MS) timer = setTimeout(tick, DIALOGUE_RETRY_MS)
      else if (!cancelled) setWaitingSince(null)
    }
    timer = setTimeout(tick, DIALOGUE_RETRY_MS)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [dialogueWaits, loadDialogue])
  // Back from annotating, the conversation is read at once instead of at the next poll.
  const wasAnnotating = useRef(false)
  useEffect(() => {
    if (wasAnnotating.current && !annotating) {
      if (view === "dialogue" && !isHerdr) void loadDialogue(true)
      else if (view === "screen") void loadPeek()
    }
    wasAnnotating.current = annotating
  }, [annotating, view, isHerdr, loadDialogue, loadPeek])
  // The agent's final words of the turn land after the last poll.
  useEffect(() => {
    if (follow?.phase === "done" && view === "dialogue") loadDialogue(true)
  }, [follow?.phase, view, loadDialogue])

  // Auto-load scrollback + resolved target metadata when the selected pane changes,
  // so the copy-session actions are immediately usable without a manual peek.
  useEffect(() => {
    const key = composerKey(isHerdr ? "herdr" : "tmux", paneParam)
    setMessage(switchComposer(composerTexts.current, composerPane.current, key, messageNow.current))
    composerPane.current = key
    setPeek(null)
    setAnnotating(false)
    setPart(null)
    setReplyBlocks(0)
    setNotice(null)
    setFollow(null)
    // A new pane is a new tail to follow, whatever the last one's scroll was.
    stickToBottom.current = true
    setDialogue(null)
    setDialogueError(null)
    setQuery("")
    setSeenCount(null)
    autoScreen.current = false
    setView(isHerdr ? "screen" : "dialogue")
    loadPeek()
    loadDialogue()
    // Back where the bookmark was: full screen, or annotating with its part in view.
    // The reply is the agent's last one; when it has answered since, its part may not exist.
    const linked = pendingView.current
    pendingView.current = null
    if (linked?.annotate && !isHerdr) {
      fullBeforeAnnotate.current = true
      setFull(true)
      setAnnotating(true)
      setPart(linked.part)
      void (async () => {
        await fetchReply()
        await new Promise(resolve => requestAnimationFrame(resolve))
        if (linked.part !== null && !annotator.current?.focusPart(linked.part)) setPart(null)
      })()
    } else if (linked?.full) {
      setFull(true)
    }
  }, [paneParam, isHerdr, loadPeek, loadDialogue, fetchReply])

  // Single direct steer — no proposal/confirm dance. `submit` carries the Enter toggle.
  const sendSteer = useCallback(async () => {
    if (!message.trim()) return
    setSteerLoading(true)
    try {
      const body = isHerdr
        ? {
            pane: paneParam, message, submit: submitEnter,
            multiplexer: "herdr" as const,
            ...(herdrLabel ? { paneLabel: herdrLabel } : {}),
          }
        : { pane: paneParam, message, submit: submitEnter, ...(account ? { account } : {}), ...(expectSession ? { expect_session: expectSession } : {}) }
      const r = await fetch("/api/tide/steer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (r.status === 401) {
        setSignedOut(true)
        return
      }
      const data = (await r.json()) as SteerResult & { error?: string; message?: string }
      if (data.error) throw new Error((r.status === 403 && data.message) || data.error)
      const bin = data.result.multiplexer === "herdr" ? "herdr" : "tmux"
      say(
        `${data.result.submitted === false ? "✓ sent, no Enter" : "✓ sent + Enter"} · ${data.result.target ?? ""}`,
        "ok",
        `${bin} ${(data.result.literal_command ?? []).join(" ")}` +
          (data.result.submit_command ? `\n${bin} ${data.result.submit_command.join(" ")}` : ""),
      )
      setMessage("")
      if (submitEnter) beginFollow()
    } catch (e) {
      say(e instanceof Error ? e.message : "send failed", "error")
    } finally {
      setSteerLoading(false)
    }
  }, [isHerdr, paneParam, herdrLabel, message, submitEnter, beginFollow, say, account, expectSession])

  // One key at a time, to answer an agent's question: ↑ and ↓ move through its
  // choices, ⏎ confirms (jgwill/Miadi#817). The arrows show the screen, where the
  // agent draws its choices and their cursor; the dialogue does not have them.
  const [keyBusy, setKeyBusy] = useState<PaneKeyName | null>(null)
  const sendKey = useCallback(async (key: PaneKeyName) => {
    if (isHerdr) return
    setKeyBusy(key)
    try {
      const r = await fetch("/api/tide/steer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pane: paneParam, key, ...(account ? { account } : {}), ...(expectSession ? { expect_session: expectSession } : {}) }),
      })
      if (r.status === 401) {
        setSignedOut(true)
        return
      }
      const data = await r.json().catch(() => null)
      if (!r.ok || !data || data.error) throw new Error((r.status === 403 && data?.message) || data?.error || data?.message || `the key was not sent (${r.status})`)
      say(`${KEY_GLYPH[key]} pressed · ${data.result?.target ?? ""}`)
      if (key === "Enter") beginFollow()
      else {
        stickToBottom.current = true
        setView("screen")
        setTimeout(() => void loadPeek(), 250)
      }
    } catch (e) {
      say(e instanceof Error ? e.message : "the key was not sent", "error")
    } finally {
      setKeyBusy(null)
    }
  }, [isHerdr, paneParam, beginFollow, loadPeek, say, account])

  // A keyboard sends on Enter, as a chat window does; Shift+Enter adds a line.
  // On a touch screen Enter stays a new line and the Send button sends. The steer
  // route turns line breaks into spaces either way.
  const [keyboard, setKeyboard] = useState(false)
  useEffect(() => {
    const q = window.matchMedia("(pointer: fine)")
    setKeyboard(q.matches)
    const on = () => setKeyboard(q.matches)
    q.addEventListener("change", on)
    return () => q.removeEventListener("change", on)
  }, [])

  // The two peek wire shapes never share keys: herdr carries `multiplexer`/`text`,
  // tmux carries `resolved`/`content`. Branch — the tmux `peek.content` guard
  // would silently render an empty herdr peek.
  const herdrPeek = peek && "multiplexer" in peek && peek.multiplexer === "herdr" ? peek : null
  const tmuxPeek = peek && !("multiplexer" in peek) ? peek : null
  const resolved = tmuxPeek?.resolved ?? null
  // The list names the session the person chose; the peek names the one the server found behind the pane
  // number. When they differ, the number answers for another session (another account's pane of the same
  // number, or a number tmux gave again after it restarted): the composer types nothing into it.
  const movedTo = target.kind === "tmux" && resolved?.session_name && expectSession && resolved.session_name !== expectSession ? resolved.session_name : null

  // Client-side command preview — instant, no server round-trip. Intentionally
  // mirrors @miadi/tide's buildSendKeysPlan / buildHerdrSendKeysPlan rather than
  // importing them: those helpers live alongside execFile/node:child_process in
  // the package client, which must not be pulled into this browser ("use client")
  // bundle.
  const previewCommands = (() => {
    if (target.kind === "herdr") {
      const t = target.pane.pane_id
      const literal = `herdr pane send-text ${t} ${JSON.stringify(message || "…")}`
      const submit = `herdr pane send-keys ${t} Enter`
      return submitEnter ? [literal, submit] : [literal]
    }
    const t = target.pane.tmux_pane
    const literal = `tmux send-keys -l -t ${t} ${JSON.stringify(message || "…")}`
    const submit = `tmux send-keys -t ${t} Enter`
    return submitEnter ? [literal, submit] : [literal]
  })()

  const session = target.kind === "tmux" ? (movedTo ? expectSession : (resolved?.session_name ?? target.pane.session_name ?? null)) : null
  // With the Enter switch off the text is typed into the pane and not submitted: the button says so
  // (Guillaume, 2026-11-22, Q3 of jgwill/Miadi#1082).
  const sendLabel = steerLoading ? (submitEnter ? "Sending" : "Typing") : submitEnter ? "Send" : "Type"
  // A phone's placeholder fits one line: the bar already names the pane.
  // The bar already names the pane, so the placeholder keeps to one line beside Send (critic U10, jgwill/Miadi#1048).
  // The words follow the switch, as the button does: with Enter off, Enter types the text in and submits nothing.
  const placeholder = keyboard ? `Message…  Enter ${submitEnter ? "sends" : "types it in"} · Shift+Enter adds a line` : "Message…"
  const reading = peekLoading || dialogueLoading
  const readAgain = () => { loadPeek(); if (view === "dialogue" || dialogueError) loadDialogue() }
  // The frame reads the dialogue when there is one, else the agent the pane list knew;
  // the screen's spinner says "working" for an agent whose status is unknown.
  const screenText = tmuxPeek?.content ?? ""
  const listedAgent = target.kind === "tmux" ? target.pane.agent ?? null : null
  // Nothing is said before something is known: a pane the list has no agent for, whose first
  // read is still out, is not yet "no agent".
  const frame = isHerdr || (!dialogue && !dialogueError && !listedAgent)
    ? null
    : sessionFrame({
        agent: dialogue?.agent ?? startingAgent ?? listedAgent,
        entries: dialogue?.entries ?? [],
        error: dialogue ? null : dialogueError,
        screenBusy: screenText ? isAgentBusy(screenText) : false,
        // What the pane holds when no agent runs in it: a draft planning a session (jgwill/Miadi#1120).
        drafts: ownRecords && session ? draftHosts?.[session] ?? null : null,
        liveSessions,
      })
  // The count shows near the cap, and the cap is the steer route's (lib/tide-steer-message.ts).
  const cap = steerMax(isHerdr ? "herdr" : "tmux")
  const overCap = message.length > cap
  // While the agent works the toast counts the seconds; an error still comes first. Once the
  // frame at the bottom reads "Working" it is the one progress shown (critic U7, jgwill/Miadi#1048);
  // until then the toast says the send is followed, under the history bar, off the newest line.
  const busy = follow && isFollowing(follow) && !(view === "dialogue" && frame?.state === "working")
    ? `${follow.phase === "working" ? "agent working" : "waiting for the agent"} · ${Math.max(0, Math.round((followNow - follow.startedAt) / 1000))}s`
    : null

  return (
    <div className={full ? "tide-inspector is-full" : "tide-inspector"} data-tide-inspector={full ? "full" : "panel"}>
      {/* The bar, one line: what this pane is, then full screen and close. How
          the output is shown, reading again and the copy targets are in ⋯
          (jgwill/Miadi#838). */}
      <div className="tide-inspector__head">
        {onToggleList && !full && (
          <button
            type="button"
            onClick={onToggleList}
            className="tide-icon tide-icon--list tide-inspector__tap"
            aria-pressed={listCollapsed}
            title={listCollapsed ? "Show the pane list" : "Hide the pane list, give the conversation the width"}
            aria-label={listCollapsed ? "Show the pane list" : "Hide the pane list"}
          >
            {listCollapsed ? <PanelLeftOpen {...ICON} /> : <PanelLeftClose {...ICON} />}
          </button>
        )}
        {displayTitle ? (
          <>
            <span
              translate="no"
              title={
                isHerdr
                  ? "Durable pane label"
                  : `session ${target.pane.session_name ?? "?"} · window ${target.pane.window_name ?? "?"}`
              }
              className="tide-inspector__title"
              style={{ color: accent }}
            >
              {displayTitle}
            </span>
            <span translate="no" className="tide-inspector__id" title={accountAddress ? `${accountAddress} · ${displayId}` : undefined}>{displayId}</span>
          </>
        ) : (
          <span translate="no" className="tide-inspector__title" style={{ color: accent }}>{displayId}</span>
        )}
        {/* The team is changed from its badge: a write, so a witness is drawn none. */}
        {target.kind === "tmux" && ownRecords && writes && <TeamBadge session={session} answer={teams} onChanged={() => onTeamsChanged?.()} onNewSession={onNewSession} />}
        {target.kind === "tmux" && ownRecords && <MissionBadge session={session} missions={missions} />}
        {target.kind === "tmux" && ownRecords && <CompanionBadge key={session} session={session} />}
        {reachSays && ReachIcon && (
          <PopMenu label={<ReachIcon {...ICON} />} title={reachLong} ariaLabel={`Trust: ${reachSays.short}`} buttonClassName="tide-icon tide-inspector__tap tide-trust" align="start">
            {() => <div className="tide-pop__list tide-trust__panel" data-reach={reachSays.kind}>{sharing}</div>}
          </PopMenu>
        )}
        {/* This session's prompt holds a draft: said here too, and the way back to it in Drafts. */}
        {target.kind === "tmux" && ownRecords && session && onOpenDraft && (draftHosts?.[session]?.length ?? 0) > 0 && (
          <DraftChip drafts={draftHosts![session]!} onOpen={onOpenDraft} compact />
        )}
        {target.kind === "tmux" && (
          <span className="tide-inspector__domain">
            <DomainBadge domainId={target.pane.domain_id} confidence={target.pane.domain_confidence} />
          </span>
        )}
        {/* `minWidth: 0` is what lets this ellipsize: a flex item's default
            min-width is auto, so without it the path pushes the icons off. */}
        <span title={target.pane.cwd ?? ""} className="tide-inspector__cwd">{target.pane.cwd ?? ""}</span>
        <button
          type="button"
          onClick={readAgain}
          disabled={reading}
          className="tide-icon tide-inspector__tap tide-wide-only"
          title="Read the pane again"
          aria-label="Read the pane again"
        >
          <span className={reading ? "tide-spin" : undefined} aria-hidden="true" style={{ display: "inline-flex" }}><RotateCw {...ICON} /></span>
        </button>
        <PopMenu label={reading ? <span className="tide-spin" aria-hidden="true" style={{ display: "inline-flex" }}><RotateCw {...ICON} /></span> : <Ellipsis {...ICON} />} title="Show, read again, copy" ariaLabel="View and copy">
          {close => (
            <div className="tide-pop__list">
              <div className="tide-pop__label">show</div>
              {!isHerdr && (
                <div className="tide-pop__row" role="group" aria-label="Show">
                  <button
                    type="button"
                    className="tide-pop__item"
                    aria-pressed={view === "dialogue"}
                    title={dialogueError ? `${dialogueError} · ask again` : "The whole conversation, read from the agent's transcript"}
                    onClick={() => { stickToBottom.current = true; autoScreen.current = false; setView("dialogue"); if (!dialogue) loadDialogue(); close() }}
                  >
                    <MessagesSquare size={13} strokeWidth={1.9} aria-hidden style={{ verticalAlign: "-2px", marginRight: 6 }} />dialogue
                  </button>
                  <button
                    type="button"
                    className="tide-pop__item"
                    aria-pressed={view === "screen"}
                    title="What the terminal shows now: one screenful for an agent's TUI"
                    onClick={() => { stickToBottom.current = true; setView("screen"); close() }}
                  >
                    <Monitor size={13} strokeWidth={1.9} aria-hidden style={{ verticalAlign: "-2px", marginRight: 6 }} />screen
                  </button>
                </div>
              )}
              {!isHerdr && ownRecords && view === "dialogue" && (
                <button
                  type="button"
                  className="tide-pop__item miadi-press"
                  aria-pressed={verbatim}
                  title={verbatim ? "Each tool call shows its whole input and result" : "Each tool call shows one line; turn on to read its whole input and result"}
                  onClick={() => { setVerbatimError(null); setVerbatim(v => !v) }}
                >
                  {verbatim
                    ? <ToggleRight size={13} strokeWidth={1.9} aria-hidden style={{ verticalAlign: "-2px", marginRight: 6 }} />
                    : <ToggleLeft size={13} strokeWidth={1.9} aria-hidden style={{ verticalAlign: "-2px", marginRight: 6 }} />}
                  tool inputs and results: {verbatim ? "shown" : "hidden"}
                </button>
              )}
              {view === "screen" && (
                <button
                  type="button"
                  className="tide-pop__item"
                  aria-pressed={wrapPeek}
                  title={wrapPeek ? "Long lines wrap to the panel width" : "Long lines run off and scroll sideways inside the panel"}
                  onClick={() => setWrapPeek(v => !v)}
                >
                  <WrapText size={13} strokeWidth={1.9} aria-hidden style={{ verticalAlign: "-2px", marginRight: 6 }} />wrap long lines: {wrapPeek ? "on" : "off"}
                </button>
              )}
              <button type="button" className="tide-pop__item" disabled={reading} onClick={() => { readAgain(); close() }}>
                <RotateCw size={13} strokeWidth={1.9} aria-hidden style={{ verticalAlign: "-2px", marginRight: 6 }} />read the pane again
              </button>
              {target.kind === "tmux" && (
                <>
                  {/* The text door: the frame, then every entry with each call's input and result,
                      as plain text an agent reads with this sign-in (jgwill/Miadi#1031). */}
                  <div className="tide-pop__label">read as text</div>
                  <a
                    className="tide-pop__item miadi-press"
                    href={mountedPath(`/api/tide/transcript?pane=${paneParam}&verbatim=1&format=text${accountQuery}`)}
                    target="_blank"
                    rel="noopener"
                    title="The whole session as plain text: its state, every message, every tool input and result"
                    onClick={() => close()}
                  >
                    <ArrowUpRight size={13} strokeWidth={1.9} aria-hidden style={{ verticalAlign: "-2px", marginRight: 6 }} />open the session as text
                  </a>
                  <CopyChip
                    label="text address"
                    value={typeof window === "undefined" ? `/api/tide/transcript?pane=${paneParam}&verbatim=1&format=text${accountQuery}` : new URL(mountedPath(`/api/tide/transcript?pane=${paneParam}&verbatim=1&format=text${accountQuery}`), window.location.href).href}
                    title="Copy the address of the session as text, for an agent that reads it"
                  />
                </>
              )}
              {sharing}
              <div className="tide-pop__label">copy</div>
              {target.kind === "tmux" && (
                <>
                  {factoryAddress && <CopyChip label="address" value={factoryAddress} title={`Copy ${factoryAddress}`} />}
                  <CopyChip label="pane" value={target.pane.tmux_pane} title="Copy the tmux pane id" />
                  {accountAddress && <CopyChip label="account" value={accountAddress} title="Copy the account this session runs in" />}
                  {annotator.current?.docId() && (
                    <CopyChip
                      label="review in a terminal"
                      value={`plannotator-tmux-review ${target.pane.tmux_pane} --from-file ${annotator.current.docId()}`}
                      title="Finish the same review in a terminal"
                    />
                  )}
                  {resolved ? (
                    <>
                      <CopyChip label="session" value={resolved.session_name} title="Copy the tmux session name" />
                      <CopyChip label="attach" value={resolved.attach_command} title={resolved.attach_command} />
                      <CopyChip label="switch" value={resolved.switch_command} title={resolved.switch_command} />
                      <CopyChip label="select pane" value={resolved.select_pane_command} title={resolved.select_pane_command} />
                    </>
                  ) : (
                    <span className="tide-pop__note">{peekLoading ? "reading the session…" : "session targets come with the screen"}</span>
                  )}
                </>
              )}
              {target.kind === "herdr" && (
                <>
                  <CopyChip label="pane" value={target.pane.pane_id} title="Copy the herdr pane id (session-scoped)" />
                  <CopyChip label="label" value={target.pane.label} title="Copy the durable pane label" />
                  <CopyChip label="workspace" value={target.pane.workspace_id} title="Copy the herdr workspace id" />
                </>
              )}
            </div>
          )}
        </PopMenu>
        <button
          type="button"
          onClick={() => setFull(v => !v)}
          className="tide-icon tide-inspector__tap"
          aria-pressed={full}
          title={full ? "Leave full screen (Esc)" : "Full screen"}
          aria-label={full ? "Leave full screen" : "Full screen"}
        >
          {full ? <Minimize2 {...ICON} /> : <Maximize2 {...ICON} />}
        </button>
        <button
          type="button"
          onClick={() => { setFull(false); onClose() }}
          className="tide-icon tide-inspector__tap"
          title="Close this pane"
          aria-label="Close this pane"
        >
          <X {...ICON} />
        </button>
      </div>

      <div className="tide-inspector__body">
        {/* Conversation: the agent's dialogue or the pane's screen. Hidden, not
            removed, while annotating, so its scroll position is kept. */}
        <div hidden={annotating} className="tide-conv">
          {signedOut && (
            <div className="tide-signin" role="status">
              <CircleSlash size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: "#959595" }} />
              <span className="tide-signin__words">
                Nobody is signed in on <span className="tide-signin__host">{typeof window === "undefined" ? "this address" : window.location.host}</span>. Reading a pane&apos;s screen and conversation, and sending to it, need a signed-in person. A sign-in made on another address of Miadi does not count here.
              </span>
              <a
                className="miadi-press tide-signin__door"
                style={{ background: "#d4a843" }}
                href={mountedPath(signInHref(typeof window === "undefined" ? "/tide" : window.location.pathname + window.location.search))}
                title="Sign in on this address, then come back to this pane"
              >
                <LogIn size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                Sign in
              </a>
            </div>
          )}
          {peekError && !signedOut && <div className="tide-alert">{peekError}</div>}
          {view === "dialogue" && dialogueError && !dialogue && !signedOut && <div className="tide-alert">{dialogueError}</div>}
          {view === "dialogue" && verbatimError && <div className="tide-alert">Tool inputs and results could not be read: {verbatimError}</div>}
          {view === "dialogue" && dialogue && (
            <DialogueNavBar
              query={query}
              onQuery={setQuery}
              hits={hits}
              hitPos={hitPos}
              onStep={stepHit}
              rows={historyRows}
              onJump={i => goToEntry(i)}
              placeholder={keyboard ? "Find in the conversation" : "Find"}
              onTop={() => goToEnd("start")}
              onBottom={() => goToEnd("newest")}
            />
          )}

          {/* One ref for both shapes: exactly one of these ever renders, so the
              tail-following effect above always has the live container. */}
          {view === "dialogue" && dialogue && (
            <div
              ref={scrollRef}
              onScroll={onPeekScroll}
              className="tide-scrollback tide-scrollback--dialogue"
              style={{ "--tide-accent": accent } as CSSProperties}
            >
              <div className="tide-scrollback__meta">
                {dialogue.agent?.name ? `${dialogue.agent.name} · ` : ""}
                {dialogue.entries.length < dialogue.total
                  ? `newest ${dialogue.entries.length} of ${dialogue.total} entries`
                  : `${dialogue.total} entries`}
                {dialogue.agent?.state && dialogue.agent.state !== "running" ? ` · agent ${dialogue.agent.state}` : ""}
              </div>
              {/* The verbatim layout only once the verbatim reading has arrived: before it the calls
                  would show as blocks with nothing in them. */}
              <DialogueView
                entries={dialogue.entries}
                verbatim={verbatim && dialogue.entries.some(e => e.tools?.some(t => t.input !== undefined))}
                query={deferredQuery}
                current={current}
              />
            </div>
          )}
          {/* Up in the history while the agent wrote more: how many came, and the way down. */}
          {view === "dialogue" && dialogue && seenCount !== null && dialogue.entries.length > seenCount && (
            <button
              type="button"
              className="tide-newest miadi-press"
              onClick={() => goToEnd("newest")}
              title="Go to the newest entry"
              aria-label={`${dialogue.entries.length - seenCount} new entries: go to the newest`}
            >
              <ArrowDownToLine size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
              {dialogue.entries.length - seenCount} new
            </button>
          )}

          {view === "screen" && tmuxPeek && tmuxPeek.content && (
            <div ref={scrollRef} onScroll={onPeekScroll} className="tide-scrollback">
              <div className="tide-scrollback__meta">screen · {resolved ? resolved.command : tmuxPeek.target}</div>
              {tmuxPeek.alternate_screen && (
                <div style={{ fontSize: 10, color: "#959595", marginBottom: 6 }}>
                  Full-screen program: tmux keeps only its current screen ({tmuxPeek.content.split("\n").length} rows).
                  {dialogue ? " The whole conversation is in dialogue (⋯)." : ""}
                </div>
              )}
              <pre className={wrapPeek ? "tide-peek tide-peek--wrap" : "tide-peek"}>{tmuxPeek.content}</pre>
            </div>
          )}

          {herdrPeek && herdrPeek.text && (
            <div ref={scrollRef} onScroll={onPeekScroll} className="tide-scrollback">
              <div className="tide-scrollback__meta">herdr · {herdrPeek.lines.length} lines</div>
              <pre className={wrapPeek ? "tide-peek tide-peek--wrap" : "tide-peek"}>{herdrPeek.text}</pre>
            </div>
          )}
        </div>

        {/* Annotate the agent's last reply: the cockpit client of the plannotator
            review loop (`tan <pane>` in a terminal). tmux only: no herdr leg. */}
        {target.kind === "tmux" && ownRecords && writes && (
          <div hidden={!annotating} className="tide-annotate-wrap">
            <ReplyAnnotator
              key={target.pane.tmux_pane}
              ref={annotator}
              paneId={target.pane.tmux_pane}
              accent={accent}
              onDelivered={beginFollow}
              replyEpoch={replyEpoch}
              following={isFollowing(follow)}
              onPartChange={setPart}
            />
          </div>
        )}

        {notice?.tone === "error" ? (
          <button type="button" className="tide-toast tide-toast--error" role="alert" title="Dismiss" onClick={() => setNotice(null)}>
            {notice.text}
          </button>
        ) : busy ? (
          <div className="tide-toast tide-toast--busy" role="status" aria-live="polite">
            <span className="tide-follow__dot" />
            {busy}
          </div>
        ) : notice ? (
          <div className={`tide-toast${notice.tone === "info" ? " tide-toast--info" : ""}`} role="status" aria-live="polite" title={notice.title}>
            {notice.text}
          </div>
        ) : null}
      </div>

      {/* The composer, last, as in a chat window: the text grows as it is typed
          and Send sits beside it. Under them one row: Enter, the keys for an
          agent's question, annotate and ⋯. While the keyboard is up on a phone
          that row steps aside (jgwill/Miadi#838). */}
      {/* The session's state, what it does, what it waits on and its last question
          (jgwill/Miadi#1031), at the bottom over the message box, where the eye is while
          following a live session. */}
      {frame && !annotating && (
        <SessionFrameStrip
          frame={frame}
          now={frameNow}
          retrying={waitingSince !== null && frame.content === "session" ? `no dialogue yet · asking again every ${DIALOGUE_RETRY_MS / 1000} s` : null}
          onOpenSession={onOpenSession}
        />
      )}
      {/* A draft written at this pane's prompt was sent and became another session: the way there
          (jgwill/Miadi#1082). On 2026-11-24 the pane only showed mct's "Attach: tmux attach -t …". */}
      {!annotating && target.kind === "tmux" && ownRecords && session && onOpenSession && (draftHosts?.[session] ?? []).filter(d => d.became && d.id !== frame?.draftId).map(d => (
        <BecameRow key={d.id} draft={d} onOpen={onOpenSession} />
      ))}
      {/* Nothing to send with while nobody is signed in, unless words are already typed: they stay
          in reach to copy, since signing in leaves this page (critic U14). */}
      <div className="tide-composer" hidden={signedOut && message.trim().length === 0}>
        {writes && !annotating && message.length >= COUNT_FROM && (
          <div id="tide-steer-count" className="tide-steer-count" data-over={overCap ? "" : undefined}>
            {overCap && <TriangleAlert size={13} strokeWidth={2} aria-hidden style={{ flex: "0 0 auto" }} />}
            {/* Said once, when it becomes true; the count itself is not read on every key (critic U10). */}
            {overCap && <span role="alert">too long to send, {(message.length - cap).toLocaleString("en-US")} over ·</span>}
            <span>{message.length.toLocaleString("en-US")} / {cap.toLocaleString("en-US")}</span>
          </div>
        )}
        {writes && !annotating && (
          <div className="tide-composer__row tide-composer__row--main">
            {/* While the phone keyboard is up the row under the text steps aside, and with it the
                Enter switch: this one stands in for it beside the text, and keeps the field
                focused so the keyboard stays (Guillaume, 2026-11-22). */}
            {maySubmit && (
              <button
                type="button"
                className="tide-enter tide-enter--inline tide-inspector__tap miadi-press"
                aria-pressed={wantEnter}
                onMouseDown={e => e.preventDefault()}
                onClick={() => setWantEnter(v => !v)}
                title={wantEnter ? "Enter is pressed after the text, so the agent starts on it" : "The text is typed into the pane, not submitted"}
                aria-label="Enter after the text"
              >
                {wantEnter ? <ToggleRight size={16} strokeWidth={1.9} aria-hidden /> : <ToggleLeft size={16} strokeWidth={1.9} aria-hidden />}
                Enter
              </button>
            )}
            <span className="tide-steer-wrap">
            <textarea
              ref={steerInputRef}
              value={message}
              onChange={e => setMessage(e.target.value)}
              onKeyDown={e => {
                if (movedTo) return
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return
                if (e.metaKey || e.ctrlKey || (keyboard && !e.shiftKey)) {
                  e.preventDefault()
                  sendSteer()
                }
              }}
              placeholder={movedTo ? `Blocked: pane ${displayId} now answers for ${movedTo}, not ${expectSession}. Refresh the list.` : placeholder}
              disabled={Boolean(movedTo)}
              aria-label={`Message to ${displayTitle ?? displayId}`}
              aria-describedby={message.length >= COUNT_FROM ? "tide-steer-count" : undefined}
              rows={1}
              className="tide-steer-input"
            />
            </span>
            <button
              type="button"
              // Keep the field focused: on a phone a send that blurs it drops the keyboard mid-conversation.
              onMouseDown={e => e.preventDefault()}
              onClick={sendSteer}
              disabled={steerLoading || !message.trim() || overCap || Boolean(movedTo)}
              className="tide-send tide-inspector__tap"
              data-ready={message.trim() && !overCap ? "yes" : "no"}
              title={overCap ? `Too long to send: ${(message.length - cap).toLocaleString("en-US")} characters over the ${cap.toLocaleString("en-US")} a pane takes` : submitEnter ? "Send the text, then press Enter" : "Type the text into the pane without Enter"}
              aria-label={submitEnter ? "Send and press Enter" : "Type into the pane, without Enter"}
            >
              {steerLoading ? <LoaderCircle size={16} aria-hidden className="tide-spin" /> : submitEnter ? <Send size={16} aria-hidden /> : <Keyboard size={16} aria-hidden />}
              {sendLabel}
            </button>
          </div>
        )}

        {writes && <div className="tide-composer__row tide-composer__row--sub">
          {annotating ? (
            <>
              <button
                type="button"
                onClick={toggleAnnotate}
                aria-pressed
                className="tide-viewtab tide-inspector__tap"
                title="Back to the conversation; your marks stay"
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <ArrowLeft size={14} strokeWidth={1.9} aria-hidden />
                conversation
              </button>
              <button
                type="button"
                onClick={() => void fetchReply()}
                disabled={replyLoading}
                className="tide-viewtab tide-inspector__tap"
                title="Read the agent's last reply from its transcript"
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                {replyLoading ? <LoaderCircle size={14} aria-hidden className="tide-spin" /> : <RotateCw size={14} strokeWidth={1.9} aria-hidden />}
                {replyLoading ? "reading" : "fetch again"}
              </button>
            </>
          ) : (
            <>
              {maySubmit && (
                <button
                  type="button"
                  className="tide-enter tide-inspector__tap miadi-press"
                  aria-pressed={wantEnter}
                  aria-label="Enter after the text"
                  onClick={() => setWantEnter(v => !v)}
                  title={wantEnter ? "Enter is pressed after the text, so the agent starts on it" : "The text is typed into the pane, not submitted"}
                  style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  {/* A setting, so a switch: the Enter key's own icon is only the key that presses Enter now. */}
                  {wantEnter ? <ToggleRight size={16} strokeWidth={1.9} aria-hidden /> : <ToggleLeft size={16} strokeWidth={1.9} aria-hidden />}
                  Enter
                </button>
              )}
              {/* Answer an agent's question: move through its choices, then confirm.
                  ⏎ is Enter, so it shows only to a person who may press it. */}
              {target.kind === "tmux" && (
                <span className="tide-keys" role="group" aria-label="Keys for the agent's question">
                  {(["Up", "Down", ...(maySubmit ? ["Enter"] : [])] as PaneKeyName[]).map(k => (
                    <button
                      key={k}
                      type="button"
                      className="tide-key tide-inspector__tap"
                      disabled={keyBusy !== null}
                      onClick={() => void sendKey(k)}
                      title={k === "Enter" ? "Press Enter in the pane: confirm the agent's choice" : `Press ${k === "Up" ? "↑" : "↓"} in the pane: move through the agent's choices`}
                      aria-label={k === "Enter" ? "Press Enter" : k === "Up" ? "Press arrow up" : "Press arrow down"}
                    >
                      {(() => { const K = keyBusy === k ? LoaderCircle : KEY_GLYPH[k]; return <K size={15} strokeWidth={2} aria-hidden className={keyBusy === k ? "tide-spin" : undefined} /> })()}
                    </button>
                  ))}
                </span>
              )}
              <span className="tide-composer__spacer" />
              {target.kind === "tmux" && ownRecords && (
                <button
                  type="button"
                  onClick={toggleAnnotate}
                  className="tide-icon tide-inspector__tap"
                  title="Mark the agent's last reply, part by part, in full screen"
                  aria-label="Annotate the agent's last reply"
                >
                  <PenLine {...ICON} />
                </button>
              )}
              {/* Opens above its button, so showing the commands never moves the controls. */}
              <PopMenu label={<Ellipsis {...ICON} />} title="Clear, and the commands a send runs" ariaLabel="More for the message" drop="up">
                {close => (
                  <div className="tide-pop__list">
                    <button
                      type="button"
                      className="tide-pop__item"
                      disabled={steerLoading || !message}
                      onClick={() => { setMessage(""); close() }}
                    >
                      clear the text
                    </button>
                    <div className="tide-preview">
                      <div className="tide-preview__label">{isHerdr ? "HERDR COMMANDS" : "TMUX COMMANDS"}</div>
                      <pre>{previewCommands.join("\n")}</pre>
                      {isHerdr && herdrLabel && (
                        <div className="tide-preview__note">
                          label “{herdrLabel}” is re-resolved to the current pane id at send time.
                        </div>
                      )}
                      {!submitEnter && (
                        <div className="tide-preview__note" style={{ color: "#d4a843" }}>
                          Enter is off: the text is typed into the pane and not submitted.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </PopMenu>
            </>
          )}
        </div>}
      </div>
    </div>
  )
}
