/**
 * Every place the Miadi site offers, once, grouped by what a person comes to do. The bar, the desk
 * menus and the phone sheet all draw this list, so a destination cannot exist in one and not the
 * others. To add a page: add a line here with the `need` its door asks; `site-map.test.ts` fails
 * when a line has no page or disagrees with its door. Ref: jgwill/Miadi#318.
 */

import {
  Activity,
  BookOpen,
  ClipboardCheck,
  Coins,
  Compass,
  Database,
  Factory,
  Feather,
  FileClock,
  FileSearch,
  FileText,
  FolderOpen,
  FolderTree,
  GitFork,
  GraduationCap,
  Hammer,
  Landmark,
  Library,
  MessageCircleQuestion,
  MonitorPlay,
  Newspaper,
  Orbit,
  Power,
  Radio,
  Route,
  ScanSearch,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Split,
  SquareTerminal,
  Target,
  Users,
  UsersRound,
  Volume2,
  type LucideIcon,
} from "lucide-react"
import type { NavMap, NavNeed } from "./model"

/** The studio opens to a token that reads the API and to each of its own permissions (`app/ncp/lib/reach-rule.ts`). */
const STUDIO_NEED: readonly NavNeed[] = [
  "reader",
  { permission: "ncp_read" },
  { permission: "ncp_write" },
  { permission: "ncp_agent" },
  { permission: "ncp_comment" },
  { permission: "ncp_developmental_feedback" },
]

export const SITE_MAP: NavMap<LucideIcon> = [
  {
    id: "community",
    label: "Community",
    Icon: Users,
    sections: [
      {
        items: [
          { href: "/circles", label: "Circles", description: "Who sits together, and the circles open to all", Icon: Orbit },
          { href: "/ceremony", label: "Ceremonies", description: "The ceremonies of your circles", Icon: Compass, need: "signed-in" },
          { href: "/forge", label: "Forge", description: "The open thread by the fire", Icon: Hammer, live: "forge" },
        ],
      },
    ],
  },
  {
    id: "stories",
    label: "Stories",
    Icon: Library,
    sections: [
      {
        items: [
          { href: "/chronicle", label: "Chronicle", description: "The factory's memory, episode by episode", Icon: ScrollText },
          { href: "/ncp", label: "Story Studio", description: "Story structure, held apart from the telling", Icon: Feather, need: STUDIO_NEED },
        ],
      },
    ],
  },
  {
    id: "learn",
    label: "Learn",
    Icon: BookOpen,
    sections: [
      {
        items: [
          { href: "/docs", label: "Docs", description: "How the factory works and how to use it", Icon: FileText },
          { href: "/teachings", label: "Teachings", description: "How the factory works, taught by Miette", Icon: GraduationCap, need: "signed-in" },
          { href: "/foundations", label: "Foundations", description: "The research packets the work stands on", Icon: Landmark },
          { href: "/articles", label: "Articles", description: "Narrative-technical research, by direction", Icon: Newspaper },
          { href: "/research", label: "My Research", description: "Your reports, and what waits for approval", Icon: FileSearch, need: "person" },
          { href: "/inquiries", label: "Inquiries", description: "Every inquiry you may read, opened by its id", Icon: MessageCircleQuestion, need: "person" },
        ],
      },
    ],
  },
  {
    id: "factory",
    label: "Factory",
    Icon: Factory,
    sections: [
      {
        label: "In flight",
        items: [
          { href: "/missions", label: "Missions", description: "Every mission and the sessions doing it", Icon: Target, need: "reader" },
          { href: "/plans", label: "Plans", description: "What an agent proposes, Miette's reading, your answer", Icon: ClipboardCheck, need: "admin" },
          { href: "/reviews", label: "Reviews", description: "Each review, its versions and decisions", Icon: MonitorPlay, need: { permission: "read_public_api" } },
          { href: "/tide", label: "Tide cockpit", description: "Agents in their panes, steered live", Icon: SquareTerminal, need: "admin" },
          { href: "/pde", label: "Decompositions", description: "Prompts broken into plans", Icon: Split, need: "admin" },
          { href: "/voice", label: "Voice", description: "Agents speak, you listen and answer", Icon: Volume2, need: "admin" },
        ],
      },
      {
        label: "Structural tension",
        items: [
          { href: "/stc-steering", label: "Steering", description: "Send a mention into a live agent session", Icon: Route, need: "admin" },
          { href: "/stc-monitor", label: "Monitor", description: "Charts across the workspaces", Icon: Activity, need: "admin" },
          { href: "/stc-config", label: "Workspaces", description: "Which workspace each repository steers", Icon: FolderTree, need: "admin" },
        ],
      },
      {
        label: "Inspect",
        items: [
          { href: "/repositories", label: "Repositories", description: "Where each lives and what it touches", Icon: GitFork, need: "reader" },
          // The door lets any person in. The menu offers it to those who read the API: host keys are an operator's tool.
          { href: "/c", label: "Key browser", description: "This host's keys, browsed by cluster", Icon: Database, need: "reader" },
          { href: "/chronicle/uncommitted", label: "Uncommitted files", description: "What the chronicle holds that no commit has", Icon: FileClock, need: "reader" },
          { href: "/token-usage", label: "Token usage", description: "What the agent sessions spent", Icon: Coins, need: "reader" },
          { href: "/live-story-monitor", label: "Story monitor", description: "This host's development work, narrated", Icon: Radio, need: "admin" },
        ],
      },
    ],
  },
  {
    id: "admin",
    label: "Admin",
    Icon: ShieldCheck,
    sections: [
      {
        label: "Access and settings",
        items: [
          { href: "/admin", label: "People and circles", description: "Who holds what: roles, tokens, proposals", Icon: UsersRound, need: "admin" },
          { href: "/c/admin", label: "Agent config", description: "Personas, capabilities and modes", Icon: SlidersHorizontal, need: "admin" },
          { href: "/view-roots", label: "View roots", description: "What the /v viewer may show", Icon: FolderOpen, need: "admin" },
          { href: "/admin/forge-toggle", label: "Forge toggle", description: "Light or bank the fire in the forge", Icon: Power, need: "admin" },
        ],
      },
      {
        label: "Tools",
        items: [
          { href: "/admin/scan", label: "Key scanner", description: "Search Redis keys by pattern", Icon: ScanSearch, need: "admin" },
        ],
      },
    ],
  },
]
