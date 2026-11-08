import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { annotateAccess } from "@/lib/tide-annotate-access"
import { NextRequest, NextResponse } from "next/server"
import { assertVesselDoc, isMarkAuthor, mark, MARK_KINDS, TideError, type MarkAuthor, type MarkKind } from "@miadi/tide"
import { isQuoteSelector, resolveAuthor, type QuoteSelector } from "@miadi/annotate-core"

/**
 * Add one mark to a fetched reply. The mark goes into plannotator's own store
 * (keyed by the document path), so the same document opened later in the
 * terminal TUI shows it.
 *
 * Body:
 *   doc     absolute path of the vessel's reply.md (from /resolve)   required
 *   text    the note                                                  required, ≤4000
 *   block   0-based block index (from /resolve)                       one of block | quote
 *   quote   exact words inside the reply to anchor on, as a string     one of block | quote
 *           or { exact, prefix?, suffix? }; words that appear more
 *           than once are refused unless the context names the first
 *           (plannotator marks the first occurrence; jgwill/Miadi#683)
 *   kind    comment | looks_good | delete — quote marks only          optional
 *   author  { id, name } — who the mark is by                          required unless the
 *                                                                      request carries a
 *                                                                      person's token or a
 *                                                                      tailnet identity
 *   entered true — `author` names someone else on purpose              optional
 *
 * Every mark made here is attributed (Mia's rule, Episode 339): a stable
 * principal id and a readable name land on the record as `author` /
 * `author_name`. A person's token wins over everything: the mark carries that
 * person's id and name, and a body author naming anyone else is refused (409)
 * unless the body says `entered: true`. Otherwise a tailnet identity (the
 * person tailscaled named) wins over the body, so a body cannot claim to be
 * someone else once the request is already a named person — again unless it
 * says the name was entered. A mark with no author stays that way: nothing here
 * assigns one after the fact. The terminal TUI writes its own, from the person
 * the review script verified (jgwill/Miadi#937). The precedence is `resolveAuthor`
 * from @miadi/annotate-core, the same rule every host of the annotator applies.
 *
 * The record also says how its author was known — `author_basis` is `signed`,
 * `asserted` or `typed` — and whose request carried it (`author_by`,
 * `author_by_name`): the token's person, else the tailnet identity, else
 * nobody. A name entered under a token therefore stays accountable to that
 * token (Episode 352).
 *
 * Gate: `annotateAccess` (lib/tide-annotate-access.ts). A person's token needs
 * `tide_annotate`; anything else passes the writer tier as /api/tide/peek does,
 * since this route writes plannotator's store.
 *
 * Answers the review as it now stands (`review`, `count`) plus `stamped` and `author`.
 */
const MAX_TEXT = 4000
// The note is later PASTED into a live pane (bracketed, so newlines are safe);
// other C0 controls have no business in it.
const BAD_CONTROLS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/
/** Context either side of a quote; the client sends 32 characters. */
const MAX_CONTEXT = 200

/** A quote as exact words or as core's selector, cleaned of anything but its three fields. */
function cleanQuote(q: unknown): string | QuoteSelector | null {
  const ok = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max && !BAD_CONTROLS.test(v)
  if (typeof q === "string") return q.trim().length > 0 && ok(q, MAX_TEXT) ? q : null
  if (!isQuoteSelector(q) || q.exact.trim().length === 0 || !ok(q.exact, MAX_TEXT)) return null
  if (q.prefix !== undefined && !ok(q.prefix, MAX_CONTEXT)) return null
  if (q.suffix !== undefined && !ok(q.suffix, MAX_CONTEXT)) return null
  const out: QuoteSelector = { exact: q.exact }
  if (q.prefix) out.prefix = q.prefix
  if (q.suffix) out.suffix = q.suffix
  return out
}

/** The person tailscaled named, when the request is a trusted tailnet request; otherwise null. */
function principalFromRequest(req: NextRequest): MarkAuthor | null {
  if (!isTrustedTailnetRequest(req)) return null
  const login = req.headers.get("tailscale-user-login")?.trim().toLowerCase()
  if (!login) return null
  const name = req.headers.get("tailscale-user-name")?.trim()
  const author = { id: login, name: name && name.length > 0 ? name : login }
  return isMarkAuthor(author) ? author : null
}

export async function POST(req: NextRequest) {
  const access = await annotateAccess(req)
  if (access.response) return access.response

  let body: { doc?: unknown; text?: unknown; block?: unknown; quote?: unknown; kind?: unknown; author?: unknown; entered?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 })
  }
  const { doc, text, block, quote, kind } = body
  const signed: MarkAuthor | null = access.person ? { id: access.person.person.id, name: access.person.person.name } : null
  const decision = resolveAuthor({
    signed,
    asserted: principalFromRequest(req),
    typed: body.author,
    entered: body.entered === true,
  })
  if (decision.refused) return NextResponse.json({ error: decision.refused }, { status: 409 })
  const author = decision.author

  if (typeof text !== "string" || text.trim().length === 0) {
    return NextResponse.json({ error: "text required" }, { status: 400 })
  }
  if (text.length > MAX_TEXT || BAD_CONTROLS.test(text)) {
    return NextResponse.json({ error: `text must be ≤${MAX_TEXT} chars with no control characters` }, { status: 400 })
  }
  if (block !== undefined && (typeof block !== "number" || !Number.isInteger(block) || block < 0)) {
    return NextResponse.json({ error: "block must be a non-negative integer" }, { status: 400 })
  }
  const cleanedQuote = quote === undefined ? undefined : cleanQuote(quote)
  if (cleanedQuote === null) {
    return NextResponse.json(
      { error: "quote must be exact words — a non-empty string or { exact, prefix?, suffix? } — with no control characters" },
      { status: 400 },
    )
  }
  if (block === undefined && quote === undefined) {
    return NextResponse.json({ error: "one of block or quote is required" }, { status: 400 })
  }
  if (kind !== undefined && !(MARK_KINDS as readonly string[]).includes(kind as string)) {
    return NextResponse.json({ error: `kind must be one of ${MARK_KINDS.join(", ")}` }, { status: 400 })
  }
  if (author === null) {
    return NextResponse.json(
      { error: "author required: { id, name } — a stable principal id (letters, digits, @ . _ : / + -) and a readable name; a tailnet identity supplies it" },
      { status: 400 },
    )
  }

  try {
    const real = await assertVesselDoc(doc)
    const data = await mark(real, {
      text,
      block: block as number | undefined,
      quote: cleanedQuote,
      kind: kind as MarkKind | undefined,
      author,
      basis: decision.basis,
      by: decision.by,
    })
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : "annotate mark failed"
    const status = err instanceof TideError && err.kind === "unknown" ? 400 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
