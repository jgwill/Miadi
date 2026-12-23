/**
 * The opener's transport on this app's pages, which also tells the page that a start was asked for
 * (jgwill/Miadi#1197). A start takes about a minute, and what the opener knows of it lives only as long as the
 * page: `useRunningCompanions` listens for this event and reads what runs from the server instead.
 */

import { httpCompanionTransport, type CompanionTransport } from "@miadi/companion-ui"

export const OPENING_EVENT = "miadi:companion-opening"

const http = httpCompanionTransport("/api/tide/companion")

export const companionTransport: CompanionTransport = {
  async open(request) {
    if (!request.run) return http.open(request)
    const answer = http.open(request)
    window.dispatchEvent(new CustomEvent(OPENING_EVENT, { detail: {} }))
    // tide answered, or the door refused. A dropped connection is neither: tide goes on without it.
    const said = await answer
    window.dispatchEvent(new CustomEvent(OPENING_EVENT, { detail: { done: said.exitCode !== undefined || (said.status !== undefined && said.status < 500) } }))
    return said
  },
}
