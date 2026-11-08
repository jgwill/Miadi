"use client";

/**
 * The return address a voice message carries, rendered at the weight it deserves.
 *
 * William's ask, in his own words: *"I was expecting a button that when I listened
 * to this audio, I'm capable of communicating with you through the cockpit."* He
 * hears these on a phone, one-handed, outdoors, walking. So this file answers one
 * question per message — **is there somewhere to go, and do I believe the address?**
 * — and answers it on the glass. Never in a `title`: a thumb cannot hover, so
 * anything living only in a tooltip does not exist for the person this is for.
 *
 * ── THREE REGISTERS, SEPARATED BY SHAPE RATHER THAN BY COLOUR ─────────────────
 *
 * 1. `reach: "steerable"` → a thumb-sized link with the address printed on its
 *    face. The only tappable thing this file ever renders.
 * 2. The other four reaches → plain text behind a hollow dot. No border, no fill,
 *    nothing button-shaped, because there is nothing to press. Each reason is
 *    spelled out with the real host and user names inside the sentence.
 * 3. No origin at all → nothing.
 *
 * Register 3 departs from `voice-steer-back-flow-spec.md` §5.1, which asks for an
 * origin line on every card including `no reply address — this publisher did not
 * declare one`. That fact is true, but it is a fact about the *corpus*: 58 of the
 * 63 messages in the live ledger have no origin, so the line would repeat under
 * nineteen cards out of twenty and give every card a footer. The one card that can
 * be answered then has to be found by reading rather than seen at a glance, which
 * is the opposite of what a walking thumb needs. A corpus fact belongs in the
 * portal header once — "5 of 63 carry a reply address" — not under each message
 * fifty-eight times. Absence of the control is the honest signal; a control's
 * presence is what carries meaning.
 *
 * Register 2 also departs from that spec's *disabled chip with the reason as its
 * `title`*. On a phone that is doubly unreachable: no hover, and a `disabled`
 * control cannot take focus, so neither a thumb nor a screen reader ever gets the
 * reason. Text has none of those failure modes.
 *
 * ── WHY THE CONTROL IS ACHROMATIC, AND NAMES NO PERSONA ───────────────────────
 *
 * `voice-steer-trust-model-spec.md` §4 is binding here: *"persona must not be
 * rendered as identity. On a message with `origin_verified: false` the surface
 * must not imply a speaker at all."* Any writer token can publish as any of the
 * twelve real personas — `isKnownPersona` rejects invented names, not
 * impersonation — so the persona names the voice that was requested, never who
 * requested it.
 *
 * That rules out two shapes that look obvious and are wrong:
 *  · `talk to this agent` / `Steer Aureon` — asserts a speaker the server has not
 *    confirmed, so the interface becomes the forgery's corroborating witness.
 *  · the persona's colour on the control — the same claim, made in paint. This
 *    component therefore takes `personaName` and no colour at all, so the
 *    constraint is enforced by the props rather than by remembering it.
 *
 * The label names the **destination**, in monospace, because a machine handle set
 * in mono cannot be misread as a person's name. Achromatic is also the only
 * non-colliding option left: the persona palette already spends amber, violet,
 * emerald, pink, cyan, blue, rose and teal, and the toasts spend sky. The retired
 * emerald chip collided with Aureon's own identity hue while reading as
 * "success — go."
 *
 * ── HOW "UNVERIFIED" IS MADE LEGIBLE ─────────────────────────────────────────
 *
 * `attested` is `"self-declared"` for every message published today: nothing
 * confirms that a token holder occupies the pane it names, so a listener who
 * trusts it aims their own deliberate keystrokes at a stranger's terminal. A
 * warning badge would fire on 100% of steerable cards and be furniture by
 * tomorrow — a caveat that never varies carries no information.
 *
 * *(2026-08-05: the publish route now probes the live multiplexer and refuses an
 * address that is not in it, so `attested` DOES vary — but it proves the pane
 * exists, not who occupies it. The verdict therefore has three values, not two:
 * `unverified`, `pane live`, and `verified` — the last still unspent, waiting on
 * an occupancy check. `occupantId` is recorded on every origin and compared by
 * nothing.)*
 *
 * So the **first word of the address line is the verdict**: `unverified` when
 * nothing was checked, `pane live` when the portal found the pane, `verified`
 * once occupancy itself can be stamped. Fixed slot, plain
 * lowercase, one step brighter than the address it qualifies. One word, same place
 * every time — no legend to remember, no glyph to decode, and it reads identically
 * to a thumb in the sun and to a screen reader. The second carrier is grammar:
 * the address is introduced by `claims`, so the sentence cannot be read as an
 * assertion by the portal.
 *
 * Printing the whole address on the card leaks nothing new: `/api/voice/messages`
 * is deliberately open (`scripts/verify-api-gate.sh:68`) and already returns every
 * origin block to anonymous readers.
 */

import { originTarget, type VoiceOrigin } from "@/packages/voice/src/origin";

/**
 * Imported from the module rather than the `@miadi/voice` barrel on purpose: the
 * barrel re-exports `producer`/`ledger`/`audio-store`, which reach for `node:fs`
 * and `node:os` and cannot enter a browser bundle. `origin.ts` has no imports at
 * all, so it is client-safe by construction. The tidier fix is a `"./origin"`
 * subpath in `packages/voice/package.json` plus a `tsconfig` path — both config
 * files, both outside this lane's scope.
 *
 * What is deliberately NOT done here: re-deriving the address. `originTarget()`
 * already decides that a herdr `label` beats a perishable pane id, and reports
 * whether the result is durable. Re-implementing that judgement in the view is
 * exactly how the `ssh` chip came to disagree with `pwd` for months.
 */

/**
 * One line of dim metadata: under the action, or standing alone as a reason.
 * `text-xs` rather than a smaller invented size — it is the size the rest of this
 * card already uses for secondary text, and 12px is the floor for something read
 * at arm's length in daylight.
 */
function Quiet({ children }: { children: React.ReactNode }) {
  return <span className="block text-xs leading-snug text-slate-400">{children}</span>;
}

/** A machine name, path or id. Never translated, never mistaken for prose. */
function Token({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono text-slate-300" translate="no">
      {children}
    </span>
  );
}

/**
 * Why there is nothing to tap. Text only — no chip, no fill, no border — because
 * dressing a dead end as a button is the failure this whole feature exists to
 * undo. The facts are in the sentence, not in a tooltip.
 */
function NoRouteNote({ origin }: { origin: VoiceOrigin }) {
  const agent = origin.target.multiplexer === "none" ? origin.target.agent : undefined;
  const mux = origin.muxUser ?? origin.user;

  let reason: React.ReactNode;
  switch (origin.reach) {
    case "other-host":
      reason = (
        <>
          Published on <Token>{origin.host}</Token>. This portal reaches only{" "}
          <Token>{origin.serverHost}</Token>.
        </>
      );
      break;
    case "other-user":
      reason = (
        <>
          Published in <Token>{mux}</Token>&rsquo;s terminal. This portal runs as{" "}
          <Token>{origin.serverUser}</Token>, and terminal sockets are private to one user.
        </>
      );
      break;
    case "not-multiplexed":
      reason = agent ? (
        <>
          Published by <Token>{agent}</Token>, which has no terminal to answer in.
        </>
      ) : (
        <>Published outside a terminal. There is nothing to answer in.</>
      );
      break;
    default:
      reason = <>The return address arrived incomplete, so none was built.</>;
  }

  return (
    <p className="flex items-start gap-2 text-xs leading-snug text-slate-400">
      {/* Echoes the card's own "listened" ring: a hollow dot reads as nothing-here
          and costs no glyph coverage on a phone font. Decorative — the sentence
          carries the whole meaning. */}
      <span
        aria-hidden
        className="mt-[0.3rem] h-1.5 w-1.5 shrink-0 rounded-full border border-slate-500"
      />
      <span className="min-w-0">{reason}</span>
    </p>
  );
}

export default function ReturnAddress({
  origin,
  messageId,
  personaName,
}: {
  origin?: VoiceOrigin;
  messageId: string;
  /** Used once, to *deny* that the pane belongs to this voice. Never as identity. */
  personaName: string;
}) {
  // Nothing was claimed, so nothing is said. See register 3 above.
  if (!origin) return null;

  // Non-null exactly when `reach === "steerable"` — a verdict the server made, so
  // this component never has to guess whether there is anywhere to go.
  const addr = originTarget(origin);
  if (!addr) return <NoRouteNote origin={origin} />;

  const params = new URLSearchParams();
  params.set("mux", addr.multiplexer);
  // Carried for both multiplexers: herdr pane ids are session-scoped, and a link
  // without the session resolves against whichever session the CLI defaults to.
  const session = addr.multiplexer === "tmux" ? addr.value : addr.session;
  if (session) params.set("session", session);
  if (addr.pane) params.set("pane", addr.pane);
  if (addr.key === "label") params.set("label", addr.value);
  params.set("from", messageId);

  // `user` is who the publishing process runs as; `muxUser` owns the multiplexer
  // the keystrokes enter. `origin.ts` keeps them apart because a pane inside mia's
  // herdr can host a shell logged in as jgi — conflating them is how text reaches
  // a stranger's terminal while every field looks correct. Printed separately
  // whenever they disagree.
  const split = Boolean(origin.muxUser && origin.muxUser !== origin.user);
  // THREE STATES, NOT TWO (2026-08-05). The publish route now probes the live
  // multiplexer and refuses an address that is not in it, so a card that exists
  // has had its pane SEEN. That is a real fact and the verdict must say so —
  // but it is not the same fact as "this persona is the one sitting in it".
  // Nothing checks occupancy yet; `occupantId` is recorded and never compared.
  //
  // So `verified` stays unspent, reserved for the day occupancy is proven, and
  // the middle state gets its own words. Collapsing it into `verified` would
  // repeat the exact error this probe was built to end — a card asserting more
  // than anyone checked — only in the flattering direction.
  const paneSeen = origin.attested === "server" || origin.verification?.state === "live";
  const verified = false; // reserved: no occupancy attestation exists yet
  const verdict = verified ? "verified" : paneSeen ? "pane live" : "unverified";

  return (
    <div className="flex flex-col gap-1">
      <a
        // The message's own room, not the operator cockpit. William tapped this
        // control on 2026-07-30, arrived in /tide, and could not answer: that
        // page switches to two equal columns the moment a pane is selected, on
        // every viewport, so the reply box was ~115px wide behind a 280px inner
        // scroller. The cockpit is still one link away, from inside the room,
        // for the operator work it is actually good at.
        href={`/voice/${messageId}`}
        // A plain anchor rather than <Link>: this is a deliberate departure to a
        // heavy cockpit page that boots its own live data, and Cmd/middle-click
        // keep working. Prefetching it from every card would be expensive polish.
        className="group flex min-h-11 w-full touch-manipulation items-center gap-3 rounded-xl border border-white/25 bg-white/10 px-3 py-2 transition hover:border-white/40 hover:bg-white/[0.16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 active:bg-white/20"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-100">
            Steer{" "}
            <span className="font-mono" translate="no">
              {addr.value}
            </span>
          </span>
          <Quiet>
            <span className="font-medium text-slate-300">{verdict}</span>
            {" · claims "}
            <Token>
              {origin.user}@{origin.host}
            </Token>
            {split ? (
              <>
                {" in "}
                <Token>{origin.muxUser}</Token>
                &rsquo;s {addr.multiplexer}
              </>
            ) : (
              <> · {addr.multiplexer}</>
            )}
          </Quiet>
          {addr.durable ? null : (
            // 21 of 31 herdr panes on this host carry no label, so this is the
            // common path rather than the exotic one. A caveat, not a failure:
            // the link works right now. The real fix is `herdr pane rename`, and
            // it belongs to whoever spawned the lane.
            <Quiet>unlabelled pane — this address expires when herdr restarts</Quiet>
          )}
        </span>
        <span
          aria-hidden
          className="shrink-0 text-lg text-slate-300 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
        >
          &rarr;
        </span>
      </a>
      {/* `unverified` above is the scannable verdict; this is the behaviour that
          verdict asks for, and the one place the persona is named — to deny the
          claim, never to assert it. Redundant on purpose and only here: the cost
          of misreading this field is text landing in a stranger's terminal, and
          the cockpit this link opens auto-peeks 40 live screen lines, so "read the
          screen" is an instruction with a surface already waiting to satisfy it. */}
      {verified ? null : paneSeen ? (
        <Quiet>
          The portal found this pane. Nothing has confirmed {personaName} is the one in it —
          read the screen before you send.
        </Quiet>
      ) : (
        <Quiet>
          Nothing has confirmed this pane is {personaName}&rsquo;s. Read the screen before you
          send.
        </Quiet>
      )}
    </div>
  );
}
