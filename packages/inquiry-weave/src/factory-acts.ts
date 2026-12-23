/**
 * Three acts of the factory an agent does through a tool, and not through a raw
 * request: a person, a circle with its ceremonies, a screenwalk with its
 * follow-ups and its review (jgwill/Miadi#1267).
 *
 * Each call goes to the app with the account's own token, so the app decides
 * what it may do, and the answer names the person that token answers for. The
 * writer token is never used here: it names nobody.
 *
 * What changes who can read or do something takes two calls. The first writes
 * nothing and says what will change and under whose name. The code it gives
 * stands for exactly that, and the second call carries it.
 */

import { createHash } from "node:crypto"
import { parseWheelRefUri } from "./chronicle-dsl.js"

type Json = Record<string, unknown>

export interface FactoryCaller {
  /** The app's origin, no slash at the end. */
  base: string
  token: string
  fetchImpl?: typeof fetch
}

export interface ActingAs {
  id: string
  name: string
  being: string
  role: string
}

/** An answer of the app that is not a success, in its own words. */
export class FactoryActError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
  }
}

/**
 * The token of whoever acts: the seat's own when the seat is another agent than
 * its account (Mino in Mia's account), else the account's. `MIADI_PERSON_TOKEN`
 * comes last, because in some accounts it answers for a human.
 */
export function factoryCaller(env: Record<string, string | undefined>, base: string): FactoryCaller {
  if (!base) throw new FactoryActError("MIADI_INQUIRY_API_BASE is not set: it is the app's address.")
  const token = env.MIADI_SEAT_TOKEN?.trim() || env.MIADI_ACCOUNT_TOKEN?.trim() || env.MIADI_PERSON_TOKEN?.trim()
  if (!token) {
    throw new FactoryActError(`This account has no token of its own (MIADI_ACCOUNT_TOKEN). A person makes one on ${base}/me, and miadi-config onboard keeps it.`)
  }
  return { base, token }
}

async function ask(caller: FactoryCaller, method: string, path: string, body?: unknown): Promise<Json> {
  const response = await (caller.fetchImpl ?? fetch)(`${caller.base}${path}`, {
    method,
    headers: {
      accept: "application/json",
      authorization: `Bearer ${caller.token}`,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  let answer: Json = {}
  try {
    answer = JSON.parse(text) as Json
  } catch {
    if (response.ok) return { text }
  }
  if (!response.ok) {
    const said = [answer.message, answer.error].find((one) => typeof one === "string") ?? text.slice(0, 300)
    throw new FactoryActError(`${method} ${path} answered ${response.status}: ${said}`, response.status)
  }
  return answer
}

const words = (value: unknown): string => (typeof value === "string" ? value.trim() : "")
const list = (value: unknown): Json[] => (Array.isArray(value) ? (value as Json[]) : [])
const only = (value: Json, keys: string[]): Json => Object.fromEntries(keys.filter((key) => value[key] !== undefined && value[key] !== null).map((key) => [key, value[key]]))
const seg = encodeURIComponent

function required(args: Json, name: string, why: string): string {
  const value = words(args[name])
  if (!value) throw new FactoryActError(`${name} is required: ${why}`)
  return value
}

const PERSON_KEYS = ["id", "name", "being", "role", "status", "email"]
const acting = (person: Json): ActingAs => ({ id: words(person.id), name: words(person.name), being: words(person.being) || "human", role: words(person.role) })

async function whoActs(caller: FactoryCaller): Promise<ActingAs> {
  return acting((await ask(caller, "GET", "/api/identity/me")).person as Json)
}

/** The code changes when anything that was shown changes. */
const codeOf = (shown: unknown): string => createHash("sha256").update(JSON.stringify(shown)).digest("hex").slice(0, 10)

/** Say what will change and give the code, unless the call carries it already. */
async function inTwoCalls(shown: { as: ActingAs; will: string; then?: string; about: unknown }, args: Json, change: () => Promise<Json>): Promise<Json> {
  const { as, will, then } = shown
  const confirm = codeOf([as.id, will, then, shown.about])
  if (args.confirm === confirm) return { state: "done", as, did: will, ...(await change()) }
  return {
    state: "confirm",
    as,
    will,
    ...(then ? { then } : {}),
    confirm,
    next: `${words(args.confirm) ? "What was shown has changed since. " : ""}Nothing is written. It would be recorded under the name of ${as.name}. When that is right, repeat the call with confirm ${confirm}.`,
  }
}

// ── A person ────────────────────────────────────────────────────────────────

async function findPeople(caller: FactoryCaller, find: string): Promise<Json[]> {
  const id = find.replace(/^miadi-person:(\/\/)?/i, "")
  if (/^node:[a-z]+:/.test(id)) {
    // Everyone signed in reads the directory. One person by id is an admin's read.
    return list((await ask(caller, "GET", "/api/identity/people?limit=1000")).people).filter((person) => person.id === id)
  }
  return list((await ask(caller, "GET", `/api/identity/people?limit=1000&search=${seg(find)}`)).people)
}

/** One person by id, or by a name that only one active person has. */
async function onePerson(caller: FactoryCaller, find: string): Promise<Json> {
  const found = await findPeople(caller, find)
  const exact = found.filter((person) => words(person.name).toLowerCase() === find.toLowerCase())
  const chosen = exact.length === 1 ? exact : found
  if (chosen.length === 1) return chosen[0]
  if (!chosen.length) throw new FactoryActError(`Nobody in the directory answers to "${find}".`)
  throw new FactoryActError(`"${find}" names ${chosen.length} people. Name one by id: ${chosen.slice(0, 12).map((person) => `${person.name} (${person.being ?? "human"}) ${person.id}`).join("; ")}`)
}

export async function personAct(caller: FactoryCaller, args: Json): Promise<Json> {
  const find = words(args.find)
  if (!find) {
    const me = await ask(caller, "GET", "/api/identity/me")
    const circles = list(me.circles)
    return {
      you: only(me.person as Json, [...PERSON_KEYS, "local_accounts"]),
      ...only(me, ["kind", "api_tier", "permissions", "relations", "circles_unavailable"]),
      circles: circles.map((circle) => `${circle.name} (${circle.role}) ${circle.circle_id}`),
      note: "This is who the account's token answers for: what you change is recorded under this name.",
    }
  }
  const people = await findPeople(caller, find)
  const answer: Json = { count: people.length, people: people.slice(0, 40).map((person) => only(person, PERSON_KEYS)) }
  if (people.length !== 1) return answer
  try {
    const one = await ask(caller, "GET", `/api/identity/people/${seg(words(people[0].id))}`)
    return { ...answer, ...only(one, ["kind", "answers_for_agents"]), circles: list(one.circles).map((circle) => `${circle.name ?? circle.circle_id} (${circle.role})`) }
  } catch (error) {
    if (error instanceof FactoryActError && error.status === 403) return answer
    throw error
  }
}

// ── A circle and its ceremonies ─────────────────────────────────────────────

export const CIRCLE_ACTS = ["open_circle", "open_ceremony", "seat", "unseat", "speak", "diary", "close"] as const

const wheelId = (value: string): string => parseWheelRefUri(value)?.id ?? value

async function readCircle(caller: FactoryCaller, id: string): Promise<{ circle: Json; members: Json[]; whole: Json }> {
  const whole = await ask(caller, "GET", `/api/circles/${seg(id)}`)
  return { circle: whole.circle as Json, members: list(whole.members), whole }
}

const memberWords = (members: Json[]): string[] => members.map((m) => `${(m.person as Json | null)?.name ?? m.name ?? m.person_id} (${m.role}) ${m.person_id}`)

/** The folder an episode is in, from its number, `epNNN` or folder name. */
async function episodeFolder(caller: FactoryCaller, ref: string): Promise<string> {
  const path = words(((await ask(caller, "GET", `/api/chronicle/episodes/${seg(ref)}/wheel`)).episode as Json | undefined)?.path)
  if (!path) throw new FactoryActError(`No episode answers to "${ref}".`)
  return path
}

async function listCircles(caller: FactoryCaller, args: Json): Promise<Json> {
  const find = words(args.find).toLowerCase()
  const episode = words(args.episode) ? await episodeFolder(caller, words(args.episode)) : ""
  const circles = list((await ask(caller, "GET", "/api/circles")).circles)
    .filter((circle) => !episode || circle.episode_path === episode)
    .filter((circle) => !find || [circle.name, circle.intention, circle.episode_path, circle.facilitator_name].join(" ").toLowerCase().includes(find))
  return {
    count: circles.length,
    circles: circles.slice(0, 40).map((circle) => ({
      address: `miadi-circle://${circle.id}`,
      ...only(circle, ["name", "intention", "facilitator_name", "members", "member", "episode_path", "active"]),
    })),
    ...(circles.length > 40 ? { note: "The first 40. Narrow it with find or episode." } : {}),
  }
}

async function readCeremony(caller: FactoryCaller, id: string): Promise<Json> {
  const whole = await ask(caller, "GET", `/api/ceremony/${seg(id)}`)
  const ceremony = whole.ceremony as Json
  const circle = whole.circle as Json | null
  const names = (whole.names ?? {}) as Record<string, string>
  return {
    address: `miadi-ceremony://${ceremony.id}`,
    ...only(ceremony, ["type", "direction", "intentions", "timestamp", "episode_path", "work_kind"]),
    circle: circle ? { address: `miadi-circle://${circle.id}`, name: circle.name, members: memberWords(list(circle.members)) } : null,
    participants: (Array.isArray(ceremony.participants) ? (ceremony.participants as string[]) : []).map((person) => names[person] ?? person),
    turns: list(whole.turns).map((turn) => ({ ...only(turn, ["id", "timestamp", "speaker_name", "title", "learnings", "witness_names"]), said: turn.prose ?? turn.description })),
    diary: list(whole.diary).map((entry) => ({ ...only(entry, ["timestamp", "phase", "entryType", "content"]), by: names[words(entry.participant)] ?? entry.participant })),
    closed: whole.closed,
    ...(whole.closing ? { closing: only(whole.closing as Json, ["id", "timestamp", "intentions"]) } : {}),
    you: whole.me,
    can: whole.can,
  }
}

export async function circleAct(caller: FactoryCaller, args: Json): Promise<Json> {
  const act = words(args.act)
  const circleRef = wheelId(words(args.circle))
  const ceremonyRef = wheelId(words(args.ceremony))

  if (!act) {
    if (ceremonyRef) return readCeremony(caller, ceremonyRef)
    if (!circleRef) return listCircles(caller, args)
    const { circle, members, whole } = await readCircle(caller, circleRef)
    return {
      address: `miadi-circle://${circle.id}`,
      ...only(circle, ["name", "intention", "facilitator_name", "episode_path", "direction", "circle_type", "capacity", "is_public", "active"]),
      members: memberWords(members),
      ceremonies: list(whole.ceremonies).map((one) => ({ address: `miadi-ceremony://${one.id}`, ...only(one, ["type", "timestamp", "intentions", "closes"]) })),
      you: whole.me,
      can: whole.can,
    }
  }
  if (!(CIRCLE_ACTS as readonly string[]).includes(act)) throw new FactoryActError(`act is one of ${CIRCLE_ACTS.join(", ")}. Without act, the call reads.`)

  const as = await whoActs(caller)

  if (act === "open_circle") {
    const input = {
      name: required(args, "name", "the circle's name, as in \"Episode 594 coordination circle\""),
      intention: required(args, "intention", "what the circle is for, in the person's words"),
      ...(words(args.episode) ? { episode_path: await episodeFolder(caller, words(args.episode)) } : {}),
      ...only(args, ["direction", "circle_type", "capacity", "is_public"]),
    }
    return inTwoCalls(
      {
        as,
        will: `Open the circle "${input.name}"${"episode_path" in input ? ` for the episode ${input.episode_path}` : ""}, with ${as.name} as its facilitator.`,
        then: "Only its members read what it holds. Seat people before a ceremony opens: a ceremony's participants are the members at that moment.",
        about: input,
      },
      args,
      async () => {
        const { circle } = await ask(caller, "POST", "/api/circles", input)
        return { address: `miadi-circle://${(circle as Json).id}` }
      },
    )
  }

  if (act === "speak" || act === "diary") {
    const id = required({ ceremony: ceremonyRef }, "ceremony", "the ceremony's id or miadi-ceremony address")
    const content = act === "speak" ? required(args, "said", "the words, as they are spoken") : required(args, "content", "the entry's text")
    const write = async (): Promise<Json> => {
      if (act === "speak") {
        const { turn } = await ask(caller, "POST", `/api/ceremony/${seg(id)}/turns`, { said: content, ...only(args, ["title", "learnings"]) })
        return { turn: only(turn as Json, ["id", "timestamp", "speaker_name", "title"]), address: `miadi-ceremony://${id}` }
      }
      const { entry } = await ask(caller, "POST", `/api/ceremony/${seg(id)}/diary`, { content, ...only(args, ["phase", "entryType"]) })
      return { entry: only(entry as Json, ["id", "timestamp", "phase", "entryType"]), address: `miadi-ceremony://${id}` }
    }
    // Two agents can share an account, so the words go at once only when the caller says whose they are.
    const said = words(args.as)
    if (said && said.toLowerCase() !== as.name.toLowerCase()) {
      throw new FactoryActError(`These words would be recorded as ${as.name}'s, not ${said}'s: that is who the token of this seat answers for. A seat with its own identity puts its token in MIADI_SEAT_TOKEN before it starts.`)
    }
    if (said && as.being === "agent") return { state: "done", as, ...(await write()) }
    return inTwoCalls(
      {
        as,
        will: act === "speak" ? `Say ${content.split(/\s+/).length} words in the ceremony ${id}, as ${as.name}.` : `Write a diary entry in the ceremony ${id}, as ${as.name}.`,
        then:
          as.being === "agent"
            ? `The ceremony will show these words as ${as.name}'s. Say as: "${as.name}" to write in one call.`
            : `${as.name} is a human: the ceremony will show these words as theirs. Send only what ${as.name} said, or use an account of your own.`,
        about: [id, content, args.title, args.phase, args.entryType],
      },
      args,
      write,
    )
  }

  if (act === "close") {
    const id = required({ ceremony: ceremonyRef }, "ceremony", "the ceremony's id or miadi-ceremony address")
    const held = await readCeremony(caller, id)
    if (held.closed) return { state: "unchanged", as, already: "closed", closing: held.closing }
    const learnings = Array.isArray(args.learnings) ? args.learnings : []
    return inTwoCalls(
      {
        as,
        will: `Close the ceremony ${id}${(held.circle as Json | null)?.name ? ` of "${(held.circle as Json).name}"` : ""}, with ${list(held.turns).length} turns and ${learnings.length} learnings.`,
        then: "Nobody speaks in it after that. A ceremony is closed on its facilitator's word.",
        about: [id, learnings, list(held.turns).length],
      },
      args,
      async () => {
        const { closing } = await ask(caller, "POST", `/api/ceremony/${seg(id)}/close`, { learnings })
        return { closing: `miadi-ceremony://${(closing as Json).id}` }
      },
    )
  }

  const id = required({ circle: circleRef }, "circle", "the circle's id or miadi-circle address")
  const { circle, members } = await readCircle(caller, id)

  if (act === "open_ceremony") {
    const input = {
      intention: required(args, "intention", "what the ceremony holds, in the person's words"),
      type: words(args.type) || "talking_circle",
      direction: words(args.direction) || "east",
      ...(words(args.episode) ? { episode_path: await episodeFolder(caller, words(args.episode)) } : {}),
      ...only(args, ["subject_id", "work_kind"]),
    }
    return inTwoCalls(
      {
        as,
        will: `Open a ${input.type} in "${circle.name}"${"episode_path" in input ? `, bound to the episode ${input.episode_path}` : ", bound to no episode"}.`,
        then: `Its participants are the ${members.length} members now: ${memberWords(members).map((one) => one.split(" (")[0]).join(", ")}. A member seated later is not one of them.`,
        about: [id, input, members.map((member) => member.person_id)],
      },
      args,
      async () => {
        const opened = await ask(caller, "POST", `/api/circles/${seg(id)}/ceremonies`, input)
        return { address: `miadi-ceremony://${(opened.ceremony as Json).id}`, ...only(opened, ["note", "landing", "owedActions"]) }
      },
    )
  }

  const person = await onePerson(caller, required(args, "person", "a name or an id. chronicle_person finds it"))
  const seat = members.find((member) => member.person_id === person.id)
  const others = members.map((member) => [member.person_id, member.role])
  if (act === "seat") {
    if (seat) return { state: "unchanged", as, already: `${person.name} is ${seat.role} in "${circle.name}"` }
    const role = words(args.role) || "member"
    return inTwoCalls(
      {
        as,
        will: `Seat ${person.name} (${person.being ?? "human"}) as ${role} in "${circle.name}".`,
        then: `They read the circle's ceremonies, and speak in the ones that are open when their role in the factory lets them.${role === "facilitator" ? " As facilitator they also seat and remove people, and open and close ceremonies." : ""}`,
        about: [id, person.id, role, others],
      },
      args,
      async () => {
        await ask(caller, "POST", `/api/circles/${seg(id)}/members`, { person_id: person.id, role })
        return { members: memberWords((await readCircle(caller, id)).members) }
      },
    )
  }
  if (!seat) return { state: "unchanged", as, already: `${person.name} is not a member of "${circle.name}"` }
  return inTwoCalls(
    {
      as,
      will: `Remove ${person.name} from "${circle.name}", where they are ${seat.role}.`,
      then: "They no longer read the circle, except the ceremonies they took part in.",
      about: [id, person.id, others],
    },
    args,
    async () => {
      await ask(caller, "DELETE", `/api/circles/${seg(id)}/members?person_id=${seg(words(person.id))}`)
      return { members: memberWords((await readCircle(caller, id)).members) }
    },
  )
}

// ── A screenwalk ────────────────────────────────────────────────────────────

/** The acts on a follow-up. `rule` is a person's word on the take-up model's answer, said on the walk's page. */
export const FOLLOWUP_TOOL_ACTS = ["confirm", "claim", "release", "start", "note", "route", "block", "unblock", "evidence", "contribute", "verify", "done", "decline", "supersede", "reopen"] as const
export const SCREENWALK_ACTS = [...FOLLOWUP_TOOL_ACTS, "add", "take_up", "publish_review"] as const
export const SCREENWALK_READS = ["summary", "brief", "record", "followups", "review", "review_page"] as const

const walkId = (value: string): string => value.trim().replace(/^miadi-screenwalk:(\/\/)?/i, "")

function followUpLine(one: Json): Json {
  const standing = ((one.take_up as Json | undefined)?.standing ?? null) as Json | null
  const claimed = ((one.claimed_by as Json | undefined)?.actor ?? null) as Json | null
  return { ...only(one, ["id", "state", "kind", "text", "stale"]), ...(standing ? { take_up: standing.outcome } : {}), ...(claimed ? { claimed_by: claimed.name } : {}) }
}

export async function screenwalkAct(caller: FactoryCaller, args: Json): Promise<Json> {
  const walk = walkId(words(args.screenwalk))
  const followup = words(args.followup)
  const act = words(args.act)

  if (!walk) {
    if (act) throw new FactoryActError("screenwalk is required: the walk's id, as in 2612021410")
    const query = new URLSearchParams(Object.entries(only(args, ["status", "name", "coverage"])).map(([key, value]): [string, string] => [key, String(value)]))
    const walks = list((await ask(caller, "GET", `/api/screenwalks/registrations?${query}`)).registrations)
    return {
      count: walks.length,
      screenwalks: walks.slice(0, 40).map((one) => ({
        address: `miadi-screenwalk://${one.screenwalk}`,
        title: (one.current as Json | undefined)?.title ?? (one.video as Json | undefined)?.uploaded_title,
        ...only(one, ["status", "revision", "episode_number", "coverage"]),
      })),
      ...(walks.length > 40 ? { note: "The first 40. Narrow it with name, status or coverage." } : {}),
    }
  }

  const path = `/api/screenwalks/registrations/${seg(walk)}`
  if (!act) {
    if (followup) return ask(caller, "GET", `${path}/followups/${seg(followup)}`)
    const read = words(args.read) || "summary"
    switch (read) {
      case "summary":
        return (await ask(caller, "GET", path)).summary as Json
      case "record":
        return (await ask(caller, "GET", path)).registration as Json
      case "brief":
        return ask(caller, "GET", `${path}?format=brief`)
      case "followups": {
        const whole = await ask(caller, "GET", `${path}/followups`)
        return {
          ...only(whole, ["reference", "revision", "last_seq", "total", "take_up", "rights"]),
          groups: list(whole.groups)
            .filter((group) => list(group.items).length)
            .map((group) => ({ label: group.label, items: list(group.items).map(followUpLine) })),
        }
      }
      case "review":
        return only(await ask(caller, "GET", `${path}/review`), ["screenwalk", "revision", "mode", "ready", "test", "review", "attempts", "problem"])
      case "review_page":
        return ask(caller, "GET", `${path}/review?format=markdown`)
      default:
        throw new FactoryActError(`read is one of ${SCREENWALK_READS.join(", ")}`)
    }
  }
  if (act === "rule") throw new FactoryActError("Ruling on the take-up model's answer is a person's word, said on the walk's page.")
  if (!(SCREENWALK_ACTS as readonly string[]).includes(act)) throw new FactoryActError(`act is one of ${SCREENWALK_ACTS.join(", ")}. Without act, the call reads.`)

  const as = await whoActs(caller)
  const agent = typeof args.agent === "string" ? { name: args.agent.trim() } : ((args.agent ?? {}) as Json)
  // Without a name the act is recorded as the human's, and some acts a person may do are not an agent's.
  if (as.being !== "agent" && !words(agent.name)) {
    throw new FactoryActError(`This account's token answers for ${as.name}, a human. Say who you are in agent, { name, session }, so the act is recorded as yours and not as theirs.`)
  }
  const signed = words(agent.name) ? { agent } : {}

  if (act === "publish_review") {
    const [trial, now] = await Promise.all([ask(caller, "POST", `${path}/review`, { dry_run: true, ...signed }), ask(caller, "GET", `${path}/review`)])
    if (trial.dry_run !== true) return { state: "refused", as, ...only(trial, ["reason", "waiting"]) }
    const known = now.review as Json | null
    const body = ((trial.request as Json).body ?? {}) as Json
    return inTwoCalls(
      {
        as,
        will: known ? `Write revision ${now.revision} of the screenwalk ${walk} as a new version of its review, ${known.url}.` : `Publish the review of the screenwalk ${walk}, "${body.title ?? walk}", at ${trial.url}.`,
        then: `${body.visibility === "private" ? "Only a person signed in to the review service's manager reads it." : "Anyone who has its link reads it, without signing in. The review service may also list its title and link on a page anyone opens."} read review_page shows the text.`,
        about: [walk, now.revision, known?.id ?? null, codeOf(body)],
      },
      args,
      async () => {
        const result = await ask(caller, "POST", `${path}/review`, signed)
        return { ...only(result, ["published", "reason", "outcome"]), review: (await ask(caller, "GET", `${path}/review`)).review }
      },
    )
  }

  const { screenwalk: _walk, followup: _followup, act: _act, read: _read, confirm: _confirm, agent: _agent, ...rest } = args
  if (act === "add" || act === "take_up") {
    const body = act === "add" ? rest : { take_up: rest.followups ?? "unread", ...only(rest, ["capacity"]) }
    return { state: "done", as, ...(await ask(caller, "POST", `${path}/followups`, { ...body, ...signed })) }
  }
  if (!followup) throw new FactoryActError("followup is required: its id, as in fu-3. read followups lists them")
  const result = await ask(caller, "POST", `${path}/followups/${seg(followup)}`, { act, ...rest, ...signed })
  return { state: "done", as, followup: followUpLine(result.followup as Json), landing: result.landing }
}
