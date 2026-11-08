"use client";

// The Listening Portal client. Loads the ledger, opens the SSE stream, tracks
// connection state, plays a chime + browser notification on new messages, and
// drives listened/mark-all acknowledgement. Full-height dark glass, mobile-safe.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { VoiceMessage } from "@miadi/voice";
import VoiceCard, { type PortalConfig } from "./VoiceCard";
import ToastLayer, { type Toast, type ToastKind } from "./ToastLayer";
import { personaView } from "./persona-style";

type PersonaMeta = Record<string, { name?: string; symbol?: string }>;


/** A turn of a dialogue whose joined track is the one a person plays (jgwill/Miadi#920). */
function isDialogueTurn(m: VoiceMessage): boolean {
  const d = m.metadata?.dialogue as { turn?: unknown; joined?: unknown } | undefined;
  return typeof d?.turn === "number" && d.joined !== true;
}

export default function VoicePortal({ config }: { config: PortalConfig }) {
  const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [personas, setPersonas] = useState<PersonaMeta>({});
  const [connected, setConnected] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toastSeq = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const connectedRef = useRef(false);

  const addToast = useCallback((kind: ToastKind, text: string, duration?: number) => {
    const id = `t${toastSeq.current++}`;
    setToasts((prev) => [...prev, { id, kind, text, duration }]);
  }, []);
  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const playChime = useCallback(() => {
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = audioCtxRef.current ?? (audioCtxRef.current = new AC());
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.36);
    } catch {
      /* audio blocked until user gesture — non-fatal */
    }
  }, []);

  // Initial load: ledger + persona metadata.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [mRes, aRes] = await Promise.all([
          fetch("/api/voice/messages", { cache: "no-store" }),
          fetch("/api/voice/agents", { cache: "no-store" }),
        ]);
        if (!alive) return;
        const m = (await mRes.json()) as { messages: VoiceMessage[] };
        const a = (await aRes.json()) as PersonaMeta;
        setMessages(Array.isArray(m.messages) ? m.messages : []);
        setPersonas(a ?? {});
      } catch {
        addToast("error", "Could not load messages");
      }
    })();
    return () => {
      alive = false;
    };
  }, [addToast]);

  // Notification permission — only if supported.
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  // SSE stream.
  useEffect(() => {
    const es = new EventSource("/api/voice/stream");

    const markConnected = () => {
      if (!connectedRef.current) {
        connectedRef.current = true;
        setConnected(true);
        addToast("connection", "Connected", 2500);
      }
    };

    es.addEventListener("hello", markConnected);
    es.onopen = markConnected;
    es.onerror = () => {
      if (connectedRef.current) {
        connectedRef.current = false;
        setConnected(false);
        addToast("error", "Disconnected — reconnecting…", 2500);
      }
    };
    es.addEventListener("new_message", (e: MessageEvent) => {
      try {
        const msg = JSON.parse(e.data) as VoiceMessage;
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [msg, ...prev]));
        // A dialogue's turns arrive one by one before its joined track; only the
        // joined track announces itself (jgwill/Miadi#920, review F8).
        if (isDialogueTurn(msg)) return;
        playChime();
        const p = personaView(msg.persona, {});
        addToast("info", `New message · ${msg.persona}`);
        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification(`Miadi Voice · ${msg.persona}`, {
              body: msg.text.slice(0, 120),
            });
          } catch {
            /* notification failed — non-fatal */
          }
        }
        void p;
      } catch {
        /* malformed event — ignore */
      }
    });

    return () => es.close();
  }, [addToast, playChime]);

  const markListened = useCallback(async (id: string) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, listened: true } : m)));
    try {
      await fetch(`/api/voice/messages/${id}/listened`, { method: "POST" });
    } catch {
      /* optimistic update stands; next reload reconciles */
    }
  }, []);

  const markAll = useCallback(async () => {
    setMessages((prev) => prev.map((m) => ({ ...m, listened: true })));
    try {
      const res = await fetch("/api/voice/messages/listen-all", { method: "POST" });
      const body = (await res.json()) as { marked?: number };
      addToast("success", `Marked ${body.marked ?? 0} listened`, 2500);
    } catch {
      addToast("error", "Mark-all failed");
    }
  }, [addToast]);

  const onCopy = useCallback(
    (ok: boolean, label: string) =>
      addToast(ok ? "success" : "error", ok ? `Copied ${label}` : `Copy failed`, 2000),
    [addToast],
  );

  const sorted = useMemo(
    () =>
      [...messages].sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    ),
    [messages],
  );
  const unlistened = useMemo(
    () => messages.filter((m) => !m.listened && !isDialogueTurn(m)).length,
    [messages],
  );

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-3 py-4 sm:px-4">
        <header className="mb-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-semibold tracking-tight">🔊 Miadi Voice</h1>
            <span
              className="flex items-center gap-1.5 text-xs text-slate-300"
              title={connected ? "connected" : "disconnected"}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${connected ? "bg-emerald-400" : "bg-rose-400"}`}
              />
              {connected ? "live" : "offline"}
            </span>
            <div className="ml-auto flex items-center gap-3 text-xs text-slate-300">
              <span>
                <strong className="text-slate-100">{unlistened}</strong> unlistened
              </span>
              <span className="text-slate-500">·</span>
              <span>{messages.length} total</span>
              <button
                type="button"
                onClick={markAll}
                disabled={unlistened === 0}
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200 enabled:hover:bg-white/10 disabled:opacity-40"
              >
                mark all
              </button>
            </div>
          </div>
        </header>

        <section className="flex flex-1 flex-col gap-3">
          {sorted.length === 0 ? (
            <div className="mt-16 text-center text-sm text-slate-500">
              No messages yet. Publish one to <code>/api/voice/publish</code>.
            </div>
          ) : (
            sorted.map((m) => (
              <VoiceCard
                key={m.id}
                message={m}
                personas={personas}
                config={config}
                onPlay={markListened}
                onCopy={onCopy}
              />
            ))
          )}
        </section>

        <footer className="mt-6 pb-2 text-center text-[11px] text-slate-600">
          Miadi Voice · Assembly-Voice absorbed · Edge-TTS
        </footer>
      </div>
      <ToastLayer toasts={toasts} onDismiss={dismissToast} />
    </main>
  );
}
