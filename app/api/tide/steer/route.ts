import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { requireApiAccess, isWriterRequest, personAccess } from "@/lib/api-access"
import { NextRequest, NextResponse } from "next/server"
import { sendKeys, buildSendKeysPlan, buildHerdrSendKeysPlan, HERDR_PANE_ID_PATTERN, humanConsentSteerGate, sendPaneKey, buildPaneKeyPlan, isPaneKey, PANE_KEYS } from "@miadi/tide"
import { normalizeSteerMessage, STEER_MAX_HERDR, STEER_MAX_TMUX } from "@/lib/tide-steer-message"
import { identityOf, may } from "@/lib/identity"
import { notHeld } from "@/lib/tide-annotate-access"
import { accountAct, accountSteer, doorPane, typeParts } from "@/lib/account-door"
import { viewerOf } from "@/lib/cockpit-viewer"
import { paneSession, sessionGate } from "@/lib/session-gate"
import { tideAccountAddress } from "@miadi/tide-contract"

/**
 * Writer gate. Same shape as `app/api/stc/steer`: enforced in EVERY
 * environment — missing/invalid token answers 401 whatever NODE_ENV says
 * (jgwill/Miadi#607 finding 2; this used to warn-and-serve outside
 * production). Accepts the writer tier of `lib/api-access.ts`: the writer token, or an admin's own token.
 *
 * This is the widest keystroke funnel in the app. POST here types text into a
 * pane and presses Enter, across **both** tmux and herdr — and herdr seats are
 * spawned with `--dangerously-skip-permissions`, so nothing sits between injected
 * text and execution. Port 3335 is published through an ngrok tunnel.
 *
 * The gate runs before the body is read, and applies to `preview` too — the
 * checked property must not depend on attacker-supplied input.
 *
 * Callers carry the token: `scripts/fn_tide.sh` resolves MIADI_API_TOKEN_WRITER
 * (env → repo .env → /src/_env.sh) in `_tide_post`.
 *
 * Ref: jgwill/Miadi#559
 */
async function isAuthorizedWriter(request: NextRequest): Promise<boolean> {
  // A named person arriving over the Tailscale service is a writer here, and
  // ONLY here among the six routes carrying a copy of this check. This is the
  // one William reaches by tapping a voice card on his phone, and asking him to
  // carry a writer token to do it is precisely how that token leaked on
  // 2026-07-29 — into a URL, into phone history, into a bundle. The other five
  // (stc/steer, stc/store-mention, agent/execute, agent/stream, and this file's
  // siblings) stay token-only deliberately: they are machine-called, so nothing
  // is gained by widening them, and a narrower blast radius is worth five files
  // disagreeing on purpose. See isTrustedTailnetRequest for the three locks and
  // the measurements behind them.
  if (isTrustedTailnetRequest(request)) return true
  return isWriterRequest(request)
}

/**
 * William's ruling, 2026-08-02: the controller lease gates AGENTS, never the
 * authenticated human. Every request that reaches a send here has already
 * passed the writer gate — a named person on the tailnet or an operator token
 * — and that authenticated presence IS the consent. Asking that person to also
 * run `tide mode controller` at a host terminal made the portal's reply button
 * a dead end by default. Posture and TTY therefore answer as satisfied on this
 * route; target liveness still applies, so a dead pane refuses exactly as
 * before. Agents steering through the package directly still meet the full
 * lease.
 */
function humanConsentGate() {
  return humanConsentSteerGate("voice/tide steer route — isAuthorizedWriter (tailnet identity or writer token)")
}

/**
 * Steer a tmux pane. One direct round-trip — `tmux send-keys` via the @miadi/tide
 * client (execFile arg-arrays, no shell). No reviewed-proposal pipeline.
 *
 * Body:
 *   pane         tmux: numeric pane index (without `%`)   required (tmux)
 *                herdr: session-scoped pane id ("w1:p2")  required unless paneLabel
 *   message      literal text to type into the pane       required, ≤32,000 chars on
 *                                                         tmux, ≤2,000 on herdr
 *                                                         (steerMax, jgwill/Miadi#1031)
 *   submit       send Enter after the text  optional, default true
 *   preview      build the command plan but DO NOT send   optional, default false
 *   multiplexer  "tmux" (default when absent) | "herdr"   optional
 *   key          one key instead of a message: Up | Down | optional
 *                Enter, pressed once (tmux only); Enter
 *                needs tide_submit for a signed-in person
 *   paneLabel    herdr only: durable pane label, resolved optional
 *                to the current pane id at execution time
 *                (survives herdr restarts)
 *   session      herdr only: the session the pane lives   optional, but
 *                in. Omitted reaches `default` — and a     required in
 *                pane id from another session means        practice for
 *                nothing there.                            any non-default
 */
/**
 * A steered message must not carry its own Enter.
 *
 * `submit: false` promises "type it, do not run it" — but a `\n` or `\r` inside
 * `message` is submitted by the terminal itself, so the promise was breakable by
 * the payload. C0 controls matter for the same reason: this text is typed into
 * a live shell, and several seats on this host run with confirmation bypassed.
 * Found by security review 2026-07-29. TAB joined the range on 2026-07-30,
 * because it is a mode key in a Claude composer (shift+tab cycles permission
 * modes).
 *
 * Since 2026-09-13 those characters are rewritten, not refused.
 * `normalizeSteerMessage` turns line breaks and tabs into spaces and drops the
 * other controls BEFORE any check or send, so none of them reaches a pane, and
 * an operator pasting a paragraph from a phone is not answered with a 400.
 * The rule and its tests: lib/tide-steer-message.ts.
 */

/**
 * The writer gate as it stood: the response that refuses, or null. A request that carries no
 * person passes it before its body is read. A signed-in person passes it for their own seat;
 * a person who holds full trust on the session does not need it (lib/session-gate.ts, M6 D3).
 */
async function writerRefusal(req: NextRequest): Promise<Response | null> {
  const denied = await requireApiAccess(req, { write: true });
  if (denied) return denied;
  if (!(await isAuthorizedWriter(req))) {
    // FAIL CLOSED IN EVERY ENVIRONMENT — jgwill/Miadi#607 finding 2. This
    // branch used to warn-and-serve when NODE_ENV != production, which made
    // "development" an unauthenticated keystroke door on a host whose port is
    // published through ngrok. NODE_ENV describes a build, not a boundary.
    // The ONLY exception is an explicit local-dev bypass behind
    // MIADI_STEER_DEV_BYPASS=1, which nothing sets by default — the default is
    // closed — and which production ignores entirely.
    const devBypass =
      process.env.NODE_ENV !== "production" && process.env.MIADI_STEER_DEV_BYPASS === "1"
    if (!devBypass) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Writer token required to steer a pane" },
        { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
      )
    }
    console.warn(
      "[tide/steer] unauthenticated keystroke injection accepted — MIADI_STEER_DEV_BYPASS=1 (non-production only)",
    )
  }
  return null
}

export async function POST(req: NextRequest) {
  // Who is asking is settled before the body is read. A request with no person is judged by
  // the writer gate here. A signed-in person is judged below, by what they hold on the
  // session they name (jgwill/Miadi#1165).
  const signedIn = viewerOf((await personAccess(req).catch(() => null))?.identity ?? null)
  if (!signedIn) {
    const refused = await writerRefusal(req)
    if (refused) return refused
  }

  let body: {
    pane?: unknown
    message?: unknown
    submit?: unknown
    preview?: unknown
    multiplexer?: unknown
    paneLabel?: unknown
    session?: unknown
    key?: unknown
    account?: unknown
    expect_session?: unknown
  }
  try { body = await req.json() } catch { return NextResponse.json({ error: "invalid JSON" }, { status: 400 }) }

  const { pane, message, submit, preview, multiplexer, paneLabel, session, key, account, expect_session } = body

  // The session's account is part of its address: `account` names it when it is not the
  // factory's own. A herdr pane carries no account and keeps the gates it had. A preview is
  // judged as the act it previews.
  const named = typeof account === "string" && account.trim() ? account.trim() : null
  if (named && multiplexer === "herdr") return NextResponse.json({ error: "a herdr pane names no account" }, { status: 400 })
  const gate = multiplexer === "herdr" ? null : await sessionGate(req, { account: named, pane: typeof pane === "string" ? pane : null }, "write")
  if (gate && !gate.ok) return gate.response
  const granted = Boolean(gate?.ok && gate.granted)
  if (signedIn && !granted) {
    const refused = await writerRefusal(req)
    if (refused) return refused
  }
  // The account another person's session runs in, when the act goes through the door (lib/account-door.ts).
  const through = gate?.ok && gate.other ? gate.account : null

  // Pressing Enter in a pane is `tide_submit` for a signed-in person, the
  // permission that already covers Enter after delivered marks. The cockpit
  // hides the toggle from a person without it (jgwill/Miadi#817), and this
  // refuses the same act from anywhere else. Typing the text without Enter
  // stays open to them, and requests without a person (writer token, tailnet,
  // loopback) are judged by the gate above as before.
  // The person is found the way the gate found them: a token that resolves to
  // nobody (a stray bearer beside the /me cookie) falls back to `personAccess`,
  // so it cannot skip the check. A system token is the writer: no person to ask.
  // A single key presses Enter only when it is Enter: the arrows move through an
  // agent's choices and confirm nothing.
  const pressesEnter = preview !== true && (key !== undefined ? key === "Enter" : submit !== false)
  if (pressesEnter && !granted) {
    const presented = await identityOf(req).catch(() => null)
    const person = presented
      ? (presented.system ? null : presented)
      : ((await personAccess(req).catch(() => null))?.identity ?? null)
    if (person && !(await may(person, "tide_submit"))) return notHeld(person, "tide_submit")
  }

  // The session the person chose. A tmux pane number names a pane only within one account's server,
  // and tmux gives the number again after it restarts, so the same number can answer for another
  // session. When the caller names the session it chose, the pane's own tmux is asked which session
  // the pane sits in now, and nothing is typed or previewed unless they agree.
  const expected = typeof expect_session === "string" && expect_session.trim() ? expect_session.trim() : null
  if (expected && gate?.ok && typeof pane === "string" && /^%?\d+$/.test(pane)) {
    const now = await paneSession(gate.account, gate.other, pane)
    if (now !== expected) {
      const where = `pane ${doorPane(pane)}${gate.other ? ` of ${tideAccountAddress(gate.account)}` : ""}`
      return NextResponse.json({
        error: now
          ? `Nothing was typed: ${where} is now in session ${now}, not ${expected}. Refresh the list and choose the session again.`
          : `Nothing was typed: ${where} is gone. Refresh the list.`,
        code: "pane_moved", expected_session: expected, current_session: now,
      }, { status: 409 })
    }
  }

  // One key, to answer an agent's question from the cockpit: move through its
  // choices with Up and Down, confirm with Enter (jgwill/Miadi#817). Exactly one
  // press, tmux panes only, and only these three keys (`PANE_KEYS`).
  if (key !== undefined) {
    if (!isPaneKey(key)) return NextResponse.json({ error: `key must be one of ${PANE_KEYS.join(", ")}` }, { status: 400 })
    if (message !== undefined) return NextResponse.json({ error: "send a key or a message, not both" }, { status: 400 })
    if (multiplexer === "herdr") return NextResponse.json({ error: "keys are sent to tmux panes only" }, { status: 400 })
    if (typeof pane !== "string" || !/^%?\d+$/.test(pane)) {
      return NextResponse.json({ error: "pane must be a tmux pane index (118) or pane id (%118)" }, { status: 400 })
    }
    try {
      if (through) {
        const target = doorPane(pane)
        if (preview !== true) await accountAct(through.user, { verb: "key", pane: target, key })
        return NextResponse.json({ mode: preview === true ? "preview" : "sent", result: { target, key, account: tideAccountAddress(through), ...(preview === true ? {} : { sent_at: new Date().toISOString() }) } })
      }
      if (preview === true) return NextResponse.json({ mode: "preview", result: buildPaneKeyPlan(pane, key) })
      const result = await sendPaneKey(pane, key, { gate: humanConsentGate() })
      return NextResponse.json({ mode: "sent", result })
    } catch (err) {
      const msg = err instanceof Error ? err.message : "tide key failed"
      return NextResponse.json({ error: msg }, { status: 500 })
    }
  }

  if (multiplexer !== undefined && multiplexer !== "tmux" && multiplexer !== "herdr") {
    return NextResponse.json({ error: `multiplexer must be "tmux" or "herdr"` }, { status: 400 })
  }

  if (multiplexer === "herdr") {
    // herdr targeting: EITHER a session-scoped pane id OR a durable pane label
    // (label wins at execution time — @miadi/tide re-resolves it to the current
    // id so steering survives herdr restarts). When both are given, the pane id
    // must still be well-formed.
    const label = typeof paneLabel === "string" && paneLabel.trim().length > 0 ? paneLabel : undefined
    if (paneLabel !== undefined && label === undefined) {
      return NextResponse.json({ error: "paneLabel must be a non-empty string" }, { status: 400 })
    }
    const paneId = typeof pane === "string" && pane.length > 0 ? pane : undefined
    if (paneId !== undefined && !HERDR_PANE_ID_PATTERN.test(paneId)) {
      return NextResponse.json({ error: `pane must be a herdr pane id (e.g. "w1:p2")` }, { status: 400 })
    }
    // THE SESSION IS PART OF THE ADDRESS, not decoration. herdr pane ids are
    // session-scoped and the CLI reaches `default` when none is named, so this
    // route used to ask `default` about an id that belonged to another session
    // and get back "pane_not_found" — which the voice room, correctly reading
    // the gate's words, showed as "that pane is gone". The card had carried the
    // session the whole time; the route destructured every field except that
    // one. Found on a live card, 2026-08-05.
    //
    // Constrained to a session NAME, not a path: this value reaches an argv.
    const sessionName =
      typeof session === "string" && session.trim().length > 0 ? session.trim() : undefined
    if (session !== undefined && sessionName === undefined) {
      return NextResponse.json({ error: "session must be a non-empty string" }, { status: 400 })
    }
    if (sessionName !== undefined && !/^[A-Za-z0-9._-]{1,120}$/.test(sessionName)) {
      return NextResponse.json(
        { error: "session must be a herdr session name (letters, digits, . _ -)" },
        { status: 400 },
      )
    }
    if (paneId === undefined && label === undefined) {
      return NextResponse.json({ error: "herdr steer requires a pane id or a non-empty paneLabel" }, { status: 400 })
    }
    const text = typeof message === "string" ? normalizeSteerMessage(message) : ""
    if (text.length === 0) {
      return NextResponse.json({ error: "message required" }, { status: 400 })
    }
    if (text.length > STEER_MAX_HERDR) {
      return NextResponse.json({ error: `message too long (max ${STEER_MAX_HERDR.toLocaleString("en-US")} characters on a herdr pane)` }, { status: 400 })
    }
    const withEnter = submit !== false

    try {
      if (preview === true) {
        if (paneId === undefined) {
          // A label-only preview cannot show the real argv: label→id resolution
          // happens at execution time (`herdr pane list` round-trip in the send path).
          return NextResponse.json(
            { error: "herdr preview requires a pane id — paneLabel→id resolution happens at execution time" },
            { status: 400 },
          )
        }
        const result = buildHerdrSendKeysPlan(paneId, text, withEnter, label, sessionName)
        return NextResponse.json({ mode: "preview", result })
      }
      const result = await sendKeys(paneId ?? "", text, { submit: withEnter, multiplexer: "herdr", paneLabel: label, session: sessionName, gate: humanConsentGate() })
      return NextResponse.json({ mode: "sent", result })
    } catch (err) {
      const msg = err instanceof Error ? err.message : "tide steer failed"
      return NextResponse.json({ error: msg }, { status: 500 })
    }
  }

  // tmux path — behavior unchanged. paneLabel is rejected here (400) so the
  // package-level TideError never surfaces as a 500 for a caller-shape mistake.
  if (paneLabel !== undefined) {
    return NextResponse.json({ error: `paneLabel is herdr-only — pass multiplexer: "herdr"` }, { status: 400 })
  }
  // Both spellings of the same address. `tmux display-message -p '#{pane_id}'`
  // and `tmux list-panes -F '#{pane_id}'` both emit `%118`, and that is the form
  // a voice message's origin carries — packages/voice/src/origin.ts deliberately
  // keeps `%` in sanitizeOriginToken for exactly this reason. The package agrees:
  // normalizePaneTarget() passes a leading `%` through untouched and adds one
  // otherwise, and the liveness probe compares against `#{pane_id}` output. Only
  // this regex disagreed, so a card published with the address tmux itself
  // reports was refused at the last mile with "pane must be a numeric index".
  if (typeof pane !== "string" || !/^%?\d+$/.test(pane)) {
    return NextResponse.json(
      { error: "pane must be a tmux pane index (118) or pane id (%118)" },
      { status: 400 },
    )
  }
  const text = typeof message === "string" ? normalizeSteerMessage(message) : ""
  if (text.length === 0) {
    return NextResponse.json({ error: "message required" }, { status: 400 })
  }
  if (text.length > STEER_MAX_TMUX) {
    return NextResponse.json({ error: `message too long (max ${STEER_MAX_TMUX.toLocaleString("en-US")} characters)` }, { status: 400 })
  }
  // Default to submitting Enter; only an explicit `false` keeps the text unsent.
  const withEnter = submit !== false

  // No manual shell escaping: @miadi/tide invokes tmux via execFile arg-arrays (no shell).
  try {
    if (through) {
      // Another account's pane: the root-owned tool types it as that account, part by part.
      if (preview === true) return NextResponse.json({ mode: "preview", result: { target: doorPane(pane), account: tideAccountAddress(through), parts: typeParts(text).length, submit: withEnter } })
      const result = await accountSteer(through.user, pane, text, withEnter)
      return NextResponse.json({ mode: "sent", result: { ...result, account: tideAccountAddress(through) } })
    }
    if (preview === true) {
      const result = buildSendKeysPlan(pane, text, withEnter)
      return NextResponse.json({ mode: "preview", result })
    }
    const result = await sendKeys(pane, text, { submit: withEnter, gate: humanConsentGate() })
    return NextResponse.json({ mode: "sent", result })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "tide steer failed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
