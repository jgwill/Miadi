"use client"

/**
 * The whole map below lg: the groups a person may reach, each destination as an icon and a word.
 * Two columns, because a phone reaches a 2×5 grid with its thumb where it scrolls a 1×10 list. It
 * opens over the page without moving it. Ref: jgwill/Miadi#318.
 */

import Link from "next/link"
import { CircleDashed, LoaderCircle, type LucideIcon } from "lucide-react"

import { ThemeToggle } from "@/components/theme-toggle"
import { ForgeStateMark } from "@/components/nav/forge-state"
import { useViewer } from "@/components/nav/viewer"
import type { NavGroup } from "@/lib/nav/model"

export function NavSheet({ groups, currentHref, onClose }: { groups: readonly NavGroup<LucideIcon>[]; currentHref: string | null; onClose: () => void }) {
  const { pending } = useViewer()
  return (
    <>
      <div aria-hidden="true" className="nav-sheet-scrim lg:hidden" onClick={onClose} />
      <div id="nav-sheet" className="nav-sheet lg:hidden">
        {/* A phone shows no title, so a menu that may be short says why here. */}
        {pending && (
          <p className="nav-sheet-note" role="status">
            {pending === "asking" ? (
              <LoaderCircle size={15} strokeWidth={1.9} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
            ) : (
              <CircleDashed size={15} strokeWidth={1.9} aria-hidden="true" />
            )}
            {pending === "asking" ? "Reading who you are. Your menus follow." : "Who you are cannot be read right now, so this shows only what is open to all."}
          </p>
        )}
        {groups.map((group) => (
          <div key={group.id} role="group" aria-label={group.label} className="nav-sheet-group">
            <p className="nav-panel-heading">{group.label}</p>
            {group.sections.map((section, index) => (
              <div key={section.label ?? index}>
                {section.label && <p className="nav-sheet-subheading">{section.label}</p>}
                <div className="grid grid-cols-2 gap-1">
                  {section.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={false}
                      onClick={onClose}
                      className="nav-sheet-row miadi-press"
                      aria-current={item.href === currentHref ? "page" : undefined}
                    >
                      <item.Icon size={17} strokeWidth={1.9} aria-hidden="true" className="nav-row-icon" />
                      <span className="nav-row-label min-w-0 truncate">{item.label}</span>
                      {item.live === "forge" && <ForgeStateMark />}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
        <div className="nav-sheet-group">
          <ThemeToggle withWord />
        </div>
      </div>
    </>
  )
}
