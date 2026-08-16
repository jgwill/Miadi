/* The wheel, once. Two surfaces read from this list — the words in
 * components/section-nav.tsx and the icon cluster in components/nav/nav-tools.tsx
 * — so a destination cannot gain a colour in one and lose it in the other.
 *
 * Direction colours come from @medicine-wheel/ui-components/tokens.css (the
 * --mw-* tokens); app/globals.css resolves them into --nav-accent so they hold
 * an edge on both the light and the dark ground.
 */

export interface NavItem {
  href: string
  label: string
  color: string
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", color: "var(--mw-east)" }, // East — dawn / beginning
  { href: "/narrative-lattice", label: "Narrative", color: "var(--mw-west)" }, // West — story
  { href: "/ceremony", label: "Ceremony", color: "var(--mw-south)" }, // South — fire
  { href: "/chronicle", label: "Chronicle", color: "var(--mw-ring)" }, // Ceremony gold
  { href: "/c", label: "Memory", color: "var(--mw-node-spirit)" }, // Spirit — remembering
  { href: "/pde", label: "Agents", color: "var(--mw-node-future)" }, // Future — orchestration
  { href: "/articles", label: "Articles", color: "var(--mw-node-knowledge)" }, // Knowledge
  { href: "/docs/mighty-eagle", label: "Docs", color: "var(--mw-north)" }, // North — wisdom
]

/** Colour for a destination, so the icon and the word never disagree. */
export function navColor(href: string, fallback = "var(--mw-ring)"): string {
  return NAV_ITEMS.find((item) => item.href === href)?.color ?? fallback
}

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/"
  return pathname === href || pathname.startsWith(href + "/")
}
