import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowLeft, ArrowUpRight, CircleSlash, FilePen, FilePlus2, Info } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { currentIdentity } from "@/lib/session"
import { findRegistration, globalRights, isRegistrant, landingMode } from "@/lib/screenwalk-registry"
import { entryOf } from "@/packages/episodic-memory-schema/src/screenwalk-registration"
import { BODY, ICON, RegistryShell, ROW, ROW_CLASS, SOUTH_INK } from "../components"
import { EntryForm } from "./entry-form"

export const metadata: Metadata = { title: pageTitle("Register a screenwalk") }
export const dynamic = "force-dynamic"

/**
 * The registry's entry page (Guillaume's brief of 2026-11-22 evening, D8): a person holding screenwalk_steward enters a
 * registration. The form sends it to the create operation agents call, so both doors share one validation and one
 * store. jgwill/Miadi#1016.
 *
 * The same page amends a walk already registered (Guillaume's brief of 2026-11-26): `?amend=<id>` opens the form with
 * the record as its entry, and any entry whose walk is registered is checked as an amendment. The person who
 * registered the walk, or a steward, amends it. jgwill/Miadi#1102.
 */
export default async function NewScreenwalkPage({ searchParams }: { searchParams: Promise<{ amend?: string | string[] }> }) {
  const query = await searchParams
  const amendId = typeof query.amend === "string" ? query.amend : null
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref(amendId ? `/screenwalks/new?amend=${encodeURIComponent(amendId)}` : "/screenwalks/new"))
  const rights = await globalRights(identity)
  const person = rights.person
  const target = amendId ? findRegistration(amendId) : null
  const mayAmend = !!target && person && (rights.steward || isRegistrant(identity, target.record))
  const amend = target && mayAmend ? { id: target.record.screenwalk, reference: target.record.reference, revision: target.record.revision, entry: JSON.stringify(entryOf(target.record), null, 2) } : null
  return (
    <RegistryShell>
      <p style={{ margin: "0 0 12px" }}>
        <Link href="/screenwalks" className="miadi-press" aria-label="Back to every screenwalk" style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 34, textDecoration: "none" }}>
          <ArrowLeft aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          Screenwalks
        </Link>
      </p>
      <h1 style={{ alignItems: "center", color: PALETTE.text, display: "flex", flexWrap: "wrap", fontSize: 22, gap: 10, margin: "0 0 8px" }}>
        {amend ? <FilePen aria-hidden size={22} strokeWidth={1.8} style={ICON} /> : <FilePlus2 aria-hidden size={22} strokeWidth={1.8} style={ICON} />}
        {amend ? (
          <>
            Amend <span style={{ fontFamily: FONT_MONO, overflowWrap: "anywhere" }}>{amend.reference}</span>
          </>
        ) : (
          "Register or amend a screenwalk"
        )}
      </h1>
      {amendId && !target ? (
        <p style={{ ...BODY, alignItems: "flex-start", display: "flex", fontSize: 15, gap: 8 }}>
          <CircleSlash aria-hidden size={18} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />
          <span>No screenwalk registration answers to {amendId}.</span>
        </p>
      ) : amendId && !amend ? (
        <p style={{ ...BODY, alignItems: "flex-start", display: "flex", fontSize: 15, gap: 8 }}>
          <CircleSlash aria-hidden size={18} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />
          <span>
            A registration is amended by the person who registered it ({target!.record.registered.by.name}) or by a holder of &quot;Steward screenwalk registrations&quot; (screenwalk_steward), signed in as a person. {identity.person.name}, you are neither here. An admin gives the right on /admin.
          </span>
        </p>
      ) : !amend && (!rights.steward || !person) ? (
        <p style={{ ...BODY, alignItems: "flex-start", display: "flex", fontSize: 15, gap: 8 }}>
          <CircleSlash aria-hidden size={18} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />
          <span>
            Registering takes &quot;Steward screenwalk registrations&quot; (screenwalk_steward), signed in as a person. {identity.person.name}, you do not hold it here. An admin gives it on /admin.
          </span>
        </p>
      ) : (
        <>
          <p style={{ ...BODY, alignItems: "flex-start", display: "flex", fontSize: 14, gap: 6, margin: "0 0 12px" }}>
            <Info aria-hidden size={15} strokeWidth={1.9} style={{ ...ICON, marginTop: 3 }} />
            <span>
              This page and the agents&apos; door write through one operation, <span style={{ fontFamily: FONT_MONO, fontSize: 13 }}>POST /api/screenwalks/registrations</span>, so what is entered here is checked field by field the same way, and the brief reads it back the same way. The check says which it is: a new registration, or an amendment of a walk already registered, written as its next revision. Writing opens only for an entry that passed its check as it stands.
            </span>
          </p>
          <a href="/api/screenwalks/registrations?format=entry" target="_blank" rel="noreferrer" className={`miadi-press ${ROW_CLASS}`} style={{ ...ROW, color: PALETTE.text, margin: "0 0 16px", textDecoration: "none" }}>
            <Info aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
            <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13 }}>door</span>
            <span style={{ color: PALETTE.accent, flex: "1 1 auto", fontSize: 13, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Every field an entry holds, as JSON, in a new tab</span>
            <span style={{ alignItems: "center", display: "inline-flex", flex: "0 0 auto", height: 34, justifyContent: "center", width: 34 }}>
              <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} />
            </span>
          </a>
          <EntryForm episode="miadi-chronicle://257" landing={landingMode()} amend={amend} />
        </>
      )}
    </RegistryShell>
  )
}
