"use client";

// Fixed top-right toast stack: connection / new-message / copy / error.
// Auto-dismiss by duration, manual dismiss on click.
import { useEffect } from "react";

export type ToastKind = "info" | "success" | "error" | "connection";

export interface Toast {
  id: string;
  kind: ToastKind;
  text: string;
  duration?: number;
}

const KIND_STYLE: Record<ToastKind, string> = {
  info: "border-sky-400/40 bg-sky-500/10 text-sky-100",
  success: "border-emerald-400/40 bg-emerald-500/10 text-emerald-100",
  error: "border-rose-400/40 bg-rose-500/10 text-rose-100",
  connection: "border-violet-400/40 bg-violet-500/10 text-violet-100",
};

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  useEffect(() => {
    const ms = toast.duration ?? 4000;
    const t = setTimeout(() => onDismiss(toast.id), ms);
    return () => clearTimeout(t);
  }, [toast, onDismiss]);

  return (
    <button
      type="button"
      onClick={() => onDismiss(toast.id)}
      className={`pointer-events-auto w-full rounded-xl border px-4 py-2.5 text-left text-sm shadow-lg backdrop-blur-md transition hover:brightness-110 ${KIND_STYLE[toast.kind]}`}
    >
      {toast.text}
    </button>
  );
}

export default function ToastLayer({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div className="pointer-events-none fixed right-3 top-3 z-50 flex w-[min(20rem,calc(100vw-1.5rem))] flex-col gap-2">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
