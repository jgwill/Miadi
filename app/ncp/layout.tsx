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
//
// The portal's own bar keeps its controls and wears the room's light while the
// studio is open: in a light scheme it was a white band over a slate room. Its
// colours are CSS variables, so overriding them on the bar alone changes the
// bar and nothing else, and leaves with the route.
//
// The studio draws its own clear button in the beat search; the browser's
// native one beside it made two.
const ROOM_CSS = `
#main-content { overflow-x: clip; overflow-y: visible; }
nav[aria-label="Primary"] {
  color-scheme: dark;
  --background: 222.2 84% 4.9%;
  --foreground: 210 40% 98%;
  --card: 222.2 47.4% 8%;
  --card-foreground: 210 40% 98%;
  --popover: 222.2 47.4% 8%;
  --popover-foreground: 210 40% 98%;
  --primary: 210 40% 98%;
  --primary-foreground: 222.2 47.4% 11.2%;
  --secondary: 217.2 32.6% 17.5%;
  --secondary-foreground: 210 40% 98%;
  --muted: 217.2 32.6% 17.5%;
  --muted-foreground: 215 20.2% 65.1%;
  --accent: 217.2 32.6% 17.5%;
  --accent-foreground: 210 40% 98%;
  --border: 217.2 32.6% 17.5%;
  --input: 217.2 32.6% 17.5%;
  --ring: 234.5 89.5% 73.9%;
  color: hsl(var(--foreground));
}
#main-content input[type="search"]::-webkit-search-cancel-button { -webkit-appearance: none; appearance: none; }
`

export default function NcpLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style>{ROOM_CSS}</style>
      {children}
    </>
  )
}
