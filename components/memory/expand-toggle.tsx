"use client";

/**
 * The memory shown full screen, wherever it opens: the home sheet and drawer
 * widen to the whole window, a ceremony's card lays itself over the page.
 * jgwill/Miadi#1013
 */

import { useCallback, useEffect, useState, type RefObject } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Whether the memory is full screen. With `remember`, the choice is kept on
 * this browser for the next time it opens (the home sheet); without it, every
 * visit starts folded (a ceremony's card, which is on the page itself).
 */
export function useMemoryExpanded(remember?: string): [boolean, (v: boolean) => void] {
  const [expanded, set] = useState(false);
  useEffect(() => {
    if (!remember) return;
    try {
      set(window.localStorage.getItem(remember) === "1");
    } catch {
      /* no storage: start folded */
    }
  }, [remember]);
  const setExpanded = useCallback(
    (v: boolean) => {
      set(v);
      if (!remember) return;
      try {
        window.localStorage.setItem(remember, v ? "1" : "0");
      } catch {
        /* no storage: the choice lasts this visit */
      }
    },
    [remember],
  );
  return [expanded, setExpanded];
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/**
 * While `on`, the overlay in `frame` holds the keyboard: Tab cycles inside it,
 * Escape leaves full screen, from the reply box too, unless a one-line field
 * or a select used it (a rename box cancels on Escape), and the page under it
 * does not scroll.
 */
export function useOverlayWhile(on: boolean, leave: () => void, frame: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!on) return;
    const before = document.body.style.overflow;
    const opener = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      const root = frame.current;
      if (e.key === "Escape") {
        const t = e.target as HTMLElement | null;
        if (e.defaultPrevented || (t && t.matches("input, select"))) return;
        leave();
        return;
      }
      if (e.key !== "Tab" || !root) return;
      const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = root.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [on, leave, frame]);
}

export function ExpandToggle({ expanded, onToggle, className }: { expanded: boolean; onToggle: (v: boolean) => void; className?: string }) {
  const label = expanded ? "Leave full screen" : "Show the memory full screen";
  return (
    <button
      type="button"
      className={cn("miadi-press inline-flex size-[34px] shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground", className)}
      aria-label={label}
      title={label}
      onClick={() => onToggle(!expanded)}
    >
      {expanded ? <Minimize2 className="size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" /> : <Maximize2 className="size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />}
    </button>
  );
}
