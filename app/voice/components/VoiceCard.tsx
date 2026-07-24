"use client";

// A single voice message: persona-colored glass card with audio, listened dot,
// collapse for long text, and pwd/SSH return-command copy.
import { useState } from "react";
import type { VoiceMessage } from "@miadi/voice";
import { personaView, relativeTime } from "./persona-style";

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
  config,
  onPlay,
  onCopy,
}: {
  message: VoiceMessage;
  personas: Record<string, { name?: string; symbol?: string }>;
  config: PortalConfig;
  onPlay: (id: string) => void;
  onCopy: (ok: boolean, label: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const p = personaView(message.persona, personas);
  const long = message.text.length > COLLAPSE_AT;
  const shown = !long || expanded ? message.text : message.text.slice(0, COLLAPSE_AT) + "…";

  const pwd = message.pwd || config.defaultPwd;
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
        <span
          className="h-2.5 w-2.5 rounded-full"
          title={message.listened ? "listened" : "unlistened"}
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
          className="mt-1 text-xs text-slate-400 underline-offset-2 hover:underline"
        >
          {expanded ? "show less" : "show more"}
        </button>
      )}

      {audioSrc ? (
        <audio
          className="mt-3 w-full"
          controls
          preload="none"
          src={audioSrc}
          onPlay={() => onPlay(message.id)}
        />
      ) : (
        <div className="mt-3 text-xs italic text-slate-500">no audio</div>
      )}

      <footer className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => doCopy(`cd ${pwd}`, "cd command")}
          className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
          disabled={!pwd}
          title={pwd ? `cd ${pwd}` : "no pwd"}
        >
          cd pwd
        </button>
        <button
          type="button"
          onClick={() =>
            doCopy(`ssh -t ${config.user}@${config.host} "cd ${pwd} && exec bash"`, "ssh command")
          }
          className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
          disabled={!config.host || !config.user || !pwd}
          title={
            config.host && config.user
              ? `ssh -t ${config.user}@${config.host}`
              : "ssh not configured"
          }
        >
          ssh
        </button>
      </footer>
    </article>
  );
}
