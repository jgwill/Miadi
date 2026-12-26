// Who may show a Miadi page in a frame, besides Miadi itself (jgwill/Miadi#1435).
//
// The companion's phone page opens a card's page beside the conversation, so a recording goes on: an iPhone stops the
// microphone when its page is left. That page has an address of its own on the host's private network, and
// `X-Frame-Options: SAMEORIGIN` refuses it. `frame-ancestors` can name one more address, and a browser that reads it
// does not read X-Frame-Options.
//
// Nothing unless the host names both: MIADI_PHONE_CAPTURE_PUBLIC_URL, the phone page's address, and
// MIADI_URL_BASE_INTERNAL, the private address of the site. The header goes out at that address only, so a reader of the
// public one is not told the name of a private machine.
//
// What a person or an episode wrote and Miadi hands over as it is keeps its own rule: the viewer's files, an episode's
// stories, and every answer under /api.

const STAYS_CLOSED = "api/|v/asset/|chronicle/books/|chronicle/[^/]+/book/"

function secureUrl(value) {
  try {
    const url = new URL(String(value ?? "").trim())
    return url.protocol === "https:" ? url : null
  } catch {
    return null
  }
}

export function phonePageFrameHeaders(env = process.env) {
  const phone = secureUrl(env.MIADI_PHONE_CAPTURE_PUBLIC_URL)
  const site = secureUrl(env.MIADI_URL_BASE_INTERNAL)
  if (!phone || !site) return []
  return [
    {
      source: `/((?!${STAYS_CLOSED}).*)`,
      has: [{ type: "host", value: site.hostname.replace(/\./g, "\\.") }],
      headers: [{ key: "Content-Security-Policy", value: `frame-ancestors 'self' ${phone.origin}` }],
    },
  ]
}
