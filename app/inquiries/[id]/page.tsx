/**
 * /inquiries/{id} — one inquiry, opened by its id: a record's uuid or `inquiry:<uuid>`, a folder's
 * trailing uuid or its name. The reading is client-side (`./view.tsx`) through /api/inquiries/{id},
 * which applies the connector's read rules. jgwill/Miadi#876.
 */

import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"
import { InquiryView } from "./view"


/** The id as written: Next may hand the segment still encoded, and a lone `%` is not an escape. */
const asWritten = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** The tab names the inquiry by the first characters of its id, so two open inquiries can be told apart. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const id = asWritten((await params).id).replace(/^inquiry(?:-artefact)?:/, "")
  return { title: pageTitle(`Inquiry ${id.slice(0, 8)}`) }
}

export default async function InquiryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <InquiryView id={asWritten(id)} />
}
