"use client";

/**
 * The room a voice message opens into: the audio, what the agent is doing, and
 * a place to answer — one screen, one thumb.
 *
 * THE COMPOSER IS FIXED TO THE BOTTOM, and that single decision replaces the
 * whole class of bug that sent William here. In the cockpit the reply box was
 * the fourth block in a panel, behind a 280px inner scroller, inside a column
 * that a breakpoint-less grid had squeezed to ~115px on his phone. Fixing it to
 * the viewport means nothing above it can hide it and nothing beside it can
 * crush it.
 *
 * WHAT IS DELIBERATELY ABSENT on a phone: the Enter toggle and the command
 * preview. "Type it but do not run it" is an operator's idea. A reply to a
 * person is submitted. Both still exist in the cockpit, one link away.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { personaView } from "@/app/voice/components/persona-style";

/* ────────────────────────────── wire shapes ────────────────────────────── */

interface VoiceOriginTarget {
  multiplexer: "tmux" | "herdr" | "none";
  session?: string;
  pane?: string;
  label?: string;
  workspace?: string;
  agent?: string;
}
interface VoiceOrigin {
  user: string;
  host: string;
  target: VoiceOriginTarget;
  cwd?: string;
  muxUser?: string;
  serverHost: string;
  serverUser: string;
  reach: "steerable" | "other-host" | "other-user" | "not-multiplexed" | "unknown";
  attested: "self-declared" | "server";
}
interface VoiceMessage {
  id: string;
  timestamp: string;
  text: string;
  persona: string;
  audio_file?: string;
  pwd?: string;
  project_path?: string;
  metadata?: { audio_url?: string; voice?: string };
  origin?: VoiceOrigin | null;
}
interface TerminalRow {
  session_name: string;
  pane_id: string;
  cwd: string;
  command?: string;
  pane_active?: boolean;
  attach_command?: string;
}
/** The lease block added to GET /api/tide/health, so the answer is known before anyone types. */
interface SteerPosture {
  mode: "observer" | "controller" | "unknown";
  expired: boolean;
  expires_at: string | null;
}

/* Reply text is flattened before it is sent. The steer route refuses newlines,
 * tabs and C0 controls with a 400 — a terminal submits a newline itself, so one
 * inside `message` defeats submit:false. A textarea is the right place to compose
 * and the wrong thing to transmit verbatim, so paragraphs become " · " here and
 * the person is told, rather than being handed a 400 after writing. */
const CONTROL = /[\u0000-\u001F\u007F]/g;
const MAX_REPLY = 2000;
function flatten(s: string): string {
  return s.replace(/\r?\n+/g, " · ").replace(CONTROL, " ").replace(/\s{2,}/g, " ").trim();
}

function ago(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}

/* ────────────────────────────── the room ────────────────────────────── */

export function VoiceRoom({ id }: { id: string }) {
  const [message, setMessage] = useState<VoiceMessage | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [live, setLive] = useState<TerminalRow | null>(null);
  const [liveMiss, setLiveMiss] = useState<string | null>(null);
  const [posture, setPosture] = useState<SteerPosture | null>(null);
  const [locked, setLocked] = useState(false);
  const [screen, setScreen] = useState<string | null>(null);
  const [screenAt, setScreenAt] = useState<string | null>(null);
  const [screenLines, setScreenLines] = useState(12);
  const [expanded, setExpanded] = useState(false);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // The persona directory, so the room shows the right glyph and name. GET
  // /api/voice/agents is ungated by design, like every other voice read.
  const [personas, setPersonas] = useState<Record<string, { name?: string; symbol?: string }>>({});
  const boxRef = useRef<HTMLTextAreaElement | null>(null);

  const origin = message?.origin ?? null;
  const target = origin?.target;
  const steerable = origin?.reach === "steerable";
  const persona = personaView(message?.persona ?? "", personas);

  useEffect(() => {
    fetch("/api/voice/agents")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && typeof d === "object" && setPersonas(d))
      .catch(() => undefined);
  }, []);

  /* ── the message ───────────────────────────────────────────────────── */
  useEffect(() => {
    let alive = true;
    fetch(`/api/voice/messages/${encodeURIComponent(id)}`)
      .then(async (r) => {
        if (r.status === 404) throw new Error("That message is not in the ledger.");
        if (!r.ok) throw new Error(`the portal answered ${r.status}`);
        return r.json();
      })
      .then((d) => alive && setMessage(d.message))
      .catch((e) => alive && setLoadError(e instanceof Error ? e.message : "could not load"));
    return () => {
      alive = false;
    };
  }, [id]);

  /* ── the lease, before anyone types ────────────────────────────────── */
  useEffect(() => {
    fetch("/api/tide/health")
      .then(async (r) => {
        if (r.status === 401 || r.status === 403) {
          setLocked(true);
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then((h) => h?.steer && setPosture(h.steer))
      .catch(() => undefined);
  }, []);

  /* ── where the speaker actually is, right now ──────────────────────── */
  useEffect(() => {
    if (!steerable || target?.multiplexer !== "tmux") return;
    fetch("/api/tide/terminals")
      .then(async (r) => {
        if (r.status === 401 || r.status === 403) {
          setLocked(true);
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then((rows: TerminalRow[] | null) => {
        if (!Array.isArray(rows)) return;
        const norm = (s: string) => s.replace(/^%/, "");
        const hit =
          (target.pane ? rows.find((t) => norm(t.pane_id) === norm(target.pane!)) : undefined) ??
          (target.session
            ? rows.find((t) => t.session_name === target.session && t.pane_active)
            : undefined) ??
          (target.session ? rows.find((t) => t.session_name === target.session) : undefined);
        if (hit) setLive(hit);
        else setLiveMiss("nothing with that address is in the live inventory");
      })
      .catch(() => setLiveMiss("could not reach the portal to look"));
  }, [steerable, target]);

  /* ── the screen. No inner scroller: `show more` grows the document. ── */
  const pane = live?.pane_id ?? target?.pane ?? null;
  const peek = useCallback(async () => {
    if (!pane) return;
    try {
      // A herdr pane id sent down the tmux path fails its regex with a 400 and
      // returns silently — which is why the herdr screen read "reading…"
      // forever and the post-send confirmation never arrived. The peek must
      // name the same multiplexer the send did.
      const herdr = target?.multiplexer === "herdr";
      const q = new URLSearchParams({ pane, lines: String(screenLines) });
      if (herdr) {
        q.set("multiplexer", "herdr");
        if (target.label) q.set("paneLabel", target.label);
      }
      const r = await fetch(`/api/tide/peek?${q.toString()}`);
      if (r.status === 401 || r.status === 403) {
        setLocked(true);
        return;
      }
      if (!r.ok) return;
      const d = await r.json();
      const text: string = d.content ?? (Array.isArray(d.lines) ? d.lines.join("\n") : "");
      setScreen(text.split("\n").slice(-screenLines).join("\n"));
      setScreenAt(new Date().toISOString());
    } catch {
      /* a screen that could not be read simply does not update */
    }
  }, [pane, screenLines, target]);

  useEffect(() => {
    if (!pane) return;
    peek();
    const t = setInterval(() => {
      // Paused while hidden: this route is reachable from a phone in a pocket.
      if (document.visibilityState === "visible") peek();
    }, 10_000);
    return () => clearInterval(t);
  }, [pane, peek]);

  /* ── sending ───────────────────────────────────────────────────────── */
  // William's ruling, 2026-08-02: "I never want to be in observing mode. I
  // always want to be capable of steering." The lease gates AGENTS; a person
  // who reached this page has already passed the route's writer gate, and that
  // route now answers the gate on their behalf (humanConsentSteerGate). A
  // client-side pre-block on posture therefore refuses a send the server would
  // have accepted — the door was open and the handle was hidden. The posture is
  // still READ and still shown by the lease pill, because seeing the host's
  // state is useful; it just no longer decides whether he may speak.
  const leaseOpen = true;
  const flat = flatten(reply);
  const tooLong = flat.length > MAX_REPLY;
  const canType = steerable && Boolean(pane);

  // The escape hatch has to actually work, or it is a second failure wearing the
  // first one's clothes. This command omitted `authorization` entirely, and
  // `/api/tide/steer` refuses loopback without a writer token on purpose — so
  // the thing offered when the door was shut was itself shut, returning a 401
  // that looks like a whole new problem.
  //
  // The token is referenced, never embedded: a literal here would be baked into
  // the client bundle and served to every reader of the page, which is the exact
  // shape that leaked a writer token into a URL and a phone's history on
  // 2026-07-29. `${VAR:?message}` makes the shell say what is missing instead of
  // sending an empty Bearer and getting an unexplained 401.
  const sendCommand = pane
    ? `curl -s -X POST http://127.0.0.1:3335/api/tide/steer \\\n  -H 'content-type: application/json' \\\n  -H "authorization: Bearer \${ITERAX_TOKEN_WRITER:?set it, or: source /a/src/Miadi/scripts/fn_tide.sh}" \\\n  -d '${JSON.stringify(
        { multiplexer: "tmux", session: target?.session, pane, message: flat || "…" },
      ).replace(/'/g, "'\\''")}'`
    : "";

  async function send() {
    if (!pane || !flat || tooLong) return;
    setSending(true);
    setSendError(null);
    setSent(null);
    try {
      const r = await fetch("/api/tide/steer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          // A voice published from a herdr pane must answer on the herdr path —
          // hardcoding tmux made every such voice structurally unanswerable.
          multiplexer: target?.multiplexer ?? "tmux",
          session: target?.session,
          pane,
          // herdr pane ids perish with a restart; the label does not, and the
          // route re-resolves label→id at execution time for exactly this. A
          // card published yesterday is answerable today only if it carries it.
          ...(target?.multiplexer === "herdr" && target.label
            ? { paneLabel: target.label }
            : {}),
          message: flat,
          submit: true,
        }),
      });
      const d = await r.json().catch(() => null);
      if (r.ok) {
        setSent(flat);
        setReply("");
        setTimeout(peek, 1200);
      } else if (r.status === 401 || r.status === 403) {
        setLocked(true);
        setSendError("locked — this room needs an operator credential");
      } else {
        // Never the raw gate string: it is 340 characters of server diagnostic.
        const raw: string = d?.error ?? `the portal answered ${r.status}`;
        setSendError(
          // Liveness FIRST. Every gate refusal embeds STEER_BOUNDARY, which
          // contains the words ACTIVE_CONTROLLER — so a dead-pane refusal used
          // to print "the lease is closed" and send a person off to fix a lock
          // that was never shut. Now that the human's presence answers the
          // posture question, an unresolved target is the ONLY refusal left.
          /not currently resolved/.test(raw)
            ? "that pane is gone — nothing was typed"
            : /ACTIVE_CONTROLLER|posture/.test(raw)
              ? "the lease is closed, so nothing was typed"
            : raw.length > 180
              ? `${raw.slice(0, 180)}…`
              : raw,
        );
      }
    } catch {
      setSendError("could not reach the portal");
    } finally {
      setSending(false);
    }
  }

  /* ────────────────────────────── render ────────────────────────────── */

  if (loadError) {
    return (
      <Shell>
        <p style={{ color: "#e8dcc0", fontSize: 14, lineHeight: 1.6 }}>{loadError}</p>
        <Link href="/voice" style={link}>
          ← all messages
        </Link>
      </Shell>
    );
  }
  if (!message) {
    return (
      <Shell>
        <p style={{ color: "#555", fontFamily: "monospace", fontSize: 13 }}>opening…</p>
      </Shell>
    );
  }

  const audioSrc = message.metadata?.audio_url ?? `/api/voice/audio/${message.audio_file ?? ""}`;
  const long = message.text.length > 600;
  const shown = long && !expanded ? `${message.text.slice(0, 520).trimEnd()}…` : message.text;
  const where = target
    ? [target.multiplexer, target.session, target.label, target.pane].filter(Boolean).join(" ")
    : "no address";

  return (
    <Shell>
      {/* top bar */}
      <div
        style={{
          position: "sticky",
          top: 0,
          zIndex: 5,
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "10px 0",
          background: "#0a0a0a",
          borderBottom: "1px solid #1a1a1a",
        }}
      >
        <Link href="/voice" style={{ ...link, whiteSpace: "nowrap" }}>
          ← all
        </Link>
        <span style={{ fontSize: 14, color: "#e8e8e8" }} translate="no">
          {persona.symbol} {persona.name}
        </span>
        <span style={{ marginLeft: "auto", color: "#555", fontSize: 12, fontFamily: "monospace" }}>
          {ago(message.timestamp)}
        </span>
      </div>

      {/* the address, verdict first — the grammar ReturnAddress established, and
          for the same reason: the word that qualifies everything goes in a fixed
          slot where it is readable in sunlight and by a screen reader. */}
      <div style={{ margin: "12px 0", fontSize: 12, lineHeight: 1.6, color: "#8a8a8a" }}>
        <span style={{ fontWeight: 600, color: "#b8b0a0" }}>
          {origin?.attested === "server" ? "verified" : "unverified"}
        </span>
        {origin ? (
          <>
            {" · claims "}
            <Token>
              {origin.user}@{origin.host}
            </Token>
            {" · "}
            <Token>{where}</Token>
          </>
        ) : (
          " · this publisher declared no address"
        )}
        {message.project_path && (
          <div style={{ marginTop: 2 }}>
            <Token>{message.project_path}</Token>
          </div>
        )}
        {live && target?.pane && live.pane_id.replace(/^%/, "") !== target.pane.replace(/^%/, "") && (
          <div style={{ marginTop: 4, color: "#d4a843" }}>
            The link named <Token>{target.pane}</Token> and the live inventory answers{" "}
            <Token>{live.pane_id}</Token>. Read the screen before you send.
          </div>
        )}
      </div>

      {/* the audio he was listening to, replayable here */}
      {message.audio_file && (
        <audio
          controls
          preload="metadata"
          src={audioSrc}
          aria-label={`Narration from ${persona.name}`}
          style={{ width: "100%", marginBottom: 14 }}
        />
      )}

      {/* the message, whole — this room holds one, so it does not collapse at 140 */}
      <div style={{ fontSize: 15, lineHeight: 1.7, color: "#d8d8d8", whiteSpace: "pre-wrap" }}>
        {shown}
      </div>
      {long && !expanded && (
        <button onClick={() => setExpanded(true)} style={ghost}>
          show all
        </button>
      )}

      {/* what the agent is doing — plain document flow, never an inner scroller */}
      {canType && (
        <section style={{ marginTop: 20 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 11,
              fontFamily: "monospace",
              color: "#555",
              marginBottom: 6,
            }}
          >
            <span>
              SCREEN · {live?.session_name ?? target?.session} · {live?.command ?? "…"}
            </span>
            {screenAt && <span>· {ago(screenAt)}</span>}
            <button onClick={peek} style={{ ...ghost, marginLeft: "auto" }} aria-label="refresh screen">
              ↺
            </button>
            <button
              onClick={() => setScreenLines((n) => (n === 12 ? 40 : 12))}
              style={ghost}
            >
              {screenLines === 12 ? "show 40 lines" : "show 12 lines"}
            </button>
          </div>
          <pre
            style={{
              margin: 0,
              padding: "10px 12px",
              background: "#0f0f0f",
              border: "1px solid #1e1e1e",
              borderRadius: 8,
              fontSize: 11,
              lineHeight: 1.55,
              color: "#9a9a9a",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {screen ?? (locked ? "locked — no credential for this screen" : "reading…")}
          </pre>
        </section>
      )}

      {liveMiss && (
        <p style={{ marginTop: 14, fontSize: 13, color: "#d4a843", lineHeight: 1.6 }}>
          {liveMiss}. Nothing is listening at that address, so a reply would go nowhere.
        </p>
      )}
      {!steerable && origin && (
        <p style={{ marginTop: 14, fontSize: 13, color: "#8a8a8a", lineHeight: 1.6 }}>
          This message carries an address the server judged <Token>{origin.reach}</Token>, so there
          is nowhere to answer it. The verdict is the server&rsquo;s, not the publisher&rsquo;s.
        </p>
      )}

      <div style={{ margin: "18px 0 130px", display: "flex", gap: 14, flexWrap: "wrap" }}>
        {steerable && target && (
          <a
            href={`/tide?mux=${target.multiplexer}&session=${encodeURIComponent(
              target.session ?? "",
            )}&pane=${encodeURIComponent(target.pane ?? "")}&from=${message.id}`}
            style={link}
          >
            open the full cockpit →
          </a>
        )}
        <Link href="/voice" style={link}>
          all messages →
        </Link>
      </div>

      {/* the composer — fixed, so nothing can hide or crush it */}
      {canType && (
        <div
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            padding: "8px 16px calc(8px + env(safe-area-inset-bottom))",
            background: "#0d0d0d",
            borderTop: "1px solid #222",
            zIndex: 10,
          }}
        >
          <div style={{ maxWidth: 1100, margin: "0 auto" }}>
            <LeaseStrip
              locked={locked}
              posture={posture}
              open={leaseOpen}
              pane={pane}
              missing={Boolean(liveMiss)}
            />
            <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
              <textarea
                ref={boxRef}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") send();
                }}
                rows={1}
                placeholder={`Reply to ${persona.name}…`}
                style={{
                  flex: 1,
                  minHeight: 44,
                  maxHeight: 132,
                  padding: "11px 12px",
                  background: "#141414",
                  border: "1px solid #2c2c2c",
                  borderRadius: 10,
                  color: "#e8e8e8",
                  fontSize: 16 /* 16px or iOS zooms the page on focus */,
                  lineHeight: 1.4,
                  resize: "none",
                  boxSizing: "border-box",
                }}
              />
              <button
                onClick={leaseOpen ? send : () => {
                  // Pressing it while locked does not pretend to send. It copies
                  // the equivalent command and says why in the same breath, so
                  // the tap is never wasted and never mistaken for a delivery.
                  //
                  // WHICH "why" is the whole point, and this said the wrong one
                  // for every door but one. `leaseOpen` is false in two very
                  // different situations: the lease was READ and is closed, or
                  // the lease was NEVER READABLE because this door carries no
                  // credential (`/api/tide/health` answered 401 and `posture`
                  // stayed null). Reporting "the lease is closed" in the second
                  // case states a fact the page cannot possibly know, and sends
                  // the person to run `tide mode controller` when their actual
                  // problem is that they are standing at the public tunnel.
                  //
                  // Same organ as rendering a 401 as "herdr is not answering":
                  // accurate-sounding state, wrong object, person left aiming at
                  // nothing. The door is the thing they can change; name it.
                  if (locked) {
                    setSendError(
                      "no credential from this door — this room can read but not send here; open it on the VPN at miadi.tail3b11eb.ts.net",
                    );
                    return;
                  }
                  // The lease was genuinely read and is genuinely closed. Only
                  // now is the clipboard command the right offer — and it is
                  // only correct from gaia itself, which is where it says to run
                  // it. It carries the writer token deliberately: the route
                  // refuses loopback without one, so a command without it would
                  // hand back a 401 and read as a second, unrelated failure.
                  navigator.clipboard?.writeText(sendCommand);
                  setCopied(true);
                  setSendError(
                    "the lease is closed, so nothing was typed — run `tide mode controller` on gaia at a terminal, or paste the copied command there",
                  );
                  setTimeout(() => setCopied(false), 3000);
                }}
                disabled={sending || (leaseOpen && (!flat || tooLong))}
                style={{
                  minHeight: 44,
                  padding: "0 16px",
                  borderRadius: 10,
                  border: "1px solid #3a3a3a",
                  background: leaseOpen ? "#2a2210" : "#1a1a1a",
                  color: leaseOpen ? "#f0e6d0" : "#b0b0b0",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {/* The word "Send" never leaves the glass. The first version
                    REPLACED it with "Copy command" when the lease was closed,
                    and William — looking at a working room — reported "no send
                    button". He was right: the control he came for had
                    disappeared, and a person cannot aim at a thing that is not
                    there. The state belongs BESIDE the verb, not instead of it;
                    the strip above already says plainly that a send will not
                    land, so the pair is honest and the noun is findable. */}
                {sending ? "…" : leaseOpen ? "Send" : copied ? "copied ✓" : "Send · locked"}
              </button>
            </div>
            {tooLong && (
              <div style={{ marginTop: 4, fontSize: 11, color: "#ef4444", fontFamily: "monospace" }}>
                {flat.length} characters — the route accepts {MAX_REPLY}
              </div>
            )}
            {sendError && (
              <div style={{ marginTop: 4, fontSize: 11, color: "#ef4444" }}>{sendError}</div>
            )}
            {sent && (
              <div style={{ marginTop: 4, fontSize: 11, color: "#4a9e5c", fontFamily: "monospace" }}>
                typed into {pane}
              </div>
            )}
          </div>
        </div>
      )}
    </Shell>
  );
}

/* ────────────────────────────── pieces ────────────────────────────── */

/**
 * One line saying whether a reply will land — BEFORE it is written.
 *
 * Until this existed the only way to learn the posture was to compose a reply,
 * press send, and read a 340-character server diagnostic out of a 500. The
 * button changes what it DOES rather than whether it can be pressed: a disabled
 * control on a phone takes no focus and shows no tooltip, so neither a thumb nor
 * a screen reader ever gets the reason.
 */
function LeaseStrip({
  locked,
  posture,
  open,
  pane,
  missing,
}: {
  locked: boolean;
  posture: SteerPosture | null;
  open: boolean;
  pane: string | null;
  missing: boolean;
}) {
  const base = { fontSize: 11, fontFamily: "monospace", padding: "2px 0 6px", lineHeight: 1.5 };
  if (missing || !pane)
    return <div style={{ ...base, color: "#f43f5e" }}>● nothing is listening at that address</div>;
  if (locked)
    return (
      <div style={{ ...base, color: "#d4a843" }}>
        ● locked — this room needs an operator credential
      </div>
    );
  if (!posture) return <div style={{ ...base, color: "#666" }}>● checking the lease…</div>;
  if (open) {
    const left = posture.expires_at
      ? Math.max(0, Math.round((Date.parse(posture.expires_at) - Date.now()) / 60_000))
      : null;
    return (
      <div style={{ ...base, color: "#4a9e5c" }}>
        ● controller{left !== null ? ` · ${left} min left` : ""} · lands in {pane}
      </div>
    );
  }
  return (
    <div style={{ ...base, color: "#d4a843" }}>
      ● observer — a send will not land. The lease opens on gaia with{" "}
      <span style={{ color: "#f0e6d0" }}>tide mode controller</span>, and only a human can open it.
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#0a0a0a",
        color: "#d8d8d8",
        padding: "0 16px",
        maxWidth: 1100,
        margin: "0 auto",
      }}
    >
      {children}
    </main>
  );
}

function Token({ children }: { children: React.ReactNode }) {
  return (
    <span style={{ fontFamily: "monospace", color: "#c8c0b0" }} translate="no">
      {children}
    </span>
  );
}

const link: React.CSSProperties = {
  color: "#d4a843",
  fontSize: 13,
  textDecoration: "none",
  minHeight: 44,
  display: "inline-flex",
  alignItems: "center",
};

const ghost: React.CSSProperties = {
  background: "transparent",
  border: "1px solid #2a2a2a",
  borderRadius: 6,
  color: "#8a8a8a",
  fontSize: 11,
  fontFamily: "monospace",
  padding: "3px 8px",
  cursor: "pointer",
  minHeight: 28,
};
