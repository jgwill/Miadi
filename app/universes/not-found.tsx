/**
 * What someone sees when there is no such universe, series or episode, and when
 * there is one they may not open: the same page, the same words, the same 404
 * (jgwill/Miadi#1264, V3). Signing in brings a visitor back to the address they
 * asked for, in both cases.
 */

import Link from "next/link"
import { CircleSlash, LogIn, Orbit } from "lucide-react"
import { NOTHING_OPEN_TO_YOU } from "@/app/chronicle/lib/dsl"
import { PALETTE } from "@/app/chronicle/lib/theme"
import { Card } from "@/app/chronicle/components/Card"
import { readerIsSignedIn } from "@/lib/chronicle-audience"
import { ReturnLink } from "@/components/community/return-link"
import { LINE, UniversePage } from "./components"

const WAY = { display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, marginTop: 8, paddingRight: 8, borderRadius: 8, fontSize: 13, color: PALETTE.accent, textDecoration: "none" } as const

export default async function NothingOpenHere() {
  const signedIn = await readerIsSignedIn()
  return (
    <UniversePage title="Universes">
      <Card title="Nothing here" icon={<CircleSlash size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />}>
        <p style={LINE}>{NOTHING_OPEN_TO_YOU}</p>
        {signedIn ? (
          <Link href="/universes" className="miadi-press" style={WAY}>
            <Orbit size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
            The universes open to you
          </Link>
        ) : (
          <ReturnLink className="miadi-press" style={WAY}>
            <LogIn size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
            Sign in
          </ReturnLink>
        )}
      </Card>
    </UniversePage>
  )
}
