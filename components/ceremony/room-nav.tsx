"use client";

/**
 * The bar that moves a person through a circle or a ceremony (jgwill/Miadi#1061):
 * links out of the room (its circle, the ceremony before and after) at the left,
 * then an anchor for each part of the page. When the page scrolls it out of view
 * it pins itself to the top of the window. It watches its own place with an
 * IntersectionObserver rather than `position: sticky`, because the app's
 * `#main-content` is a scroll box that never scrolls, so sticky never engages
 * there. At 400 px the anchors keep their icon and lose their word, which stays
 * in `aria-label` and `title`.
 *
 * Props only, the icons passed in, so it can move to `@medicine-wheel/episode-ui`.
 */

import { useEffect, useRef, useState, type ComponentType, type CSSProperties } from "react";
import Link from "next/link";

type Icon = ComponentType<{ size?: number; strokeWidth?: number; "aria-hidden"?: boolean; style?: CSSProperties }>;

export interface RoomNavItem {
  /** `#members` for a part of this page, a path for another page. */
  href: string;
  label: string;
  icon: Icon;
  /** What `title` says when the label is short: "The ceremony before, 13 Nov, closed". */
  hint?: string;
  /** Only the icon, at every width. */
  iconOnly?: boolean;
}

export interface RoomNavProps {
  /** What the bar is, for a screen reader: "In this circle". */
  label: string;
  /** Links out of the room. */
  out?: readonly RoomNavItem[];
  /** Anchors to the parts of the page. */
  parts: readonly RoomNavItem[];
  /** The page column's width class, so the pinned bar lines up with the cards. */
  width?: string;
}

const ICON = { flex: "0 0 auto" } as const;

function Item({ item }: { item: RoomNavItem }) {
  const Glyph = item.icon;
  const className = "miadi-press inline-flex h-[34px] min-w-[34px] shrink-0 items-center justify-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground hover:text-foreground";
  const body = (
    <>
      <Glyph aria-hidden size={16} strokeWidth={1.9} style={ICON} />
      {!item.iconOnly && <span className="hidden sm:inline">{item.label}</span>}
    </>
  );
  const common = { className, "aria-label": item.hint ?? item.label, title: item.hint ?? item.label };
  return item.href.startsWith("#") ? <a href={item.href} {...common}>{body}</a> : <Link href={item.href} {...common}>{body}</Link>;
}

export function RoomNav({ label, out = [], parts, width = "max-w-4xl" }: RoomNavProps) {
  const mark = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const [pinned, setPinned] = useState(false);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const el = mark.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => {
      // Pinned once the place the bar holds has gone above the top of the window.
      const above = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      if (above && bar.current) setHeight(bar.current.offsetHeight);
      setPinned(above);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const row = (
    <div className="flex items-center gap-0.5 overflow-x-auto [scrollbar-width:none]">
      {out.map((item) => <Item key={item.href} item={item} />)}
      {out.length > 0 && parts.length > 0 && <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border" />}
      {parts.map((item) => <Item key={item.href} item={item} />)}
    </div>
  );

  return (
    <div>
      <div ref={mark} aria-hidden className="h-px" />
      <div style={pinned ? { height } : undefined}>
        <nav
          ref={bar}
          aria-label={label}
          className={pinned ? "fixed inset-x-0 top-0 z-30 border-b bg-background/95 py-1 backdrop-blur-md" : "border-b py-1"}
        >
          {pinned ? <div className={`mx-auto ${width} px-4`}>{row}</div> : row}
        </nav>
      </div>
    </div>
  );
}
