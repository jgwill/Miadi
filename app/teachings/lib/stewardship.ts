// What a steward does with a request for a teaching: choose where it is talked about, find its host episode, move it
// through the writing stages, leave an editorial note, say it again for the person who asked, and keep a request for a
// person who asked somewhere else (`ask`, jgwill/Miadi#1152). Every act is one line
// of `teachings/requests.jsonl`, said in the circle so the agents hear it, and landed by path. Server only.
// Permissions: lib/community/permissions.ts, `teaching_steward` and `teaching_review`. Episode 573, S7.
import { circleFromNode, circleNode, membersOf, membershipEdge, NewCircleSchema } from "@medicine-wheel/community-identity"
import { audit, may, type Identity } from "@/lib/identity"
import { factoryPerson, withoutFactory } from "@/lib/miadi-factory"
import { wheel } from "@/lib/wheel"
import {
  episodeFolder,
  isRequestStage,
  listTeachings,
  resolveTeachingRef,
  teachingRef,
  teachingRequest,
  REQUEST_STATE_LABEL,
  type CircleHeard,
  type Held,
  type RequestStage,
  type TeachingRequest,
} from "@/packages/teachings/src/index"
import { keepLine, landRequests, readRequests, speakInCeremony, speakRequest, teachingsCeremony, teachingsHome, teachingsRoot, type Landing } from "./teachings"

export const STEWARD = "teaching_steward"
export const REVIEWER = "teaching_review"

/** What the identity may do here. An admin holds both through the role; a steward holds the reviewer's part too. */
export async function stewardship(identity: Identity): Promise<{ steward: boolean; reviewer: boolean }> {
  const steward = await may(identity, STEWARD)
  return { steward, reviewer: steward || (await may(identity, REVIEWER)) }
}

export type HoldWhere =
  | { mode: "teachings" }
  | { mode: "ceremony"; ceremony: string }
  | { mode: "new-ceremony"; circle: string; intention?: string }
  | { mode: "new-circle"; name: string; intention?: string }

export type StewardAct =
  | { action: "hold"; request: string; where: HoldWhere; seat: boolean }
  | { action: "say"; request: string }
  | { action: "stage"; request: string; stage: RequestStage; host?: string; note?: string }
  | { action: "note"; request: string; note: string }
  /** A request kept for `person` (a wheel person id), who asked at `from`: their words, exact, marked as relayed. */
  | { action: "ask"; person: string; question: string; from: string; about?: string; revises?: string }

export type StewardResult = { ok: true; circle?: CircleHeard; held?: Held; landing: Landing; message: string } | { ok: false; status: number; message: string }

const refused = (status: number, message: string): StewardResult => ({ ok: false, status, message })
const NAME_MAX = 80
const NOTE_MAX = 2000
const INTENTION_MAX = 400
const cut = (text: string, n: number) => (text.length > n ? `${text.slice(0, n - 1).trimEnd()}…` : text)
const personOf = (identity: Identity) => ({ id: identity.person.id, name: identity.person.name })

/** The kinds of wheel node a request can be kept for: a person, or an agent that holds a seat as one. */
const PERSON_KINDS = ["human", "agent"]

/**
 * The circles and ceremonies a steward may choose among, newest first: only talking circles, with the circle's name.
 * And the people a steward may keep a relayed request for, by name.
 */
export async function holdingOptions() {
  const [nodes, edges, ceremonies, humans, agents] = await Promise.all([
    wheel().nodes.list({ type: "circle", limit: "all" }),
    wheel().edges.list({ limit: "all" }),
    wheel().ceremonies.list({ limit: "all" }),
    wheel().nodes.list({ type: "human", limit: "all" }),
    wheel().nodes.list({ type: "agent", limit: "all" }),
  ])
  const circles = nodes.items.map(circleFromNode).filter((c): c is NonNullable<typeof c> => c !== null && c.active)
  const named = new Map(circles.map((c) => [c.id, c.name]))
  const home = teachingsCeremony()
  return {
    people: [...humans.items, ...agents.items].map((p) => ({ id: p.id, name: p.name })).sort((a, b) => a.name.localeCompare(b.name)),
    teachings: { ceremony: home, circle: ceremonies.items.find((c) => c.id === home)?.circle_id ?? null },
    circles: circles
      .map((c) => ({ id: c.id, name: c.name, members: membersOf(c.id, edges.items).length, episode: c.episode_path ?? null }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    ceremonies: ceremonies.items
      .filter((c) => c.type === "talking_circle" && c.circle_id)
      .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
      .slice(0, 200)
      .map((c) => ({ id: c.id, intention: cut(c.intentions?.[0] ?? "", 120), circle: c.circle_id as string, circle_name: named.get(c.circle_id as string) ?? (c.circle_id as string), at: c.timestamp })),
  }
}

/** A circle for the teaching, held as episodes' Root Circles are: the Factory holds it, the steward facilitates it. */
async function openCircle(identity: Identity, name: string, intention: string): Promise<{ id: string; name: string }> {
  const holder = await factoryPerson()
  const ownerId = holder?.id ?? identity.person.id
  const parsed = NewCircleSchema.parse({ name, intention, facilitator_id: ownerId, circle_type: "ongoing" })
  const node = circleNode(parsed)
  const created = await wheel().nodes.create({ id: node.id, name: node.name, type: "circle", ...(node.direction ? { direction: node.direction } : {}), metadata: node.metadata })
  const seat = async (personId: string) => {
    const edge = membershipEdge(personId, created.id, "facilitator")
    await wheel().edges.create({ from_id: edge.from_id, to_id: edge.to_id, relationship_type: edge.relationship_type, strength: edge.strength, ceremony_honored: edge.ceremony_honored, obligations: edge.obligations })
  }
  try {
    await seat(identity.person.id)
    if (ownerId !== identity.person.id) await seat(ownerId)
  } catch (error) {
    // A circle nobody can reach is taken back, never left behind.
    await wheel().nodes.remove(created.id).catch(() => undefined)
    throw error
  }
  await audit(identity, "circle.created", { type: "circle", id: created.id }, { name: created.name, facilitator_id: ownerId, for: "teachings" })
  return { id: created.id, name: created.name }
}

/** A talking circle in a circle, with the circle's members as its participants (the Factory holds and does not speak). */
async function openCeremony(identity: Identity, circleId: string, intention: string): Promise<string> {
  const edges = await wheel().edges.list({ limit: "all" })
  const members = membersOf(circleId, edges.items).map((m) => m.person_id)
  const created = await wheel().ceremonies.create({
    type: "talking_circle",
    direction: "east",
    participants: withoutFactory(members),
    medicines_used: [],
    intentions: [intention],
    circle_id: circleId,
    source: "miadi:/teachings/stewardship",
    relations_honored: [identity.person.id],
  })
  await audit(identity, "ceremony.opened", { type: "ceremony", id: created.id }, { type: created.type, direction: created.direction, circle_id: circleId, for: "teachings" })
  return created.id
}

/** The host named as a number, a `miadi-chronicle://` address or a folder: the folder when the chronicle holds it. */
function hostFolder(raw: string): string | null {
  const ref = raw.trim().replace(/^miadi-chronicle:\/\//, "")
  if (!ref) return null
  return episodeFolder(teachingsRoot(), /^\d+$/.test(ref) ? Number(ref) : ref)
}

const LANDING_SUBJECT: Record<Exclude<StewardAct["action"], "ask">, (who: string, r: TeachingRequest) => string> = {
  hold: (who) => `teachings: ${who} chose where a request is talked about`,
  say: (who) => `teachings: ${who} said a request for the person who asked`,
  stage: (who) => `teachings: ${who} moved a request`,
  note: (who) => `teachings: ${who} wrote a note on a request`,
}

/**
 * A request kept for a person who asked somewhere else: a mail, a session, an issue, a review. The words are theirs
 * and stay exact; the line says who kept it and where they asked (`how: "relayed"`). The steward says it in the
 * teachings' circle as their own turn, so the person is not seated in a circle they did not come to.
 */
async function relay(identity: Identity, act: Extract<StewardAct, { action: "ask" }>, mayRelay: boolean): Promise<StewardResult> {
  if (!mayRelay) return refused(403, "Keeping a request for a person who asked elsewhere takes the right to steward teachings.")
  const node = await wheel().nodes.get(act.person.trim()).catch(() => null)
  if (!node || !PERSON_KINDS.includes(node.type)) return refused(404, "That person is not on the wheel.")
  let revises: string | undefined
  if (act.revises?.trim()) {
    const found = resolveTeachingRef(listTeachings(teachingsRoot()), act.revises)
    if (!found) return refused(404, "That teaching is not in the section, so a request cannot revise it.")
    revises = teachingRef(found)
  }
  const by = personOf(identity)
  const asker = { id: node.id, name: node.name }
  const made = teachingRequest({ question: act.question, about: act.about, revises, relayed: { by, from: act.from } }, asker)
  if ("refused" in made) return refused(400, made.refused)
  const kept = made.request
  keepLine(kept)
  const heard = await speakInCeremony(identity, {
    content: `${asker.name} asked for a teaching, at ${kept.relayed?.from}. ${by.name} keeps the request for them: ${kept.question}`,
    source: `${teachingsHome()}/teachings/requests.jsonl#${kept.at}`,
    tags: ["teaching-request", "teaching-request-relayed"],
    metadata: { about: kept.about, asked_by: asker, relayed_from: kept.relayed?.from, ...(revises ? { revises } : {}) },
    why: "keeping a request for a teaching that a person asked elsewhere",
  })
  keepLine({ said: kept.at, at: new Date().toISOString(), circle: heard })
  const landing = await landRequests(`teachings: ${by.name} kept a request ${asker.name} asked elsewhere`)
  return { ok: true, circle: heard, landing, message: heard.state === "spoken" ? `The request is kept under ${asker.name}'s name, and the circle heard it.` : `The request is kept under ${asker.name}'s name. The circle has not heard it: ${heard.reason}` }
}

/**
 * One steward act on one request. The line is on disk before the circle is asked, the circle hears it, the file
 * lands in one commit: the order every door of this section keeps. A refusal answers what is missing in words
 * the page shows as they are.
 */
export async function steward(identity: Identity, act: StewardAct): Promise<StewardResult> {
  const rights = await stewardship(identity)
  if (act.action === "ask") return relay(identity, act, rights.steward)
  const request = readRequests().find((r) => r.at === act.request)
  if (!request) return refused(404, "That request is not kept here.")
  const by = personOf(identity)
  const at = () => new Date().toISOString()
  const ceremonyOf = (held?: Held) => held?.ceremony ?? teachingsCeremony()

  if (act.action === "note") {
    if (!rights.reviewer) return refused(403, "Writing a note on a request takes the right to review teachings.")
    const note = act.note.trim()
    if (!note) return refused(400, "Write the note.")
    if (note.length > NOTE_MAX) return refused(400, `A note is at most ${NOTE_MAX} characters.`)
    keepLine({ request: request.at, at: at(), note, by })
    const heard = await speakInCeremony(identity, {
      ceremony: ceremonyOf(request.held),
      content: `Editorial note on the request of ${request.person.name} (${request.at}): ${note}`,
      source: `${teachingsHome()}/teachings/requests.jsonl#${request.at}`,
      tags: ["teaching-editorial"],
      why: "writing a note on a request for a teaching",
    })
    const landing = await landRequests(LANDING_SUBJECT.note(by.name, request))
    return { ok: true, circle: heard, landing, message: heard.state === "spoken" ? "The note is kept and the circle heard it." : `The note is kept. The circle has not heard it: ${heard.reason}` }
  }

  if (act.action === "stage") {
    if (!isRequestStage(act.stage)) return refused(400, "That is not a stage a request passes through.")
    // Reviewing and revising belong to the reviewer's part of the process; the rest is the steward's.
    const reviewStage = act.stage === "in-review" || act.stage === "revising"
    if (!(reviewStage ? rights.reviewer : rights.steward)) return refused(403, reviewStage ? "Moving a request between review and revision takes the right to review teachings." : "Moving a request through its stages takes the right to steward them.")
    let host: string | undefined
    if (act.host?.trim()) {
      if (act.stage === "episode-proposed") host = cut(act.host.trim(), 200)
      else {
        const folder = hostFolder(act.host)
        if (!folder) return refused(404, `The chronicle holds no episode ${act.host.trim()}.`)
        host = folder
      }
    } else if (act.stage === "host-found") return refused(400, "Name the episode that hosts the teaching: its number or its address.")
    const note = act.note?.trim() ? cut(act.note.trim(), NOTE_MAX) : undefined
    keepLine({ request: request.at, at: at(), stage: act.stage, ...(host ? { host } : {}), by, ...(note ? { note } : {}) })
    const heard = await speakInCeremony(identity, {
      ceremony: ceremonyOf(request.held),
      content: `The request of ${request.person.name} (${request.at}) is now: ${REQUEST_STATE_LABEL[act.stage]}.${host ? ` Host: ${host}.` : ""}${note ? ` ${note}` : ""}`,
      source: `${teachingsHome()}/teachings/requests.jsonl#${request.at}`,
      tags: ["teaching-stage", `teaching-stage-${act.stage}`],
      why: "moving a request for a teaching",
    })
    const landing = await landRequests(LANDING_SUBJECT.stage(by.name, request))
    return { ok: true, circle: heard, landing, message: heard.state === "spoken" ? `The request is now: ${REQUEST_STATE_LABEL[act.stage]}.` : `The request is now: ${REQUEST_STATE_LABEL[act.stage]}. The circle has not heard it: ${heard.reason}` }
  }

  if (!rights.steward) return refused(403, "Choosing where a request is talked about, and saying it for the person who asked, takes the right to steward teachings.")

  if (act.action === "say" && request.circle?.state === "spoken") return refused(409, "The circle already heard this request.")
  let held: Held | undefined = request.held
  if (act.action === "hold") {
    const where = act.where
    try {
      if (where.mode === "teachings") {
        const home = await wheel().ceremonies.get(teachingsCeremony()).catch(() => null)
        held = { ceremony: teachingsCeremony(), ...(home?.circle_id ? { circle: home.circle_id } : {}) }
      }
      else if (where.mode === "ceremony") {
        const ceremony = await wheel().ceremonies.get(where.ceremony)
        if (!ceremony) return refused(404, "That ceremony is not on the wheel.")
        if (!ceremony.circle_id) return refused(409, "That ceremony has no circle, so nobody could be seated in it.")
        held = { circle: ceremony.circle_id, ceremony: ceremony.id }
      } else {
        const intention = cut((where.intention?.trim() || `Talk about the teaching asked for by ${request.person.name}: ${request.question}`).replace(/\s+/g, " "), INTENTION_MAX)
        let circleId: string
        if (where.mode === "new-circle") {
          const name = where.name.trim()
          if (name.length < 3 || name.length > NAME_MAX) return refused(400, `Name the circle in 3 to ${NAME_MAX} characters.`)
          circleId = (await openCircle(identity, name, intention)).id
        } else {
          const node = circleFromNode(await wheel().nodes.get(where.circle).catch(() => null))
          if (!node) return refused(404, "That circle is not on the wheel.")
          if (!node.active) return refused(409, `${node.name} is inactive, so no ceremony opens in it.`)
          circleId = node.id
        }
        held = { circle: circleId, ceremony: await openCeremony(identity, circleId, intention) }
      }
    } catch (error) {
      return refused(502, `The wheel refused: ${(error as Error).message}`.slice(0, 300))
    }
    keepLine({ request: request.at, at: at(), held, by })
  }

  const target = ceremonyOf(held)
  // Seat the asker and say the request as theirs, or say that they asked, as the steward's own turn.
  const asAsker = act.action === "say" ? true : act.seat
  const heard = asAsker
    ? await speakRequest(identity, { ...request, ...(held ? { held } : {}) }, { ceremony: target, asAsker: true })
    : await speakInCeremony(identity, {
        ceremony: target,
        content: `${request.person.name} asked for a teaching (${request.at}): ${request.question}`,
        source: `${teachingsHome()}/teachings/requests.jsonl#${request.at}`,
        tags: ["teaching-request"],
        metadata: { about: request.about },
        why: "saying a request for a teaching",
      })
  keepLine({ said: request.at, at: at(), circle: heard })
  const landing = await landRequests(LANDING_SUBJECT[act.action](by.name, request))
  const here = act.action === "hold" && act.where.mode !== "teachings" ? "in the circle chosen for it" : "in its circle"
  return {
    ok: true,
    circle: heard,
    ...(held ? { held } : {}),
    landing,
    message: heard.state === "spoken" ? `The request is said ${here}.` : `The request is kept ${held ? "where you chose" : "as it was"}. The circle has not heard it: ${heard.reason}`,
  }
}
