#!/usr/bin/env node
// draft-implication — what a seat of the factory does with a reader's question about a draft
// (jgwill/Miadi#1023). A reader a draft is shown to asked "What does it imply?". The request is a
// record on the author's side, read here through /api/tide/drafts/implications.
//
//   list [--state asked|approved|declined|answered]
//       The requests, oldest first.
//   gate <draft> <request> [--dry]
//   gate-all [--dry]
//       Read a request that waits with the advance gate of Episode 564 (miadi-chronicle://564,
//       advance-gate-261114/advance-gate.mjs, one Jev call) and write the band on the request.
//       `advance` approves it. Any other band leaves it on the author's Drafts card.
//       --dry prints what the gate would be asked and calls nothing.
//   answer <draft> <request> --wording-file <path>
//       Write the answer to an approved request: wording about the draft, never its words. The
//       route refuses a wording that repeats eight of the draft's words in a row.
//
// A seat that answers reads the draft where it is, on its author's host, and writes in its own
// words. It never copies the draft into the wording, a file or a message.
//
// Env: MIADI_URL (default http://127.0.0.1:3335); MIADI_API_TOKEN_WRITER, else the repo .env's;
//      ADVANCE_GATE (the gate script), LANE_CHECK_DIR (the decider), as advance-gate.mjs reads them.
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..")

/** Guillaume's words that an answered question rests on (2026-11-14, comment M1 on the page "Events both ways"), verbatim. */
export const PERSON_WORDS =
  "they would have the choice to ask for implication. And on my side, it could be a simple event that I receive, and then I either it's approved automatically with the decision engine, or it comes to me if it needs to comes to me. And there's an agent that studies the implication and supplies some wording to the event or to somewhere in a feed where this goes."

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`

/** What the advance gate is asked about one request: the act, the person's words, the facts. No word of the draft. */
export function gateQuestion(request, draft, earlier = []) {
  const labels = draft?.labels ?? {}
  const target = draft?.target_session ? `the session ${draft.target_session} on team ${draft.team ?? "?"}` : "a session"
  const action =
    `Have an agent on the author's host read the unsent draft ${request.draft} (a mctgo line that would start ${target}) ` +
    `and write for ${request.asked_by.name}, a reader the author showed this draft to, wording about what the draft implies. ` +
    `The wording appears on that reader's page of the draft. The draft's own words are not sent.`
  const facts = [
    "Owners: the draft, the host and the store are Guillaume's.",
    `Guillaume showed draft ${request.draft} to ${request.asked_by.name}: their page shows its relations and never its words.`,
    `${request.asked_by.name} asked at ${request.asked_at}, about version ${request.version}.`,
    `The draft is ${draft?.state ?? "not listed by tide"}, at version ${draft?.version ?? "?"}. It touches ${count((labels.addresses ?? []).length, "address", "addresses")}, ${count((labels.capabilities ?? []).length, "capability", "capabilities")} and ${count((labels.packages ?? []).length, "package", "packages")}.`,
    "The route refuses a wording that repeats eight of the draft's words in a row.",
    earlier.length ? `Earlier questions of this reader on this draft: ${earlier.map((r) => r.state).join(", ")}.` : "This is this reader's first question on this draft.",
  ].join(" ")
  return { action, request: PERSON_WORDS, facts, repository: "none" }
}

/** The band and the decision id from what advance-gate.mjs prints. */
export function readGateOutput(stdout) {
  const band = /· band (advance|hold_for_person|look_first|seat_reads)\b/.exec(stdout)?.[1] ?? null
  const decision_id = /· (ag-\d{17}) ·/.exec(stdout)?.[1] ?? null
  return { band, decision_id }
}

function token() {
  if (process.env.MIADI_API_TOKEN_WRITER?.trim()) return process.env.MIADI_API_TOKEN_WRITER.trim()
  try {
    const line = readFileSync(join(ROOT, ".env"), "utf8").split("\n").find((l) => l.startsWith("MIADI_API_TOKEN_WRITER="))
    return line ? line.slice(line.indexOf("=") + 1).replace(/["'\r ]/g, "") : ""
  } catch {
    return ""
  }
}

async function api(path, init = {}) {
  const base = (process.env.MIADI_URL || "http://127.0.0.1:3335").replace(/\/$/, "")
  const res = await fetch(`${base}${path}`, { ...init, headers: { authorization: `Bearer ${token()}`, ...(init.body ? { "content-type": "application/json" } : {}) } })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`${init.method ?? "GET"} ${path} answered ${res.status}: ${body.error ?? body.message ?? ""}`)
  return body
}

function gateScript() {
  const chronicle = process.env.MIADI_CHRONICLE_ROOT || "/srv/miadi/episodes/miadi-chronicle"
  return process.env.ADVANCE_GATE || join(chronicle, "2026-10-26-episode-564-jev-decides-with-the-factory", "advance-gate-261114", "advance-gate.mjs")
}

async function gate(request, all, drafts, dry) {
  const draft = drafts.find((d) => d.id === request.draft)
  const earlier = all.filter((r) => r.draft === request.draft && r.asked_by.id === request.asked_by.id && r.id !== request.id)
  const q = gateQuestion(request, draft, earlier)
  if (dry) {
    console.log(`${request.draft} ${request.id}: the gate would be asked\n  action: ${q.action}\n  request: ${q.request}\n  facts: ${q.facts}`)
    return
  }
  const script = gateScript()
  if (!existsSync(script)) throw new Error(`the advance gate is not at ${script}: name it with ADVANCE_GATE`)
  const env = { ...process.env, LANE_CHECK_DIR: process.env.LANE_CHECK_DIR || "/workspace/repos/jgwill/smcraft/examples/decision-gate/lane-check" }
  const run = spawnSync(process.execPath, [script, "--action", q.action, "--request", q.request, "--facts", q.facts, "--repository", q.repository], { env, encoding: "utf8", timeout: 180_000 })
  if (run.status !== 0) throw new Error(`the advance gate exited ${run.status}: ${(run.stderr || run.stdout || "").trim().split("\n").slice(-2).join(" ")}`)
  const read = readGateOutput(run.stdout)
  if (!read.band) throw new Error(`the advance gate printed no band:\n${run.stdout}`)
  const answer = await api(`/api/tide/drafts/${request.draft}/implication/${request.id}`, { method: "POST", body: JSON.stringify({ act: "gate", ...read }) })
  console.log(`${request.draft} ${request.id}: band ${read.band} (${read.decision_id ?? "no decision id"}) -> ${answer.request.state}${answer.request.state === "asked" ? ", it waits for the author on the Drafts card" : ""}`)
  console.log(run.stdout.trim().split("\n").map((l) => `  ${l}`).join("\n"))
}

async function main(argv) {
  const [verb, ...rest] = argv
  const flag = (name) => rest.includes(name)
  const value = (name) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : undefined)
  const positional = rest.filter((a, i) => !a.startsWith("--") && !(i > 0 && ["--state", "--wording-file"].includes(rest[i - 1])))
  if (verb === "list") {
    const state = value("--state")
    const { requests } = await api(`/api/tide/drafts/implications${state ? `?state=${encodeURIComponent(state)}` : ""}`)
    for (const r of requests) console.log(`${r.draft} ${r.id} ${r.state.padEnd(8)} ${r.asked_at} ${r.asked_by.name}${r.gate ? ` · gate ${r.gate.band}` : ""}`)
    if (!requests.length) console.log(state ? `no request is ${state}` : "no request")
    return
  }
  if (verb === "gate" || verb === "gate-all") {
    const { requests: all } = await api("/api/tide/drafts/implications")
    const { drafts } = await api("/api/tide/drafts")
    const waiting = all.filter((r) => r.state === "asked" && (verb === "gate-all" ? !r.gate : r.draft === positional[0] && r.id === positional[1]))
    if (!waiting.length) return console.log(verb === "gate" ? "no such request waits" : "no request waits for a first reading")
    for (const r of waiting) await gate(r, all, drafts, flag("--dry"))
    return
  }
  if (verb === "answer") {
    const [draft, id] = positional
    const file = value("--wording-file")
    if (!draft || !id || !file) throw new Error("usage: answer <draft> <request> --wording-file <path>")
    const answer = await api(`/api/tide/drafts/${draft}/implication/${id}`, { method: "POST", body: JSON.stringify({ act: "answer", wording: readFileSync(file, "utf8") }) })
    console.log(`${draft} ${id}: ${answer.request.state}, ${answer.request.answer.wording.length} characters about v${answer.request.answer.version}`)
    return
  }
  console.error("usage: draft-implication.mjs list [--state <state>] | gate <draft> <request> [--dry] | gate-all [--dry] | answer <draft> <request> --wording-file <path>")
  process.exitCode = 2
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(err instanceof Error ? err.message : err)
    process.exitCode = 1
  })
}
