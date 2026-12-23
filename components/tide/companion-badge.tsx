"use client"

import { CircleDashed, CircleDot, LoaderCircle, Moon } from "lucide-react"
import { RunningCompanionCard, useRunningCompanions } from "@/components/companion/running-companions"
import { companionOfSessionName, isChanging, sayRunState } from "@/lib/running-companion-words"
import { PopMenu } from "./pop-menu"

/**
 * The companion that runs in the selected session, in the inspector's bar (jgwill/Miadi#1197): what it does
 * now, and in its menu the phone page and the QR code, as the ceremony's page draws them. A pill only for a
 * companion's session, so a phone's one-line bar is unchanged for every other pane. The door answers a person
 * who may open a companion there; anyone else is drawn nothing.
 */
export function CompanionBadge({ session }: { session: string | null }) {
  const running = useRunningCompanions(session && companionOfSessionName(session) ? { session } : null)
  const companion = running.companions.find((c) => c.session === session)
  if (!companion) return null
  const Glyph = isChanging(companion.state) ? CircleDashed : companion.state === "answering" ? LoaderCircle : companion.state === "away" ? Moon : CircleDot
  const says = sayRunState(companion)
  return (
    <PopMenu
      label={
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <Glyph size={14} strokeWidth={2} aria-hidden style={{ color: companion.state === "away" ? undefined : isChanging(companion.state) ? "#d4a843" : "#6cc28a", flex: "0 0 auto" }} />
          {companion.name}
        </span>
      }
      title={`${says}. Its phone page and QR code`}
      ariaLabel={`${says}. Its phone page and QR code`}
      buttonClassName={`tide-pill tide-inspector__tap${companion.state === "away" ? "" : " is-set"}`}
      align="end"
    >
      {() => (
        <div className="dark" data-tide-companion={companion.place} style={{ width: 340, maxWidth: "100%", fontFamily: "system-ui, sans-serif" }}>
          <RunningCompanionCard companion={companion} named />
        </div>
      )}
    </PopMenu>
  )
}
