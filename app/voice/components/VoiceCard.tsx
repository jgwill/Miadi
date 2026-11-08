"use client";

// A single voice message: persona-coloured glass card with audio, listened dot,
// collapse for long text, and the return address that lets a listener answer the
// agent that spoke. The return address is a component of its own — see
// `ReturnAddress.tsx`, which owns the whole question of whether there is anywhere
// to go and whether the address can be believed.
import { useState } from "react";
import type { VoiceMessage } from "@miadi/voice";
import { episodeOf } from "@miadi/voice-client";
import { personaView, relativeTime } from "./persona-style";
import ReturnAddress from "./ReturnAddress";

const COLLAPSE_AT = 140;

export interface PortalConfig {
  host: string;
  user: string;
  defaultPwd: string;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to legacy path */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export default function VoiceCard({
  message,
  personas,
  onPlay,
  onCopy,
}: {
  message: VoiceMessage;
  personas: Record<string, { name?: string; symbol?: string }>;
  /**
   * Kept in the contract because `VoicePortal` supplies it and `page.tsx` builds
   * it, but no longer read here. `defaultPwd` was the last global value this card
   * presented as if the speaker had named it — see the `pwd` note below.
   */
  config: PortalConfig;
  onPlay: (id: string) => void;
  onCopy: (ok: boolean, label: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const p = personaView(message.persona, personas);
  const long = message.text.length > COLLAPSE_AT;
  const shown = !long || expanded ? message.text : message.text.slice(0, COLLAPSE_AT) + "…";

  // No global fallback. `producer.ts:151` states the contract plainly — "pwd stays
  // undefined and the card disables its cd/ssh copy buttons" — and this card broke
  // it by substituting `config.defaultPwd`, offering the portal host's own
  // directory as though the speaker had named it. That is the same lie the ssh
  // chip told, one chip over: a global value wearing a per-message face. Absent
  // now means absent, and the button simply does not appear.
  const pwd = message.pwd || message.origin?.cwd || "";
  // The episode this voice belongs to, read through the ONE implementation of
  // the binding (`episodeOf`: episode_binding → metadata.episode → path).
  // When no binding resolves the chip is not rendered at all — never a
  // disabled state: "absence is the honest affordance"
  // (voice-episode-binding.spec.md § From a voice back to its episode).
  const episode = episodeOf(message).episode;
  const episodeNum = episode ? /-episode-(\d+)-/.exec(episode)?.[1] : undefined;
  const audioSrc =
    (message.metadata?.audio_url as string | undefined) ||
    (message.audio_file ? `/api/voice/audio/${message.audio_file}` : "");

  const doCopy = async (text: string, label: string) => {
    onCopy(await copyText(text), label);
  };

  return (
    <article
      className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 shadow-lg backdrop-blur-md"
      style={{ borderLeft: `4px solid ${p.color}` }}
    >
      <header className="mb-2 flex items-center gap-2">
        <span className="text-lg" aria-hidden style={{ color: p.color }}>
          {p.symbol}
        </span>
        <span className="font-semibold text-slate-100">{p.name}</span>
        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-300">
          {message.lang}
        </span>
        <span className="ml-auto text-xs text-slate-400">{relativeTime(message.timestamp)}</span>
        {/* Filled for unlistened, hollow ring for listened: the state is carried
            by shape as well as colour, and it now has an accessible name instead
            of hiding its meaning in a `title` no thumb can reach. */}
        <span
          role="img"
          aria-label={message.listened ? "Listened" : "Not listened yet"}
          title={message.listened ? "listened" : "unlistened"}
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{
            backgroundColor: message.listened ? "transparent" : p.color,
            border: message.listened ? "1px solid rgba(255,255,255,0.25)" : "none",
          }}
        />
      </header>

      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-200">
        {shown}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="-mx-1 inline-flex min-h-11 touch-manipulation items-center px-1 text-xs text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}

      {audioSrc ? (
        <audio
          className="mt-3 w-full"
          controls
          preload="none"
          src={audioSrc}
          aria-label={`Narration from ${p.name}`}
          onPlay={() => onPlay(message.id)}
        />
      ) : (
        <div className="mt-3 text-xs italic text-slate-400">No audio</div>
      )}

      <footer className="mt-3 flex flex-col gap-2">
        {episode ? (
          <a
            href={`/chronicle/${encodeURIComponent(episode)}`}
            title={episode}
            className="inline-flex min-h-11 max-w-full touch-manipulation items-center gap-1.5 self-start rounded-xl border border-white/10 bg-white/5 px-3 text-xs text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            <span aria-hidden>▤</span>
            <span className="min-w-0 truncate" translate="no">
              {episodeNum ? `episode ${episodeNum}` : episode}
            </span>
            <span aria-hidden>→</span>
          </a>
        ) : null}
        {/* The primary action, full width and thumb-sized, because this is the one
            thing William reaches for after hearing a message. Everything below it
            is for someone sitting at a keyboard. `p.color` is deliberately not
            passed: `voice-steer-trust-model-spec.md` §4 forbids rendering the
            persona as identity on an unattested message, and a control painted in
            the speaker's colour makes exactly that claim. */}
        <ReturnAddress origin={message.origin} messageId={message.id} personaName={p.name} />
        {pwd ? (
          <button
            type="button"
            onClick={() => doCopy(`cd ${pwd}`, "cd command")}
            className="inline-flex min-h-11 max-w-full touch-manipulation items-center gap-1.5 self-start rounded-xl border border-white/10 bg-white/5 px-3 text-xs text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            Copy
            {/* The path is on the button rather than in a tooltip, so what will
                land on the clipboard is readable before the tap. Truncated
                visually; the full value stays in the accessible name. */}
            <span className="min-w-0 truncate font-mono text-slate-300" translate="no">
              cd {pwd}
            </span>
          </button>
        ) : null}
      </footer>
    </article>
  );
}
