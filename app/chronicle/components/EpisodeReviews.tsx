"use client"

/**
 * The reviews an episode holds, each with the talking circle that discusses
 * it, and the form that adds one: the review enters the episode and the wheel,
 * and for a signed-in person a talking circle about it opens. jgwill/Miadi#682.
 * A link that brings a review (`/chronicle/<episode>?review=<review>`) opens
 * the form with it filled in and the card in view, so linking a review to an
 * episode is one step from that link.
 */

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { CircleSlash, Plus, X } from "lucide-react"
import { ReturnLink } from "@/components/community/return-link"
import { whoAmI } from "@/lib/community/client"
import { PALETTE, FONT_MONO } from "../lib/theme"

interface ReviewView {
  id: string
  url: string
  title?: string
  version?: number
  latest_version?: number
  newer?: boolean
  relation?: string
  ceremony?: string
  circle?: string
  declared: "reviews" | "references"
  error?: string
}

type Hold =
  | { state: "opened" | "already-open"; ceremony: string; circle?: string }
  | { state: "owed" | "skipped"; reason: string }

const api = (episode: string) => `/api/chronicle/episodes/${encodeURIComponent(episode)}/reviews`

const REVIEW_ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

/** Why a reader who followed a review link may not add it: said with that reason, never a generic one. */
type Refusal = "visitor" | "not-granted" | "unread"

const icon: React.CSSProperties = { flex: "0 0 auto" }

/**
 * The wheel names the edge "Episode <relation> Review" and accepts only a
 * kebab-case phrase of at most 80 characters. A person writes a sentence, so
 * the form turns it into that phrase instead of sending it to be refused.
 */
function toRelation(text: string): string {
  const words = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^[^a-z]+|-+$/g, "")
  if (words.length <= 80) return words
  const cut = words.slice(0, 80)
  return cut.includes("-") ? cut.slice(0, cut.lastIndexOf("-")) : cut
}

const input: React.CSSProperties = {
  width: "100%",
  padding: "7px 10px",
  borderRadius: 7,
  background: PALETTE.cardAlt,
  border: `1px solid ${PALETTE.border}`,
  color: PALETTE.text,
  fontSize: 12.5,
  fontFamily: "inherit",
}

export function EpisodeReviews({ episode, link }: { episode: string; link?: string }) {
  const [reviews, setReviews] = useState<ReviewView[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  // null while the episode door has not said whether this reader may add.
  const [canAdd, setCanAdd] = useState<boolean | null>(null)
  const [open, setOpen] = useState(Boolean(link))
  const [url, setUrl] = useState(link ?? "")
  const shown = useRef(false)
  const linked = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLDivElement>(null)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  // The review a link brings, as its service names it, so the form says which review it adds.
  const linkId = link?.match(REVIEW_ID)?.[0].toLowerCase()
  const [linkReview, setLinkReview] = useState<{ title: string | null; url: string } | null>(null)
  const [relation, setRelation] = useState("")
  const [intention, setIntention] = useState("")
  const [withCircle, setWithCircle] = useState(true)
  const [busy, setBusy] = useState(false)
  const phrase = toRelation(relation)
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string; ceremony?: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const r = await fetch(api(episode), { credentials: "include", cache: "no-store" })
      const body = (await r.json().catch(() => ({}))) as { reviews?: ReviewView[]; message?: string; error?: string }
      if (!r.ok) return setError(body.message ?? body.error ?? `HTTP ${r.status}`)
      setReviews(body.reviews ?? [])
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [episode])

  useEffect(() => {
    void load()
    // The episode door says whether this reader may write, before offering a form that POSTs.
    // A reader a link brought here and who may not is told why: not signed in, signed in
    // without the holding, or the door could not be read.
    fetch("/api/chronicle/episodes", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then(async (body: { capabilities?: { hold?: { review?: boolean } } }) => {
        const may = body.capabilities?.hold?.review === true
        if (!may && link) {
          const me = await whoAmI().catch(() => null)
          setRefusal(me === null ? "unread" : me.status === 401 ? "visitor" : me.ok ? "not-granted" : "unread")
        }
        setCanAdd(may)
      })
      .catch(() => {
        if (link) setRefusal("unread")
        setCanAdd(false)
      })
  }, [load, link])

  useEffect(() => {
    if (!link) return
    fetch(`/api/reviews/search?q=${encodeURIComponent(link)}`, { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((body: { reviews?: Array<{ id: string; title: string | null; url: string }> }) => {
        const found = body.reviews?.find((r) => r.id === linkId)
        if (found) setLinkReview({ title: found.title, url: found.url })
      })
      .catch(() => {})
  }, [link, linkId])

  // The form a link brought the reader to is put in view once the door has answered
  // and the list above it has loaded, so nothing pushes it away afterwards. Its heading
  // takes the focus, so a keyboard or a screen reader starts at the form.
  useEffect(() => {
    if (!link || canAdd === null || (reviews === null && !error) || shown.current) return
    shown.current = true
    linked.current?.scrollIntoView({ block: "center" })
    heading.current?.focus({ preventScroll: true })
  }, [link, canAdd, reviews, error])

  const linkName = linkReview?.title ?? (linkId ? linkId.slice(0, 8) : link)

  async function add(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setOutcome(null)
    try {
      const r = await fetch(api(episode), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ review: url.trim(), ...(phrase ? { relation: phrase } : {}), ...(withCircle && intention.trim() ? { intention: intention.trim() } : {}), ...(withCircle ? {} : { ceremony: false }) }),
      })
      const body = (await r.json().catch(() => ({}))) as { ceremony?: Hold; review?: { title: string }; message?: string; error?: string }
      if (!r.ok) {
        setOutcome({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
      } else {
        const hold = body.ceremony
        const title = body.review?.title ?? "The review"
        if (hold && (hold.state === "opened" || hold.state === "already-open")) {
          setOutcome({ ok: true, text: `${title} is in the episode. ${hold.state === "opened" ? "A talking circle is open." : "Its talking circle was already open."}`, ceremony: hold.ceremony })
        } else {
          setOutcome({ ok: true, text: hold?.state === "skipped" ? `${title} is in the episode, with no talking circle.` : `${title} is in the episode. The talking circle is owed: ${hold && "reason" in hold ? hold.reason : "no reason given"}` })
        }
        setUrl("")
        setRelation("")
        // The link has done its work: a reload shows the episode, not the form again.
        if (link) {
          const here = new URL(window.location.href)
          here.searchParams.delete("review")
          window.history.replaceState(window.history.state, "", here.toString())
        }
        setIntention("")
        await load()
      }
    } catch (e) {
      setOutcome({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      {error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>reviews: {error}</div>}
      {reviews === null && !error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>Reading the reviews…</div>}
      {reviews?.length === 0 && <div style={{ fontSize: 12.5, color: PALETTE.muted, fontStyle: "italic" }}>No reviews in this episode.</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {reviews?.map((r) => (
          <div key={r.id} style={{ display: "flex", flexDirection: "column", gap: 4 }} data-review-id={r.id}>
            <a href={r.url} target="_blank" rel="noreferrer" style={{ fontSize: 13, fontWeight: 700, color: PALETTE.accent, lineHeight: 1.3 }}>
              {r.title ?? r.id}
            </a>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted }}>
              {r.relation && <span>{r.relation}</span>}
              {r.version !== undefined && <span>v{r.version} used</span>}
              {r.newer && <span style={{ color: PALETTE.accentSoft }}>v{r.latest_version} published</span>}
              {r.declared === "references" && <span>cited in references</span>}
            </div>
            {r.ceremony ? (
              <Link href={`/ceremony/${encodeURIComponent(r.ceremony)}`} style={{ fontSize: 12, color: PALETTE.textDim }}>
                Talking circle →
              </Link>
            ) : (
              r.declared === "reviews" && <span style={{ fontSize: 12, color: PALETTE.muted }}>No talking circle yet</span>
            )}
          </div>
        ))}
      </div>

      <div ref={linked}>
        {link && canAdd === false && refusal && (
          <div role="status" style={{ marginTop: 12, fontSize: 12.5, color: PALETTE.textDim, display: "flex", gap: 8, alignItems: "flex-start", lineHeight: 1.45 }}>
            <CircleSlash size={16} strokeWidth={1.9} aria-hidden="true" style={{ ...icon, marginTop: 1, color: PALETTE.muted }} />
            <span>
              This link adds{" "}
              <span title={linkId ?? link} style={{ color: PALETTE.text, fontWeight: 700 }}>
                {linkName}
              </span>{" "}
              to this episode.{" "}
              {refusal === "visitor" && (
                <>
                  Adding a review needs a person who may hold reviews.{" "}
                  <ReturnLink style={{ color: PALETTE.accent }}>Sign in</ReturnLink> and you come back to this form.
                </>
              )}
              {refusal === "not-granted" && <>Your account may not add reviews to episodes. An admin grants it under What episodes hold → Reviews.</>}
              {refusal === "unread" && <>Whether you may add reviews here could not be read. Reload the page to try again.</>}
            </span>
          </div>
        )}
        {canAdd && !open && (
          <button
            type="button"
            className="miadi-press"
            onClick={() => setOpen(true)}
            style={{ marginTop: 12, minHeight: 34, padding: "5px 11px", borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: "pointer", color: PALETTE.textDim, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit", display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <Plus size={15} strokeWidth={1.9} aria-hidden="true" style={icon} />
            Add a review
          </button>
        )}
        {canAdd && open && (
          <form
            onSubmit={add}
            aria-labelledby={link ? "review-link-heading" : undefined}
            style={{ marginTop: 12, paddingTop: link ? 12 : 0, borderTop: link ? `1px solid ${PALETTE.border}` : undefined, display: "flex", flexDirection: "column", gap: 7 }}
          >
            {link && (
              <div ref={heading} id="review-link-heading" tabIndex={-1} style={{ fontSize: 12.5, color: PALETTE.textDim, lineHeight: 1.4 }}>
                Add to this episode:{" "}
                {linkReview ? (
                  <a href={linkReview.url} target="_blank" rel="noreferrer" title={linkId} style={{ color: PALETTE.accent, fontWeight: 700 }}>
                    {linkName}
                  </a>
                ) : (
                  <span title={linkId ?? link} style={{ color: PALETTE.text, fontWeight: 700 }}>
                    {linkName}
                  </span>
                )}
              </div>
            )}
            <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
              Review URL
              <input required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://miadi-review-service.vercel.app/review/…" style={input} />
            </label>
            <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
              What this episode uses it for (optional)
              <input value={relation} onChange={(e) => setRelation(e.target.value)} placeholder="discusses" style={input} />
              {phrase && phrase !== relation.trim() && (
                <span style={{ display: "block", marginTop: 3, fontFamily: FONT_MONO, fontSize: 10.5 }}>recorded as: {phrase}</span>
              )}
            </label>
            <label style={{ fontSize: 12, color: PALETTE.textDim, display: "flex", gap: 7, alignItems: "center" }}>
              <input id="review-with-circle" type="checkbox" checked={withCircle} onChange={(e) => setWithCircle(e.target.checked)} style={{ accentColor: PALETTE.accent, width: 16, height: 16 }} />
              Open a talking circle about it
            </label>
            {withCircle && (
              <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
                What the talking circle holds (optional)
                <input value={intention} onChange={(e) => setIntention(e.target.value)} placeholder="Discuss the review …" style={input} />
              </label>
            )}
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="submit"
                disabled={busy}
                className="miadi-press"
                style={{ minHeight: 34, padding: "6px 12px", borderRadius: 7, fontSize: 12, fontWeight: 800, cursor: busy ? "wait" : "pointer", background: PALETTE.accent, color: PALETTE.bg, border: "none", fontFamily: "inherit", display: "inline-flex", alignItems: "center", gap: 6, outlineColor: PALETTE.accent }}
              >
                <Plus size={15} strokeWidth={1.9} aria-hidden="true" style={icon} />
                {busy ? "Adding…" : withCircle ? "Add and open a talking circle" : "Add the review"}
              </button>
              <button
                type="button"
                className="miadi-press"
                onClick={() => setOpen(false)}
                style={{ minHeight: 34, padding: "6px 10px", borderRadius: 7, fontSize: 12, color: PALETTE.muted, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <X size={15} strokeWidth={1.9} aria-hidden="true" style={icon} />
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
      {outcome && (
        <div role="status" style={{ marginTop: 10, fontSize: 12.5, color: outcome.ok ? PALETTE.textDim : PALETTE.accentSoft }}>
          {outcome.text}{" "}
          {outcome.ceremony && (
            <Link href={`/ceremony/${encodeURIComponent(outcome.ceremony)}`} style={{ color: PALETTE.accent }}>
              Enter the circle →
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
