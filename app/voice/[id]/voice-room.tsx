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
import { episodeOf } from "@miadi/voice-client";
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
  metadata?: { audio_url?: string; voice?: string; [k: string]: unknown };
  /** The spec-ruled top-level binding (jgwill/Miadi#604); null when unbound.
   *  This local shape stays a structural subset — `episodeOf` accepts it via
   *  its `EpisodeSource` parameter, so the binding read has ONE implementation. */
  episode_binding?: { episode: string } | null;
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

/* Reply text is flattened before it is sent. A terminal submits a newline
 * itself, so one inside `message` defeats submit:false; the steer route also
 * flattens on its own (lib/tide-steer-message.ts). A textarea is the right place to compose
 * and the wrong thing to transmit verbatim, so paragraphs become " · " here and
 * the person is told, rather than being handed a 400 after writing. */
const CONTROL = /[\u0000-\u001F\u007F]/g;
const MAX_REPLY = 2000;

/* How much of the agent's screen is retained. One control cycles these rather
 * than a two-state "show 40 lines" toggle: 12 is a glance, 40 is a paragraph of
 * work, 120 is enough scrollback to read what the agent did while the phone was
 * in a pocket. The number is both the request to /api/tide/peek and the tail
 * kept client-side, so the two can never disagree. */
const LINE_STEPS = [12, 40, 120];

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
  // Wrapped by default, because a phone is narrow and losing the right-hand
  // half of a line silently is worse than a ragged edge. `raw` exists because
  // box-drawn agent UI is unreadable wrapped, and it scrolls sideways INSIDE
  // its own box — the page body never moves.
  const [screenWrap, setScreenWrap] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // The persona directory, so the room shows the right glyph and name. GET
  // /api/voice/agents is public: names and glyphs, no ledger content (#712).
  const [personas, setPersonas] = useState<Record<string, { name?: string; symbol?: string }>>({});
  const boxRef = useRef<HTMLTextAreaElement | null>(null);

  // Tail behaviour for the screen. `stickRef` is a ref, not state, because the
  // scroll handler fires on every frame of a flick and must not re-render;
  // `atBottom` is the same fact as state, updated only when it flips, because
  // the "latest" pill has to appear.
  const screenRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef(true);
  const [atBottom, setAtBottom] = useState(true);

  // How much of the layout viewport the software keyboard is covering. iOS
  // Safari does NOT shrink the layout viewport when the keyboard opens, so a
  // `position: fixed` bottom bar sits *behind* the keyboard — the composer
  // this whole room was built to keep reachable would be the one thing hidden.
  // visualViewport reports the real overlap; the composer is lifted by it.
  const [kbInset, setKbInset] = useState(0);

  const origin = message?.origin ?? null;
  const target = origin?.target;
  const steerable = origin?.reach === "steerable";
  const persona = personaView(message?.persona ?? "", personas);
  // The episode this voice belongs to, read through the single binding
  // implementation (episode_binding → metadata.episode → path). The chip below
  // renders only when this resolves; absence renders NOTHING — never a
  // disabled state (voice-episode-binding.spec.md: "absence is the honest
  // affordance").
  const episode = message ? episodeOf(message).episode : null;

  useEffect(() => {
    fetch("/api/voice/agents")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && typeof d === "object" && setPersonas(d))
      .catch(() => undefined);
  }, []);

  /* ── keep the composer above the keyboard ──────────────────────────── */
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const measure = () => {
      const overlap = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      // Safari's collapsing URL bar moves these numbers by a few dozen pixels
      // with no keyboard present. Anything under 80px is that, not a keyboard,
      // and lifting the bar for it would look like a twitch.
      setKbInset(overlap > 80 ? Math.round(overlap) : 0);
    };
    measure();
    vv.addEventListener("resize", measure);
    vv.addEventListener("scroll", measure);
    return () => {
      vv.removeEventListener("resize", measure);
      vv.removeEventListener("scroll", measure);
    };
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

  /* ── the screen.
   *
   * HISTORY, kept because the reversal only makes sense against it: this box
   * originally had NO inner scroller and `show more` grew the document. That
   * was a reaction to the cockpit bug in the header comment — an inner
   * scroller there is what buried the reply box behind 280px of overflow.
   *
   * The scroller is back, and it is safe now for a structural reason: it is on
   * the screen box alone, and the composer is `position: fixed`, outside this
   * subtree entirely. No amount of scrolling here can reach it. What growing
   * the document cost instead was the phone: 40 lines pushed the message, the
   * links and the whole room off-screen with no way back short of a long
   * thumb-drag. ── */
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
        // The session is half the address. Without it the read goes to
        // `default`, finds no such id, and the screen box says "reading…"
        // forever while the pane is alive and printing — which is exactly what
        // it did for a card published from another session on 2026-08-05.
        if (target.session) q.set("session", target.session);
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

  /* Classic tail: new output pins to the bottom, UNLESS the reader has scrolled
   * up to read something — then the view holds still and the "latest" pill
   * offers the way back. A poll that yanks the view every 10s while someone is
   * reading is the reason people stop trusting a live pane. */
  const onScreenScroll = useCallback(() => {
    const el = screenRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 28;
    stickRef.current = near;
    setAtBottom((was) => (was === near ? was : near));
  }, []);

  const toLatest = useCallback(() => {
    const el = screenRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    stickRef.current = true;
    setAtBottom(true);
  }, []);

  useEffect(() => {
    const el = screenRef.current;
    if (!el || !stickRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [screen, screenLines, screenWrap]);

  /* The composer grows with what is typed, up to the cap, so a three-line reply
   * is visible while it is written instead of scrolling inside a 44px slot. */
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [reply]);

  /* The green line is a receipt, not a state. The durable witness that a reply
   * landed is the screen itself, one peek later — so the receipt steps aside. */
  useEffect(() => {
    if (!sent) return;
    const t = setTimeout(() => setSent(null), 8000);
    return () => clearTimeout(t);
  }, [sent]);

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
  // Named so the button's look and its behaviour cannot drift apart: a control
  // that is dimmed but live, or live but dim, is the same lie in two directions.
  const sendDisabled = sending || (leaseOpen && (!flat || tooLong));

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
  // The hint must be the SAME call the button makes. It hardcoded
  // `multiplexer: "tmux"`, so for a herdr card the offered escape hatch was a
  // command that could never work — a second failure wearing the first one's
  // clothes, again. It now mirrors send() field for field.
  const sendCommand = pane
    ? `curl -s -X POST http://127.0.0.1:3335/api/tide/steer \\\n  -H 'content-type: application/json' \\\n  -H "authorization: Bearer \${MIADI_API_TOKEN_WRITER:?set it, or: source /a/src/Miadi/scripts/fn_tide.sh}" \\\n  -d '${JSON.stringify(
        {
          multiplexer: target?.multiplexer ?? "tmux",
          session: target?.session,
          pane,
          ...(target?.multiplexer === "herdr" && target.label ? { paneLabel: target.label } : {}),
          message: flat || "…",
        },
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
          gap: 8,
          padding: "2px 0",
          background: "#0a0a0a",
          borderBottom: "1px solid #1a1a1a",
        }}
      >
        <Link href="/voice" style={{ ...link, whiteSpace: "nowrap", minWidth: 44 }}>
          ← all
        </Link>
        <span
          style={{
            fontSize: 14,
            color: "#e8e8e8",
            minWidth: 0,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
          translate="no"
        >
          {persona.symbol} {persona.name}
        </span>
        <span
          style={{
            marginLeft: "auto",
            color: "#555",
            fontSize: 11,
            fontFamily: "monospace",
            whiteSpace: "nowrap",
          }}
        >
          {ago(message.timestamp)}
        </span>
      </div>

      {/* the address, verdict first — the grammar ReturnAddress established, and
          for the same reason: the word that qualifies everything goes in a fixed
          slot where it is readable in sunlight and by a screen reader. */}
      <div style={{ margin: "8px 0", fontSize: 11.5, lineHeight: 1.5, color: "#8a8a8a" }}>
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

      {/* the episode this voice was spoken into — present or absent, never disabled */}
      {episode && (
        <div style={{ margin: "0 0 8px" }}>
          <Link
            href={`/chronicle/${encodeURIComponent(episode)}`}
            style={{ ...link, gap: 6, fontSize: 12 }}
            title={episode}
          >
            <span aria-hidden>▤</span>
            <Token>{episode}</Token>
            <span aria-hidden>→</span>
          </Link>
        </div>
      )}

      {/* the audio he was listening to, replayable here */}
      {message.audio_file && (
        <audio
          controls
          preload="metadata"
          src={audioSrc}
          aria-label={`Narration from ${persona.name}`}
          style={{ width: "100%", marginBottom: 10, display: "block" }}
        />
      )}

      {/* the message, whole — this room holds one, so it does not collapse at 140 */}
      <div style={{ fontSize: 15, lineHeight: 1.6, color: "#d8d8d8", whiteSpace: "pre-wrap" }}>
        {shown}
      </div>
      {long && (
        <button
          onClick={() => setExpanded((e) => !e)}
          style={{ ...ghost, marginTop: 6 }}
          aria-expanded={expanded}
        >
          {expanded ? "show less" : "show all"}
        </button>
      )}

      {/* what the agent is doing — a scroller of its own, never the document's.
          The composer is fixed and outside this subtree, so the cockpit bug
          this box used to guard against cannot reach it from here. */}
      {canType && (
        <section style={{ marginTop: 14 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 4,
              minHeight: 44,
              fontSize: 11,
              fontFamily: "monospace",
              color: "#555",
            }}
          >
            {/* One truncating line instead of three wrapping spans: on a phone
                the address is orientation, not something to read twice. */}
            <span
              style={{
                flex: 1,
                minWidth: 0,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              SCREEN · {live?.session_name ?? target?.session} · {live?.command ?? "…"}
              {screenAt ? ` · ${ago(screenAt)}` : ""}
            </span>
            <button onClick={peek} style={ghost} aria-label="Refresh the screen" title="Refresh">
              ↺
            </button>
            <button
              onClick={() =>
                setScreenLines((n) => LINE_STEPS[(LINE_STEPS.indexOf(n) + 1) % LINE_STEPS.length])
              }
              style={ghost}
              aria-label={`Keeping ${screenLines} lines. Change`}
            >
              {screenLines} lines
            </button>
            <button
              onClick={() => setScreenWrap((w) => !w)}
              style={screenWrap ? { ...ghost, color: "#d4a843", borderColor: "#3a3426" } : ghost}
              aria-pressed={screenWrap}
              aria-label="Wrap long lines"
            >
              wrap
            </button>
          </div>
          <div style={{ position: "relative" }}>
            <div
              ref={screenRef}
              onScroll={onScreenScroll}
              // Focusable so the region is reachable and scrollable by keyboard,
              // but `aria-live="off"`: role=log implies polite announcements, and
              // a screen reader narrating a terminal every 10 seconds is unusable.
              tabIndex={0}
              role="log"
              aria-live="off"
              aria-label="Agent screen"
              style={{
                maxHeight: "min(46vh, 340px)",
                overflowY: "auto",
                // Sideways movement is contained HERE. Even in `raw` mode, where
                // a 100-column line is wider than any phone, the page body never
                // scrolls with it.
                overflowX: "auto",
                WebkitOverflowScrolling: "touch",
                overscrollBehavior: "contain",
                background: "#0f0f0f",
                border: "1px solid #1e1e1e",
                borderRadius: 8,
              }}
            >
              <pre
                style={{
                  margin: 0,
                  padding: "8px 10px",
                  fontSize: 11,
                  lineHeight: 1.5,
                  color: "#9a9a9a",
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                  whiteSpace: screenWrap ? "pre-wrap" : "pre",
                  wordBreak: screenWrap ? "break-word" : "normal",
                  minWidth: screenWrap ? undefined : "max-content",
                }}
              >
                {screen ?? (locked ? "locked — no credential for this screen" : "reading…")}
              </pre>
            </div>
            {!atBottom && (
              <button
                onClick={toLatest}
                style={{
                  position: "absolute",
                  right: 10,
                  bottom: 10,
                  minHeight: 34,
                  padding: "0 12px",
                  borderRadius: 999,
                  border: "1px solid #3a3426",
                  background: "#1d1a12",
                  color: "#e8dcc0",
                  fontSize: 11,
                  fontFamily: "monospace",
                  cursor: "pointer",
                  boxShadow: "0 2px 10px rgba(0,0,0,0.6)",
                  touchAction: "manipulation",
                }}
              >
                ↓ latest
              </button>
            )}
          </div>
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

      {/* The bottom margin is the fixed composer's footprint: lease strip +
          44px row + padding. It is what lets the last line of the room be read
          instead of sitting under the glass. */}
      <div
        style={{
          margin: "12px 0 calc(112px + env(safe-area-inset-bottom))",
          display: "flex",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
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

      {/* the composer — fixed, so nothing can hide or crush it. Lifted by the
          measured keyboard overlap, because on iOS "fixed to the bottom" means
          the bottom of the LAYOUT viewport, which the keyboard sits on top of.
          The safe-area inset is dropped while the keyboard is up: the home
          indicator is not there to avoid any more. */}
      {canType && (
        <div
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: 0,
            padding: kbInset
              ? "8px 16px 8px"
              : "8px 16px calc(8px + env(safe-area-inset-bottom))",
            transform: kbInset ? `translateY(-${kbInset}px)` : undefined,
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
                aria-label={`Reply to ${persona.name}`}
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
                  overflowY: "auto",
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
                disabled={sendDisabled}
                aria-busy={sending}
                style={{
                  minHeight: 44,
                  minWidth: 76,
                  padding: "0 16px",
                  borderRadius: 10,
                  border: "1px solid #3a3a3a",
                  background: leaseOpen ? "#2a2210" : "#1a1a1a",
                  color: leaseOpen ? "#f0e6d0" : "#b0b0b0",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: sendDisabled ? "default" : "pointer",
                  opacity: sendDisabled ? 0.55 : 1,
                  whiteSpace: "nowrap",
                  touchAction: "manipulation",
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
                {/* "Sending" rather than "…" for the same reason: the verb stays,
                    the state rides beside it. A bare ellipsis is the control
                    briefly becoming nothing again. */}
                {sending ? "Sending" : leaseOpen ? "Send" : copied ? "copied ✓" : "Send · locked"}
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
              <div
                role="status"
                style={{ marginTop: 4, fontSize: 11, color: "#4a9e5c", fontFamily: "monospace" }}
              >
                ✓ typed into {pane} — watch the screen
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
        padding: "0 14px",
        maxWidth: 1100,
        margin: "0 auto",
        // NOT `overflowX: hidden` — that makes this element a scroll container
        // and the sticky top bar would stop sticking to the viewport. Width is
        // contained at the source instead: the screen box scrolls inside its
        // own border, and long paths break rather than push (see Token).
      }}
    >
      {children}
    </main>
  );
}

function Token({ children }: { children: React.ReactNode }) {
  return (
    /* `anywhere` and not `break-word`: a cwd or a herdr label has no spaces to
     * break at, and one of them unbroken is wide enough to push a phone's whole
     * page sideways. */
    <span
      style={{ fontFamily: "monospace", color: "#c8c0b0", overflowWrap: "anywhere" }}
      translate="no"
    >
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
  touchAction: "manipulation",
};

/* Small by sight, forgiving by thumb. The chip is 34px so the SCREEN header
 * stays one compact line, and the row it sits in is 44px with the chips centred
 * — the slop above and below is part of the target. */
const ghost: React.CSSProperties = {
  background: "transparent",
  border: "1px solid #2a2a2a",
  borderRadius: 6,
  color: "#8a8a8a",
  fontSize: 11,
  fontFamily: "monospace",
  padding: "0 9px",
  cursor: "pointer",
  minHeight: 34,
  minWidth: 34,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  whiteSpace: "nowrap",
  lineHeight: 1,
  touchAction: "manipulation",
};
