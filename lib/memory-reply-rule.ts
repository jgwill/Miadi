/**
 * Who may reply in a conversation with the circles' memory. Decided with
 * Guillaume on 2026-11-09 (jgwill/Miadi#690):
 *
 * In a conversation shared in a ceremony, these people reply:
 * - the one who holds it, who opened it there or shared their private one
 *   there, with no permission needed;
 * - a facilitator of that ceremony's circle, for the conversations of that
 *   ceremony;
 * - anyone given `reply_shared_memory`, which opens no new conversation;
 * - anyone who holds `ask_memory`, the wider permission.
 *
 * A conversation shared nowhere stays its holder's, and continuing it is asking
 * the memory, so it needs `ask_memory`.
 *
 * Everyone is held to the place: a conversation is continued where it was
 * opened or in the ceremony it is shared in. What a reply reaches is computed
 * from the one who asks it, whoever they are (lib/memory-conversations.ts).
 *
 * Dependency-free, so tests/memory-reply-rule.test.mjs can compile it alone.
 */

export const REPLY_SHARED_PERMISSION = "reply_shared_memory"

export interface ReplyFacts {
  /** A signed-in person; false for a legacy shared token, which keeps nothing. */
  person: boolean
  /** The reader holds this conversation. */
  holds: boolean
  /** The conversation is shared in a ceremony. */
  shared: boolean
  /** The reader is where it is continued. */
  placed: boolean
  /** The reader facilitates the circle of the ceremony it is shared in. */
  facilitates: boolean
  /** The reader holds `ask_memory`. */
  asks: boolean
  /** The reader holds `reply_shared_memory`. */
  repliesShared: boolean
}

export interface ReplyRight {
  reply: boolean
  /** Why not, in words the reader can act on. */
  refused?: string
}

export function replyRight(f: ReplyFacts): ReplyRight {
  if (!f.person) return { reply: false, refused: "Sign in as a person to keep conversations with the memory." }
  if (!f.placed) return { reply: false, refused: "This conversation is continued where it was opened." }
  if (f.shared) {
    if (f.holds || f.facilitates || f.asks || f.repliesShared) return { reply: true }
    return { reply: false, refused: "Replying in a conversation shared here is a permission an admin gives; you can read it." }
  }
  if (!f.holds) return { reply: false, refused: "Only the one who holds this conversation continues it." }
  if (!f.asks) return { reply: false, refused: "Asking the memory is a permission an admin gives; you can read this conversation." }
  return { reply: true }
}
