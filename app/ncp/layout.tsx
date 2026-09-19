import type { Viewport } from "next"

// `viewport-fit=cover` is what makes `env(safe-area-inset-bottom)` non-zero on
// an iPhone: without it the studio's bottom bar and sheets would have no idea
// where the home indicator is, and the last row of buttons would sit under it.
export const viewport: Viewport = {
  viewportFit: "cover",
}

// The portal's #main-content is `overflow-y: auto` (components/site-chrome.tsx)
// but never scrolls — the window does. An overflow other than visible still
// makes it the box every `position: sticky` descendant sticks to, so the
// studio's status bar scrolled away with the page. `clip` keeps sideways
// overflow clipped without creating a scroll container. Scoped to this layout:
// the rule exists only while an /ncp route is mounted.
const ROOM_CSS = `#main-content { overflow-x: clip; overflow-y: visible; }`

export default function NcpLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style>{ROOM_CSS}</style>
      {children}
    </>
  )
}
