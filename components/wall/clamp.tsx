"use client";

/**
 * Long words folded on the wall: the first lines show, the rest opens with
 * "Show more". Nothing is cut when the text fits. The full text stays in the
 * page, so search and screen readers reach all of it.
 */

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

export function Clamp({ children, maxRem = 16 }: { children: ReactNode; maxRem?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [long, setLong] = useState(false);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setLong(el.scrollHeight > el.clientHeight + 4 || (open && el.scrollHeight > maxRem * 16 + 4));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, maxRem]);

  return (
    <div>
      <div ref={box} className="relative overflow-hidden" style={open ? undefined : { maxHeight: `${maxRem}rem` }}>
        {children}
        {long && !open && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-card to-transparent" />}
      </div>
      {long && (
        <button type="button" className="mt-1 min-h-9 text-sm font-medium text-foreground underline-offset-4 hover:underline" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}
