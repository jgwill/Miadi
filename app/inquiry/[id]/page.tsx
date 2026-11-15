/**
 * /inquiry/{id} — the singular address a person tries first, sent to /inquiries/{id}. jgwill/Miadi#876.
 */

import { permanentRedirect } from "next/navigation"

const asWritten = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

export default async function InquiryAddress({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  permanentRedirect(`/inquiries/${encodeURIComponent(asWritten(id))}`)
}
