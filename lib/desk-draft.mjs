// Words typed at the Author's Desk and not saved yet (jgwill/Miadi#955).
//
// A save is a revision in the chronicle. Between two saves the words lived only in
// the page's memory, so a reload, a closed tab or a discarded phone tab lost them.
// Here they stay in this browser's localStorage, per desk and per slot (the new card,
// one existing card, the frame), until the person saves or clears them.
//
// They stay on this device. Nothing in this file or in its hook sends them, no door
// reads them and no agent can, so a draft never counts as the author's writing.
// Another person signing in on this browser has another author key and does not see
// them. Signing out leaves them, because unsaved words are not lost by signing out.
//
// Two tabs on one slot: each keeps showing its own words, this device keeps whichever
// was typed last, and the tab that did not type last says so (`useKeptDraft`).
//
// Plain ESM with no imports: the client and the tests both read this file.

/**
 * @typedef {{
 *   text: string,
 *   title?: string,
 *   surface?: string,
 *   act?: 1 | 2 | 3,
 *   page?: { id: string, address: string },
 *   base?: number,
 *   at: string,
 * }} KeptDraft
 */

const PREFIX = "miadi.desk.draft.v1"

/** The card not created yet. */
export const NEW_SLOT = "new"
/** The frame of the work. */
export const FRAME_SLOT = "frame"
/** An existing card. */
export const cardSlot = (/** @type {string} */ id) => `card:${id}`
/** The card a slot names, or null for the new card and the frame. */
export const cardIdOf = (/** @type {string} */ slot) => (slot.startsWith("card:") ? slot.slice(5) : null)

const deskPrefix = (/** @type {string} */ episode, /** @type {string} */ author) => `${PREFIX}|${episode}|${author}|`

/** Where one slot of one author's desk in one episode is kept. */
export function draftKey(/** @type {string} */ episode, /** @type {string} */ author, /** @type {string} */ slot) {
  return `${deskPrefix(episode, author)}${slot}`
}

/** This browser's storage, or null where it is refused (some private modes throw on access). */
export function deskStorage() {
  try {
    return typeof window === "undefined" ? null : window.localStorage
  } catch {
    return null
  }
}

/** @returns {KeptDraft | null} a stored value read strictly: anything unexpected is no draft, and a bad field is dropped */
function parseDraft(/** @type {string | null} */ raw) {
  if (!raw) return null
  let value
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  if (!value || typeof value !== "object" || typeof value.text !== "string") return null
  /** @type {KeptDraft} */
  const draft = { text: value.text, at: typeof value.at === "string" ? value.at : "" }
  if (typeof value.title === "string") draft.title = value.title
  if (typeof value.surface === "string") draft.surface = value.surface
  if (value.act === 1 || value.act === 2 || value.act === 3) draft.act = value.act
  if (value.page && typeof value.page.id === "string" && typeof value.page.address === "string") {
    draft.page = { id: value.page.id, address: value.page.address }
  }
  if (typeof value.base === "number") draft.base = value.base
  return draft
}

/** @returns {KeptDraft | null} */
export function readDraft(/** @type {Pick<Storage, "getItem">} */ storage, /** @type {string} */ key) {
  try {
    return parseDraft(storage.getItem(key))
  } catch {
    return null
  }
}

/** @returns {boolean} false when the browser refused to keep it (quota, private mode), which the desk says aloud */
export function writeDraft(/** @type {Pick<Storage, "setItem">} */ storage, /** @type {string} */ key, /** @type {KeptDraft} */ draft) {
  try {
    storage.setItem(key, JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}

export function clearDraft(/** @type {Pick<Storage, "removeItem">} */ storage, /** @type {string} */ key) {
  try {
    storage.removeItem(key)
  } catch {
    // Nothing to do: a storage that refuses a removal holds nothing this desk can act on.
  }
}

/**
 * Every slot of this desk holding unsaved words, newest first.
 * @returns {{ slot: string, draft: KeptDraft }[]}
 */
export function draftsOfDesk(/** @type {Storage} */ storage, /** @type {string} */ episode, /** @type {string} */ author) {
  const prefix = deskPrefix(episode, author)
  /** @type {{ slot: string, draft: KeptDraft }[]} */
  const found = []
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i)
      if (!key || !key.startsWith(prefix)) continue
      const draft = readDraft(storage, key)
      if (draft) found.push({ slot: key.slice(prefix.length), draft })
    }
  } catch {
    return []
  }
  return found.sort((a, b) => (a.draft.at < b.draft.at ? 1 : a.draft.at > b.draft.at ? -1 : 0))
}
