/** Where a session is in a ceremony, as its glyph: the same on the ceremony's page and in the session's own record (jgwill/Miadi#1124). */

import { Archive, CircleCheck, CircleDashed, CircleDot, CircleStop, Hand, type LucideIcon } from "lucide-react"
import type { SeatRun } from "@/lib/session-seat-words"

const GLYPH: Record<SeatRun, { glyph: LucideIcon; tone: string }> = {
  proposed: { glyph: CircleDashed, tone: "text-muted-foreground" },
  running: { glyph: CircleDot, tone: "text-emerald-700 dark:text-[#6cc28a]" },
  waiting: { glyph: Hand, tone: "text-amber-700 dark:text-[#d4a843]" },
  gone: { glyph: CircleStop, tone: "text-muted-foreground" },
  ended: { glyph: CircleStop, tone: "text-muted-foreground" },
  returned: { glyph: CircleCheck, tone: "text-muted-foreground" },
  closed: { glyph: Archive, tone: "text-muted-foreground" },
}

export function SeatGlyph({ run, size = 16 }: { run: SeatRun; size?: number }) {
  const { glyph: Glyph, tone } = GLYPH[run]
  return <Glyph aria-hidden size={size} strokeWidth={1.9} className={tone} style={{ flex: "0 0 auto" }} />
}
