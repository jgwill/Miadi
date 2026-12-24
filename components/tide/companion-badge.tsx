"use client"

import { QrCode } from "lucide-react"
import { RunGlyph, RunningCompanionList, useRunningCompanions } from "@/components/companion/running-companions"
import { companionOfSessionName, sayRunState } from "@/lib/running-companion-words"
import { PopMenu } from "./pop-menu"

/**
 * The companion that runs in the selected session, in the inspector's bar (jgwill/Miadi#1197): what it does
 * now, and in its menu the phone page and the QR code, as the ceremony's page draws them. A pill only for a
 * companion's session, so a phone's one-line bar is unchanged for every other pane. The door answers a person
 * who may open a companion there; anyone else is drawn nothing. When the phone service stops answering, the
 * pill says that the state is not known instead of keeping the last one.
 */
export function CompanionBadge({ session }: { session: string | null }) {
  const running = useRunningCompanions(session && companionOfSessionName(session) ? { session } : null)
  const companion = running.companions.find((c) => c.session === session)
  if (!running.read || (!companion && running.answered)) return null
  const known = running.answered && companion ? companion : null
  const says = known ? `${sayRunState(known)}. Its phone page and QR code` : "What this companion does now is not known: its phone service does not answer"
  return (
    <PopMenu
      label={
        <span className="dark" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <RunGlyph state={known?.state ?? null} size={14} />
          {companion?.name ?? "Companion"}
          {/* Only on a wide screen: elsewhere the bar keeps the room for the session's name, which must not read as another episode's. */}
          {companion && <QrCode aria-hidden size={13} strokeWidth={1.9} className="hidden 2xl:block" style={{ flex: "0 0 auto" }} />}
        </span>
      }
      title={says}
      ariaLabel={says}
      buttonClassName={`tide-pill tide-inspector__tap${known && known.state !== "away" ? " is-set" : ""}`}
      align="end"
    >
      {() => (
        <div data-tide-companion={companion?.place ?? ""} style={{ width: 340, minWidth: "100%", maxWidth: "100%", fontFamily: "system-ui, sans-serif" }}>
          <RunningCompanionList running={{ ...running, companions: companion ? [companion] : [] }} named dark />
        </div>
      )}
    </PopMenu>
  )
}
