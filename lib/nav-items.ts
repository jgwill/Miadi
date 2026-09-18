/* The wheel, once. Three surfaces read from this list — the words in
 * components/section-nav.tsx, the icon cluster in components/nav/nav-tools.tsx,
 * and the mobile sheet — so a destination cannot gain a colour or an icon in
 * one and lose it in another.
 *
 * Direction colours come from @medicine-wheel/ui-components/tokens.css (the
 * --mw-* tokens); app/globals.css resolves them into --nav-accent so they hold
 * an edge on both the light and the dark ground.
 *
 * Importing lucide components here is plain TypeScript — they are values, not
 * JSX — so the list stays in one .ts file that any surface can read.
 */

import {
  Bird,
  BookOpen,
  Bot,
  Feather,
  Flame,
  Home,
  ScrollText,
  Search,
  Users,
  Volume2,
  type LucideIcon,
} from "lucide-react"

export interface NavItem {
  href: string
  label: string
  color: string
  Icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", color: "var(--mw-east)", Icon: Home }, // East — dawn / beginning
  { href: "/ceremony", label: "Ceremony", color: "var(--mw-south)", Icon: Flame }, // South — fire
  { href: "/circles", label: "Circles", color: "var(--mw-south)", Icon: Users }, // South — the people around the fire
  { href: "/chronicle", label: "Chronicle", color: "var(--mw-ring)", Icon: ScrollText }, // Ceremony gold
  { href: "/c", label: "Memory", color: "var(--mw-node-spirit)", Icon: Search }, // Spirit — remembering
  { href: "/pde", label: "Agents", color: "var(--mw-node-future)", Icon: Bot }, // Future — orchestration
  { href: "/articles", label: "Articles", color: "var(--mw-node-knowledge)", Icon: BookOpen }, // Knowledge
  { href: "/docs/mighty-eagle", label: "Docs", color: "var(--mw-north)", Icon: Bird }, // North — wisdom
]

/* Voice is a destination with no word in the bar's menu — the room is entered,
 * not navigated through. It still belongs on the map the sheet and the icon
 * cluster draw. West is the story direction it lives in. */
export const VOICE_ITEM: NavItem = {
  href: "/voice",
  label: "Voice",
  color: "var(--mw-west)",
  Icon: Volume2,
}

/* The story studio is a room like Voice: entered to work in, not navigated
 * through. West again — it is where a story is structured. */
export const STORY_STUDIO_ITEM: NavItem = {
  href: "/ncp",
  label: "Story Studio",
  color: "var(--mw-west)",
  Icon: Feather,
}

/** Everywhere you can go, for the surfaces that show the whole map at once. */
export const ALL_DESTINATIONS: NavItem[] = [...NAV_ITEMS, VOICE_ITEM, STORY_STUDIO_ITEM]

/* What the always-visible icon cluster carries: the six the old second bar
 * carried, in its order. A curated strip, not the full list — it shares the
 * bar with the brand and the disclosures at every width. */
const CLUSTER_HREFS = ["/", "/c", "/articles", "/chronicle", "/voice", "/docs/mighty-eagle"]

export const CLUSTER_ITEMS: NavItem[] = CLUSTER_HREFS.map(
  (href) => ALL_DESTINATIONS.find((item) => item.href === href)!,
)

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/"
  return pathname === href || pathname.startsWith(href + "/")
}
