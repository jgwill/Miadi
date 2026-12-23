#!/usr/bin/env node
/**
 * The factory's act decision, through @medicine-wheel/fire-keeper (jgwill/Miadi#753,
 * jgwill/medicine-wheel#207).
 *
 * Before a seat raises a gate on an act, it asks whose act it is and whether the work is
 * already out. An act that is its owner's own, or that the owner already put out, goes
 * with a notice; an act that belongs to another person asks that person. Each person's
 * answer is written as a ruling beside the decision it judged, in the shape of the Jev
 * study's S5 (miadi-chronicle://564, jev-study-261026.md).
 *
 *   node scripts/firekeeper/act-decision.mjs decide --owner <person> --acting-for <person> \
 *        --subject "<the act>" [--already-out] [--wait-asked-by <person>] [--by "<seat>"]
 *   node scripts/firekeeper/act-decision.mjs rule --on <decision id> --verdict <act|hold|deepen|return|defer|no> \
 *        --words "<verbatim>" --source <question-box|spoken|circle-turn|thumb> --by "<person>" [--judged "<draft or card>"]
 *   node scripts/firekeeper/act-decision.mjs report
 *
 * Ledger: ~/.miadi/decisions/fire-keeper.jsonl, or FIRE_KEEPER_LEDGER.
 * A wait a person asked for (Jerry, 2026-12-15: nothing pushed, published, merged or spent
 * without his exact word, miadi-chronicle://596 briefs/1-status.md) is not in the package:
 * --wait-asked-by asks that person whatever else is true. It judges whose act it is and
 * nothing else: a deletion, a credential, money, a new name or an outside audience stays
 * with the person who owns it.
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import { parseArgs } from "node:util"
import { permissionEscalation, RulingsStore, parseRulings, rulingToLine } from "@medicine-wheel/fire-keeper"
import { ranIn } from "../lib/ran-in.mjs"

const CLASS = "permission-escalation"
const require = createRequire(import.meta.url)
// The package exports only its entry, so its version is read beside it.
const PACKAGE_JSON = join(dirname(require.resolve("@medicine-wheel/fire-keeper")), "..", "package.json")
const MODEL = `@medicine-wheel/fire-keeper@${JSON.parse(readFileSync(PACKAGE_JSON, "utf8")).version}`
const LEDGER = process.env.FIRE_KEEPER_LEDGER || join(homedir(), ".miadi", "decisions", "fire-keeper.jsonl")

function fail(message, code = 2) {
  process.stderr.write(`${message}\n`)
  process.exit(code)
}

function ledgerText() {
  return existsSync(LEDGER) ? readFileSync(LEDGER, "utf8") : ""
}

function append(line) {
  mkdirSync(dirname(LEDGER), { recursive: true })
  appendFileSync(LEDGER, line.endsWith("\n") ? line : `${line}\n`)
}

function decisions() {
  const out = new Map()
  for (const line of ledgerText().split("\n")) {
    if (!line.trim()) continue
    try {
      const o = JSON.parse(line)
      if (o.kind === "decision" && typeof o.id === "string") out.set(o.id, o)
    } catch {}
  }
  return out
}

function decide(v) {
  if (!v.owner || !v["acting-for"] || !v.subject) fail("decide needs --owner, --acting-for and --subject")
  const stamp = new Date().toISOString()
  const id = `fk-${stamp.replace(/\D/g, "").slice(0, 17)}`
  const r = permissionEscalation("propose", "act", {
    owner: v.owner,
    actingFor: v["acting-for"],
    alreadyOut: Boolean(v["already-out"]),
    decisionId: id,
  })
  const wait = v["wait-asked-by"]
  if (wait) Object.assign(r, { humanRequired: true, allowed: false, askOf: wait, notify: false, reason: `${wait} asked to be asked before this kind of act: ask ${wait}` })
  const outcome = r.humanRequired ? "ask" : "act"
  append(JSON.stringify({
    kind: "decision", id, at: stamp, model: MODEL, class: CLASS,
    subject: v.subject, owner: v.owner, acting_for: v["acting-for"], already_out: Boolean(v["already-out"]),
    wait_asked_by: wait || null, outcome, whose_act: r.whoseAct, ask_of: r.askOf, notify: r.notify, reason: r.reason,
    by: v.by || process.env.STATELOOM_AGENT_NAME || null,
    ...ranIn(),
  }))
  const answer = outcome === "ask" ? `ask ${r.askOf}` : `act, and tell ${v.owner}`
  process.stdout.write(`answer ${answer} · ${r.reason}\n${MODEL} · ${id}\n`)
  if (outcome === "ask") {
    process.stdout.write(`when ${r.askOf} answers: act-decision.mjs rule --on ${id} --verdict <act|hold|deepen|return|defer|no> --words "<verbatim>" --source <question-box|spoken|circle-turn|thumb> --by "${r.askOf}"\n`)
  }
}

function rule(v) {
  if (!v.on) fail("rule needs --on <decision id>")
  const decision = decisions().get(v.on)
  if (!decision) fail(`no decision ${v.on} in ${LEDGER}`)
  const store = new RulingsStore(parseRulings(ledgerText()))
  let ruling
  try {
    ruling = store.record({
      decisionId: v.on, class: decision.class || CLASS, verdict: v.verdict, words: v.words ?? "",
      source: v.source, by: v.by, judged: v.judged ?? decision.subject ?? null, decided: decision.outcome,
    })
  } catch (error) {
    fail(error.message)
  }
  append(rulingToLine(ruling))
  process.stdout.write(`ruling ${ruling.verdict} by ${ruling.by} on ${v.on}, kept beside it in ${LEDGER}\n`)
}

function report() {
  const store = new RulingsStore(parseRulings(ledgerText()))
  const all = [...decisions().values()]
  const asked = all.filter((d) => d.outcome === "ask").length
  const a = store.agreement(CLASS)
  const rate = a.rate === null ? "none yet" : `${a.agreed}/${a.counted} (${Math.round(a.rate * 100)}%)`
  process.stdout.write(`${all.length} decisions, ${asked} asked a person, ${all.length - asked} acted with a notice\n`)
  process.stdout.write(`${a.counted} rulings in ${CLASS}; agreement ${rate}; ${a.ready ? "enough to report a bar, which a person sets" : `a bar is reported after 20`}\n`)
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    owner: { type: "string" }, "acting-for": { type: "string" }, subject: { type: "string" },
    "already-out": { type: "boolean" }, "wait-asked-by": { type: "string" }, by: { type: "string" }, on: { type: "string" },
    verdict: { type: "string" }, words: { type: "string" }, source: { type: "string" }, judged: { type: "string" },
  },
})

const command = positionals[0]
if (command === "decide") decide(values)
else if (command === "rule") rule(values)
else if (command === "report") report()
else fail("usage: act-decision.mjs decide|rule|report (see the file's header)")
