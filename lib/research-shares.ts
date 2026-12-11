/**
 * Shares on the inquiry shelf, as Miadi reads them from the wheel: the talking
 * circles a reader sits in now, read on every read so that a member who joins
 * reads from that moment and one who leaves stops on the next read, the
 * circle or person a share names, checked before the owner shares, and the
 * notice a share gives: an email to the person, the circle's own page for a
 * circle. jgwill/Miadi#1005.
 */

import { circleFromNode, circlesOf, membersOf, personFromNode } from "@medicine-wheel/community-identity"
import { sendMail } from "@/lib/mail"
import { wheel } from "@/lib/wheel"
import { episodeNumberOfPath } from "@/lib/research-shared-filter"

/** The talking circles this person sits in now. */
export async function readerCircles(personId: string): Promise<string[]> {
  const edges = (await wheel().edges.list({ from: personId, limit: "all" })).items
  return circlesOf(personId, edges).map((m) => m.circle_id)
}

/** The current seats through which a reader receives research for this episode. */
export async function readerEpisodeCircles(personId: string, episodePath: string): Promise<string[]> {
  const [seats, nodes] = await Promise.all([readerCircles(personId), wheel().nodes.list({ type: "circle", limit: "all" })])
  const seated = new Set(seats)
  return nodes.items.flatMap((node) => {
    const circle = circleFromNode(node)
    return circle?.episode_path === episodePath && seated.has(circle.id) ? [circle.id] : []
  })
}

/** A talking circle's name on the wheel, or undefined when it cannot be read. */
export async function circleNameOf(circleId: string): Promise<string | undefined> {
  return circleFromNode(await wheel().nodes.get(circleId).catch(() => null))?.name ?? undefined
}

/** The episode a talking circle was opened for (its `episode_path`), or undefined. For the Shared tab's filter (jgwill/Miadi#1237). */
export async function circleEpisodeOf(circleId: string): Promise<number | undefined> {
  return episodeNumberOfPath(circleFromNode(await wheel().nodes.get(circleId).catch(() => null))?.episode_path)
}

export type ShareTargetCheck =
  | { ok: true; target: { circle: string; name: string } | { person_id: string; name: string }; email?: string; episodePath?: string }
  | { ok: false; status: number; error: string; message: string }

/**
 * Whom the owner may share with: a circle that exists and that they sit in (an admin shares with any),
 * or a person who exists, is not deactivated and is not themselves.
 */
export async function checkShareTarget(sharer: { id: string; role?: string }, body: { circle_id?: unknown; person_id?: unknown }): Promise<ShareTargetCheck> {
  const circleId = typeof body.circle_id === "string" ? body.circle_id.trim().replace(/^miadi-circle:(\/\/)?/, "") : ""
  const personId = typeof body.person_id === "string" ? body.person_id.trim() : ""
  if (!!circleId === !!personId) return { ok: false, status: 400, error: "invalid_input", message: "Name one circle (circle_id) or one person (person_id)." }
  if (circleId) {
    const circle = circleFromNode(await wheel().nodes.get(circleId).catch(() => null))
    if (!circle) return { ok: false, status: 404, error: "not_found", message: `No circle ${circleId}.` }
    if (sharer.role !== "admin") {
      const edges = (await wheel().edges.list({ limit: "all" })).items
      if (!membersOf(circle.id, edges).some((m) => m.person_id === sharer.id)) {
        return { ok: false, status: 403, error: "forbidden", message: `You do not sit in ${circle.name}, so you do not share into it.` }
      }
    }
    return { ok: true, target: { circle: circle.id, name: circle.name }, ...(circle.episode_path ? { episodePath: circle.episode_path } : {}) }
  }
  if (personId === sharer.id) return { ok: false, status: 400, error: "invalid_input", message: "The folder is already yours." }
  const person = personFromNode(await wheel().nodes.get(personId).catch(() => null))
  if (!person) return { ok: false, status: 404, error: "not_found", message: `No person ${personId}.` }
  if (person.status === "deactivated") return { ok: false, status: 409, error: "deactivated", message: `${person.name} is deactivated.` }
  // The address stays out of the share record: it is read from the person's own record, for the notice only.
  return { ok: true, target: { person_id: person.id, name: person.name }, ...(person.email ? { email: person.email } : {}) }
}

/** What told the people a share reaches: an email to the person, or the circle's page for its members. */
export type ShareNotice =
  | { by: "email"; sent: true }
  | { by: "email"; sent: false; reason: string }
  | { by: "circle_page"; href: string }

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)

/**
 * Tell the person a report was shared with them, by email at the address on their record, with the
 * report's title and the link to what is shared with them. A circle is told through its own page,
 * which lists what is shared with it to its members. Mail never makes the share fail.
 */
export async function noticeOfShare(input: { target: { circle: string; name?: string } | { person_id: string; name?: string }; email?: string; title: string; by: string; link: string }): Promise<ShareNotice> {
  if ("circle" in input.target) return { by: "circle_page", href: `/circles/${encodeURIComponent(input.target.circle)}` }
  if (!input.email) return { by: "email", sent: false, reason: "no email address on their profile" }
  const greeting = input.target.name ? `${input.target.name},` : "Hello,"
  const title = input.title.replace(/[\r\n]+/g, " ").trim()
  const text = [greeting, "", `${input.by} shared the report "${title}" with you on Miadi.`, "", `Read it in your account, under Shared: ${input.link}`, "", `It stays there until ${input.by} withdraws the share.`].join("\n")
  const html = `<p>${escapeHtml(greeting)}</p>
<p>${escapeHtml(input.by)} shared the report <strong>${escapeHtml(title)}</strong> with you on Miadi.</p>
<p><a href="${escapeHtml(input.link)}">Read it in your account</a>, under Shared.</p>
<p style="color:#666">It stays there until ${escapeHtml(input.by)} withdraws the share.</p>`
  const sent = await sendMail({ to: input.email, subject: `${input.by} shared a report with you: ${title}`.slice(0, 200), text, html })
  return sent.sent ? { by: "email", sent: true } : { by: "email", sent: false, reason: sent.reason }
}
