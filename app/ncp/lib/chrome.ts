// How the studio's chrome is set — focus mode, the chat column, the ring
// animation — remembered per browser in cookies rather than localStorage: the
// page reads them on the server and draws the chosen layout from the first
// byte. Read after hydration, a closed chat column or a hidden portal bar would
// make the whole studio jump on every load.
//
// A plain module, not a client one: the page (a server component) reads these
// names, and an export of a "use client" file reaches a server component as a
// reference, not as its value.

export const CHROME_COOKIES = {
  focus: "ncp_focus",
  chat: "ncp_chat",
  motion: "ncp_motion",
} as const

export interface ChromeState {
  /** The portal bar and the title row hidden, the studio row at the top. */
  focus: boolean
  /** The chat column beside the work, on a wide screen. */
  chatOpen: boolean
  /** The rings turning on the graph and the belt. */
  motion: boolean
}

export const DEFAULT_CHROME: ChromeState = { focus: false, chatOpen: true, motion: true }

/** The state the cookies name, with anything unset at its default. */
export function readChrome(get: (name: string) => string | undefined): ChromeState {
  return {
    focus: get(CHROME_COOKIES.focus) === "on",
    chatOpen: get(CHROME_COOKIES.chat) !== "closed",
    motion: get(CHROME_COOKIES.motion) !== "off",
  }
}
