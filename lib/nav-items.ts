/* The wheel, once. Three surfaces read from this list — the words in
 * components/section-nav.tsx, the icon cluster in components/nav/nav-tools.tsx,
 * and the mobile sheet — so a destination cannot gain a colour or an icon in
 * one and lose it in another. Each surface picks its own subset by href.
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
  Target,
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

const WHEEL_ITEMS: NavItem[] = [
  { href: "/", label: "Home", color: "var(--mw-east)", Icon: Home }, // East — dawn / beginning
  { href: "/ceremony", label: "Ceremony", color: "var(--mw-south)", Icon: Flame }, // South — fire
  { href: "/circles", label: "Circles", color: "var(--mw-south)", Icon: Users }, // South — the people around the fire
  { href: "/chronicle", label: "Chronicle", color: "var(--mw-ring)", Icon: ScrollText }, // Ceremony gold
  { href: "/c", label: "Memory", color: "var(--mw-node-spirit)", Icon: Search }, // Spirit — remembering
  { href: "/pde", label: "Agents", color: "var(--mw-node-future)", Icon: Bot }, // Future — orchestration
  { href: "/articles", label: "Articles", color: "var(--mw-node-knowledge)", Icon: BookOpen }, // Knowledge
  { href: "/docs", label: "Docs", color: "var(--mw-north)", Icon: Bird }, // North — wisdom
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

/* Missions are the factory's work in flight, from miadi-run and SwarmClaw, across episodes
 * (jgwill/Miadi#868). A page reached from the map and from each episode's Missions card, not
 * from the bar. Future, like Agents: orchestration. */
export const MISSIONS_ITEM: NavItem = {
  href: "/missions",
  label: "Missions",
  color: "var(--mw-node-future)",
  Icon: Target,
}

/** Everywhere you can go, for the surfaces that show the whole map at once. */
export const ALL_DESTINATIONS: NavItem[] = [...WHEEL_ITEMS, VOICE_ITEM, STORY_STUDIO_ITEM, MISSIONS_ITEM]

const pick = (hrefs: string[]): NavItem[] =>
  hrefs.map((href) => ALL_DESTINATIONS.find((item) => item.href === href)!)

/* What the always-visible icon cluster carries: the six the old second bar
 * carried, in its order, then the story studio beside voice — the other room,
 * which had no way in from the bar above the phone sheet. A curated strip, not
 * the full list — it shares the bar with the brand and the disclosures at
 * every width. */
export const CLUSTER_ITEMS: NavItem[] = pick([
  "/",
  "/c",
  "/articles",
  "/chronicle",
  "/voice",
  "/ncp",
  "/docs",
])

/* The words in the bar, shown from xl. 2026-09-19: Chronicle, Memory and Docs
 * left the words — the cluster already carries them as icons, and the line
 * needed the room for the search field and the icons behind the fade. Ceremony,
 * Circles and Agents have no icon in the cluster, so their words stay. */
export const NAV_ITEMS: NavItem[] = pick(["/", "/ceremony", "/circles", "/pde", "/articles"])

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/"
  return pathname === href || pathname.startsWith(href + "/")
}
