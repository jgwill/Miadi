"use client"

import "@miadi/annotate-ui/styles.css"
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, type MouseEvent, type Ref } from "react"
import { hasUndelivered } from "@miadi/annotate-core"
import { httpAnnotateTransport } from "@miadi/annotate-core/http"
import {
  Annotator,
  type AnnotateBlock,
  type AnnotatorHandle,
  type AnnotatorLabels,
  type DeliverOutcome,
  type MarkAuthor,
} from "@miadi/annotate-ui"
import { useTideAnnotateConfig } from "./annotate-config"
import { useTideIdentity } from "./use-tide-identity"
import { useReplyPresence } from "./use-reply-presence"

/**
 * Annotate the agent's last reply from the cockpit — the web client of the
 * plannotator review loop that `tan <pane>` runs in a terminal.
 *
 * The annotator itself is @miadi/annotate-ui over @miadi/annotate-core
 * (jgwill/Miadi#683): blocks, selected words, signed marks, everyone's marks,
 * the review and the deliver bar. This wrapper holds only what belongs to a
 * tmux pane: the routes it talks to, who is signed in, the Enter toggle's
 * wording, and following the agent's next turn. The terminal command that
 * finishes the same review is in the inspector's copy menu (`docId`).
 *
 * Fetch reads the reply from the agent's TRANSCRIPT (not the screen: a Claude
 * TUI draws on the alternate screen, so scrollback holds one screenful). Marks
 * go into plannotator's own store, keyed by the vessel document, so the same
 * document opened in the terminal TUI shows them. Deliver pastes the numbered
 * review at the agent's prompt and, by default, presses Enter (William,
 * 2026-09-13: delivering from the phone means steering the agent with it).
 *
 * tmux only: the review script has no herdr leg.
 *
 * Since jgwill/Miadi#817 the inspector drives it: "annotate" and "fetch again"
 * sit under the send button, so the annotator draws no head of its own and the
 * inspector calls `load` through the handle. Marks sit beside the part they
 * are on, with 👍 / 👎 there (@miadi/annotate-ui). The note box opens under
 * the part tapped (`composer="inline"`), so on a phone the reply keeps the
 * screen and only the folded review and deliver sit under it (2026-10-30). The
 * Enter toggle after a delivery shows only to a person who holds `tide_submit`.
 */

export interface ReplyAnnotatorHandle {
  /** Fetch the reply; resolves with its block count once the annotator has rendered it (0 when nothing loaded). */
  load(): Promise<number>
  blocks(): number
  /** The vessel document of the loaded reply, for the terminal command in the copy menu. */
  docId(): string | null
  /** Select part `index` of the loaded reply and bring it into view, as a tap on it would. False when the reply has no such part. */
  focusPart(index: number): boolean
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

const AUTHOR_KEY = "tide.annotate.author"
const NEW_REPLY = "new reply from the agent — mark it below"
const ANSWERED_UNDELIVERED = "the agent answered — deliver your marks, or fetch again for its new reply"

export const ReplyAnnotator = forwardRef(function ReplyAnnotator({
  paneId, accent, onDelivered, replyEpoch = 0, following = false, onPartChange,
}: {
  paneId: string
  accent: string
  /** The part of the reply a person last tapped (or replied beside), so the cockpit can keep it in its URL. */
  onPartChange?: (index: number) => void
  /** Called after marks were pasted AND submitted, so the inspector can follow the turn. */
  onDelivered?: () => void
  /** Ticks when the inspector has watched the agent answer. */
  replyEpoch?: number
  /** True while the inspector is following a turn. */
  following?: boolean
}, ref: Ref<ReplyAnnotatorHandle>) {
  const { graceMs } = useTideAnnotateConfig()
  const handle = useRef<AnnotatorHandle>(null)
  const wrap = useRef<HTMLDivElement>(null)
  // The annotator's state reaches its handle on the render after `load` resolves,
  // so the block count is read once that render has happened (review F3).
  useImperativeHandle(ref, () => ({
    load: async () => {
      for (let i = 0; i < 120 && !handle.current; i++) await nextFrame()
      const h = handle.current
      if (!h || !(await h.load())) return 0
      for (let i = 0; i < 30 && !h.state().doc; i++) await nextFrame()
      return h.state().doc?.blocks.length ?? 0
    },
    blocks: () => handle.current?.state().doc?.blocks.length ?? 0,
    docId: () => handle.current?.state().doc?.id ?? null,
    // The annotator selects on a tap of the part; this taps it, so selection stays its own.
    focusPart: (index) => {
      const part = wrap.current?.querySelector<HTMLElement>(`[data-annotate-block="${index}"]`)
      if (!part) return false
      part.click()
      part.scrollIntoView({ block: "center" })
      return true
    },
  }), [])

  // A tap on a part, or on "reply" beside it, is where the person is in the reply.
  const partTapped = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      const hit = (e.target as HTMLElement).closest<HTMLElement>("[data-annotate-block], [data-annotate-reply-block]")
      const raw = hit?.dataset.annotateBlock ?? hit?.dataset.annotateReplyBlock
      if (raw !== undefined && /^\d+$/.test(raw)) onPartChange?.(Number(raw))
    },
    [onPartChange],
  )

  const transport = useMemo(
    () =>
      httpAnnotateTransport({
        urls: {
          load: "/api/tide/annotate/resolve",
          mark: "/api/tide/annotate/mark",
          marks: (doc) => `/api/tide/annotate/marks?doc=${encodeURIComponent(doc)}`,
          deliver: "/api/tide/annotate/deliver",
        },
        bodies: { load: { pane: paneId }, deliver: () => ({ pane: paneId }) },
        toDocument: (body) => ({
          id: String(body.doc),
          text: typeof body.text === "string" ? body.text : "",
          blocks: Array.isArray(body.blocks) ? (body.blocks as AnnotateBlock[]) : [],
          reopened: body.reopened === true,
          // "ok transcript host claude" — which transcript the reply was read from.
          note: Array.isArray(body.log)
            ? (body.log as unknown[]).find((l): l is string => typeof l === "string" && l.includes("transcript host"))
            : undefined,
        }),
      }),
    [paneId],
  )

  // Signed in at /me: the mark route takes the author from that token, so the
  // typed fields are neither shown nor sent (a different typed author is refused).
  const identity = useTideIdentity()
  const signedAs: MarkAuthor | null = identity.person
  const maySubmit = identity.may("tide_submit")

  // The agent answered what was sent to it (the inspector watched the turn end).
  // Load its new reply so the next marks are on what it just said, and put it in
  // view. The transcript can trail the screen by a moment, so an unchanged reply
  // is asked for again, 3 times 3s apart. Marks that were never delivered are not
  // wiped: they get a notice instead.
  const seenEpoch = useRef(replyEpoch)
  useEffect(() => {
    if (replyEpoch === seenEpoch.current) return
    seenEpoch.current = replyEpoch
    const h = handle.current
    const state = h?.state()
    if (!h || !state?.doc) return
    if (hasUndelivered(state)) {
      h.notify(ANSWERED_UNDELIVERED)
      return
    }
    let cancelled = false
    void (async () => {
      for (let attempt = 0; attempt < 4 && !cancelled; attempt++) {
        if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 3000))
        if (cancelled) return
        if (await h.load({ onlyIfChanged: true, notice: NEW_REPLY })) {
          requestAnimationFrame(() =>
            wrap.current?.querySelector("[data-annotate-blocks]")?.scrollIntoView({ block: "start", behavior: "smooth" }),
          )
          return
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [replyEpoch])

  const labels = useMemo<Partial<AnnotatorLabels>>(
    () => ({
      title: "Annotate last reply",
      load: "fetch reply",
      reload: "↺ fetch again",
      loading: "reading transcript…",
      selectionMissing: "select words inside the part first, then tap “use selected words”",
      // Short, so the box under a part keeps "use selected words" and the signer on one line.
      signedAs: "as",
      enterName: "another name",
      authorIdPlaceholder: "id (william@gaia)",
      authorNamePlaceholder: "name",
      authorNeeded: "needed unless you arrive by tailnet",
      deliver: (n) => `deliver ${n} → ${paneId}`,
      // Empty hides the toggle: a person without tide_submit cannot press Enter.
      submitToggle: maySubmit ? "⏎ press Enter after paste" : "",
      delivered: (o) =>
        `✓ ${o.count} mark${o.count === 1 ? "" : "s"} pasted into ${paneId}` +
        (o.submitted
          ? following
            ? " and submitted — the agent is working; its reply loads here when it is done"
            : " and submitted"
          : " — Enter is yours"),
      held: (o) => `held: pane is ${o.held}. Nothing written; the marks are safe.`,
      redeliver: "Re-deliver later:",
    }),
    [paneId, following, maySubmit],
  )
  const theme = useMemo(() => ({ accent }), [accent])
  // Who is writing on which part, drawn in the part's thread; this cockpit's own note told to the others (jgwill/Miadi#643).
  const { presence, onDraftChange } = useReplyPresence(paneId, () => handle.current?.state().doc?.id ?? null, identity.person?.id ?? null)

  const delivered = useCallback(
    (o: DeliverOutcome) => {
      if (o.delivered && o.submitted) onDelivered?.()
    },
    [onDelivered],
  )

  return (
    <div ref={wrap} className="tide-annotate" onClickCapture={partTapped}>
      {/* Mounted once the identity is known, so a person who may not press Enter
          starts with it off, and nothing fetched is lost to a remount (review F8). */}
      {identity.loaded && <Annotator
        ref={handle}
        hideHead
        composer="inline"
        initialState={maySubmit ? undefined : { submit: false }}
        transport={transport}
        signedAs={signedAs}
        authorKey={AUTHOR_KEY}
        graceMs={graceMs}
        labels={labels}
        theme={theme}
        onDelivered={delivered}
        presence={presence}
        onDraftChange={onDraftChange}
      />}
    </div>
  )
})
