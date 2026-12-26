/**
 * What someone sees when there is no such universe, series or episode, and when
 * there is one they may not open: the same page, the same words, the same 404
 * (jgwill/Miadi#1264, V3).
 */

import Link from "next/link"
import { CircleSlash, LogIn, Orbit } from "lucide-react"
import { NOTHING_OPEN_TO_YOU } from "@/app/chronicle/lib/dsl"
import { PALETTE } from "@/app/chronicle/lib/theme"
import { Card } from "@/app/chronicle/components/Card"
import { readerIsSignedIn } from "@/lib/chronicle-audience"
import { signInHref } from "@/lib/community/return-path"
import { LINE, UniversePage } from "./components"

export default async function NothingOpenHere() {
  const signedIn = await readerIsSignedIn()
  const to = signedIn ? { href: "/universes", label: "The universes open to you", Icon: Orbit } : { href: signInHref("/universes"), label: "Sign in", Icon: LogIn }
  return (
    <UniversePage title="Universes">
      <Card title="Nothing here" icon={<CircleSlash size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />}>
        <p style={LINE}>{NOTHING_OPEN_TO_YOU}</p>
        <Link href={to.href} className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, marginTop: 8, paddingRight: 8, borderRadius: 8, fontSize: 13, color: PALETTE.accent, textDecoration: "none" }}>
          <to.Icon size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          {to.label}
        </Link>
      </Card>
    </UniversePage>
  )
}
