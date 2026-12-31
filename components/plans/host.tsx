"use client"

/** What the factory's app lends to the views of `@miadi/plan-ui`: its Markdown, its links, its cockpit and its doors. */

import Link from "next/link"
import { httpPlanRoomTransport, type PlanUiHost } from "@miadi/plan-ui"
import { PALETTE, PROSE_VARS } from "@/app/chronicle/lib/theme"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { OpenInTide } from "@/components/tide/open-in-tide"
import { tideHref } from "@/lib/tide-missions"

const SEAT = { text: PALETTE.text, textDim: PALETTE.textDim, faint: PALETTE.faint, accent: PALETTE.accent, border: PALETTE.borderMid, card: PALETTE.cardAlt }
const SMALL = { ...PROSE_VARS, fontSize: 14.5 }

export const planTransport = httpPlanRoomTransport({ plans: "/api/plans", tide: "/api/tide", denied: "Your sign-in does not reach the plans of this host. An admin can open them for you." })

export const planHost: PlanUiHost = {
  renderMarkdown: (markdown, { idPrefix, small }) => <MarkdownDocument style={small ? SMALL : PROSE_VARS} idPrefix={idPrefix} header={false}>{markdown}</MarkdownDocument>,
  renderLink: ({ href, className, style, title, label, children }) => <Link href={href} className={className} style={style} title={title} aria-label={label}>{children}</Link>,
  renderSeat: (place, who) => <OpenInTide session={place.session_id ?? ""} how={who} tmux={place.tmux} live={false} palette={SEAT} />,
  hrefs: {
    list: "/plans",
    room: (id) => `/plans/${encodeURIComponent(id)}`,
    episode: (e) => `/chronicle/${e.path}`,
    seat: (place) => tideHref({ tmux_session: place.tmux ?? "", pane_id: place.pane }),
    audio: (key) => (key.startsWith("http") ? key : `/api/voice/audio/${key.replace(/^\/+/, "")}`),
  },
}
