// The binding between a vessel and its source pane, and the author on a mark —
// proven against fetchReply/mark/deliver with FAKE binaries on PATH: a `tmux`
// that answers display-message from a table, a review script that records its
// argv, a `plannotator-tui` that prints a one-mark review and appends a record
// to a store under a temp dir. Nothing live is touched.
//
// Run:  cd packages/tide && npm test

import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, readdirSync, writeFileSync, chmodSync, readFileSync, rmSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  deliver,
  fetchReply,
  mark,
  findStoreFile,
  readSourceIdentity,
  resetPlannotatorBinCache,
  SOURCE_FILE,
} from "../src/annotate"
import { TideError } from "../src/errors"

let root: string
let bin: string
let vessels: string
let store: string
let argvLog: string
const savedEnv: Record<string, string | undefined> = {}

function fake(name: string, body: string): string {
  const p = join(bin, name)
  writeFileSync(p, `#!/usr/bin/env bash\n${body}\n`)
  chmodSync(p, 0o755)
  return p
}

before(() => {
  root = mkdtempSync(join(tmpdir(), "tide-annotate-deliver-"))
  bin = join(root, "bin")
  vessels = join(root, "vessels")
  store = join(root, "store")
  argvLog = join(root, "argv.log")
  mkdirSync(bin)
  mkdirSync(vessels, { recursive: true })
  mkdirSync(store, { recursive: true })

  // tmux: identity table keyed by target. %64 and its session name both resolve
  // to %64; %110 is another pane; anything else is "no such pane".
  fake("tmux", `
if [ "$1" = "display-message" ]; then
  t="$4"
  case "$t" in
    %64|gaia-11) printf '%%64\\tgaia-11\\t0\\t0\\t972543\\n' ;;
    %110|scratch) printf '%%110\\tscratch\\t0\\t0\\t898141\\n' ;;
    *) echo "can't find pane: $t" >&2; exit 1 ;;
  esac
  exit 0
fi
echo "unexpected tmux argv: $*" >&2; exit 2`)

  // review script: --no-tui fetch writes reply.md under $PLANNOTATOR_TMUX_REVIEW_DIR
  // and prints the same ok-lines the real script prints; --from-file records argv.
  fake("review.sh", `
printf '%s\\n' "$*" >> "${argvLog}"
if printf '%s\\n' "$@" | grep -qx -- '--from-file'; then
  echo " ok pasted 1 annotation(s) into somewhere" >&2
  exit 0
fi
d="$PLANNOTATOR_TMUX_REVIEW_DIR/260912-000000-$1"
mkdir -p "$d"
printf '# reply\\n\\nfirst block\\n' > "$d/reply.md"
echo " ok agent 973725 (claude)" >&2
echo " ok transcript host claude, cwd /a/src/gaia/linux_migration" >&2
echo "  ! no annotations on that document — nothing to deliver" >&2
exit 0`)

  // plannotator-tui: --blocks lists one block; --annotate* appends an unattributed
  // record for the doc under the store (slug/doc/annotations.json); --export
  // prints one annotation per record.
  fake("plannotator-tui", `
cmd="$1"; doc="$2"
h="$(printf '%s' "$doc" | md5sum | cut -c1-8)"
rec="${store}/slug/doc-$h/annotations.json"
case "$cmd" in
  --blocks) printf '   0 Heading    row     0  # reply\\n   1 Paragraph  row     2  first block\\n' ;;
  --annotate|--annotate-block)
    mkdir -p "$(dirname "$rec")"
    if [ ! -f "$rec" ]; then printf '{"path":"%s","annotations":[]}' "$doc" > "$rec"; fi
    python3 - "$rec" "$3" <<'PY'
import json,sys,time
p=sys.argv[1]; d=json.load(open(p))
d["annotations"].append({"id":"local_%x"%int(time.time()*1e6),"document_id":"","anchor":{},"body":sys.argv[2],"author":None,"state":"open","replies":[]})
json.dump(d,open(p,"w"),indent=2)
PY
    ;;
  --export)
    if [ -f "$rec" ]; then
      python3 - "$rec" <<'PY'
import json,sys
d=json.load(open(sys.argv[1]))
print("# Annotations on reply.md")
for i,a in enumerate(d["annotations"],1):
    print(f"\\n## Annotation {i} (line 1)\\nComment on: \\"x\\"\\n> {a['body']}")
PY
    else echo "No annotations."; fi ;;
  *) echo "unexpected: $*" >&2; exit 2 ;;
esac`)

  for (const k of ["PATH", "TIDE_TMUX_BIN", "PLANNOTATOR_TUI_BIN", "PLANNOTATOR_TMUX_REVIEW_SCRIPT", "PLANNOTATOR_TMUX_REVIEW_DIR", "PLANNOTATOR_STORE_DIR"]) {
    savedEnv[k] = process.env[k]
  }
  process.env.PATH = `${bin}:${process.env.PATH ?? ""}`
  process.env.TIDE_TMUX_BIN = join(bin, "tmux")
  process.env.PLANNOTATOR_TUI_BIN = join(bin, "plannotator-tui")
  process.env.PLANNOTATOR_TMUX_REVIEW_SCRIPT = join(bin, "review.sh")
  process.env.PLANNOTATOR_TMUX_REVIEW_DIR = vessels
  process.env.PLANNOTATOR_STORE_DIR = store
  resetPlannotatorBinCache()
})

after(() => {
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k]
    else process.env[k] = v
  }
  resetPlannotatorBinCache()
  rmSync(root, { recursive: true, force: true })
})

const author = { id: "mia@ilex", name: "Mia" }

test("fetchReply: the vessel remembers its source pane, with the agent the script named", async () => {
  const f = await fetchReply("%64")
  assert.ok(existsSync(join(f.vessel, SOURCE_FILE)))
  const s = await readSourceIdentity(f.doc)
  assert.ok(s)
  assert.equal(s.pane_id, "%64")
  assert.equal(s.session_name, "gaia-11")
  assert.equal(s.target, "%64")
  assert.equal(s.agent_pid, "973725")
  assert.equal(s.host, "claude")
  assert.equal(s.cwd, "/a/src/gaia/linux_migration")
  assert.equal(f.blocks.length, 2)
})

test("fetchReply: a target tmux does not know is refused before the script runs", async () => {
  await assert.rejects(() => fetchReply("%999"), (e: unknown) => e instanceof TideError && /no such tmux pane/.test(e.message))
})

test("mark: the new record carries author and author_name; earlier records are left as they were", async () => {
  const f = await fetchReply("%64")
  const m1 = await mark(f.doc, { block: 1, text: "first note", author })
  assert.equal(m1.count, 1)
  assert.equal(m1.stamped, 1)
  const recPath = await findStoreFile(f.doc, store)
  assert.ok(recPath, "the record is found by its path field, not by rebuilding the slug")
  const rec = JSON.parse(readFileSync(recPath, "utf8"))
  assert.equal(rec.annotations[0].author, "mia@ilex")
  assert.equal(rec.annotations[0].author_name, "Mia")
  // an unattributed record that predates a stamped mark stays unattributed
  rec.annotations.push({ id: "local_pre", body: "made in the TUI", author: null })
  writeFileSync(recPath, JSON.stringify(rec))
  const m2 = await mark(f.doc, { block: 1, text: "second note", author: { id: "william@gaia", name: "William" } })
  assert.equal(m2.stamped, 1)
  const rec2 = JSON.parse(readFileSync(recPath, "utf8"))
  const pre = rec2.annotations.find((a: { id: string }) => a.id === "local_pre")
  assert.equal(pre.author, null)
  assert.equal(rec2.annotations.at(-1).author, "william@gaia")
})

test("mark: no author, no mark", async () => {
  const f = await fetchReply("%64")
  await assert.rejects(
    () => mark(f.doc, { block: 1, text: "note" } as never),
    (e: unknown) => e instanceof TideError && /author required/.test(e.message),
  )
  await assert.rejects(
    () => mark(f.doc, { block: 1, text: "note", author: { id: "bad id with spaces", name: "x" } }),
    (e: unknown) => e instanceof TideError && /author required/.test(e.message),
  )
})

test("deliver: refuses a pane other than the one the reply was fetched from — nothing runs", async () => {
  const f = await fetchReply("%64")
  await mark(f.doc, { block: 1, text: "note", author })
  const before = existsSync(argvLog) ? readFileSync(argvLog, "utf8") : ""
  await assert.rejects(
    () => deliver("%110", f.doc),
    (e: unknown) => e instanceof TideError && /fetched from %64 \(gaia-11:0\.0\); %110 is %110 \(scratch:0\.0\)/.test(e.message),
  )
  await assert.rejects(() => deliver("%999", f.doc), (e: unknown) => e instanceof TideError && /is gone/.test(e.message))
  const afterLog = existsSync(argvLog) ? readFileSync(argvLog, "utf8") : ""
  assert.equal(afterLog, before, "the review script must not have been invoked")
})

test("deliver: the same pane under another spelling is accepted, and the script is given the pane id", async () => {
  const f = await fetchReply("%64")
  await mark(f.doc, { block: 1, text: "note", author })
  const d = await deliver("gaia-11", f.doc, { submit: true })
  assert.equal(d.delivered, true)
  assert.equal(d.submitted, true)
  assert.equal(d.source.pane_id, "%64")
  const last = readFileSync(argvLog, "utf8").trim().split("\n").at(-1)
  assert.equal(last, `%64 --from-file ${f.doc} --no-tui --submit`)
  assert.match(d.redeliver, /^\S+review\.sh %64 --from-file /)
})

/** A marked vessel whose source.json says it came from `source`, holding `text`. */
async function vesselFrom(name: string, source: Record<string, string>, text: string): Promise<string> {
  const dir = join(vessels, name)
  mkdirSync(dir, { recursive: true })
  const doc = join(dir, "reply.md")
  writeFileSync(doc, text)
  writeFileSync(join(dir, SOURCE_FILE), JSON.stringify({ target: source.pane_id, ...source, fetched_at: "2026-11-05T00:00:00.000Z" }))
  await mark(doc, { block: 1, text: "note", author })
  return doc
}

const REPLY = "# reply\n\nfirst block\n"

test("deliver: an id tmux gave out again names another pane, and nothing runs (jgwill/Miadi#938)", async () => {
  // Fetched from %110 in another session, before a restart. %110 is now the scratch session.
  const doc = await vesselFrom("reused-id", { pane_id: "%110", session_name: "t8-deepdiver", window_index: "0", pane_index: "0", pane_pid: "1" }, REPLY)
  const before = readFileSync(argvLog, "utf8")
  await assert.rejects(
    () => deliver("%110", doc),
    (e: unknown) => e instanceof TideError && /fetched from %110 \(t8-deepdiver:0\.0\); %110 is %110 \(scratch:0\.0\)/.test(e.message),
  )
  assert.equal(readFileSync(argvLog, "utf8"), before, "the review script must not have been invoked")
})

test("deliver: the same place under a new id delivers to the pane as it is now, and the vessel follows it", async () => {
  // Fetched from %999 in gaia-11:0.0. After a restart gaia-11:0.0 is %64, and its agent holds this reply.
  const doc = await vesselFrom("restored", { pane_id: "%999", session_name: "gaia-11", window_index: "0", pane_index: "0", pane_pid: "1" }, REPLY)
  const d = await deliver("gaia-11", doc)
  assert.equal(d.delivered, true)
  assert.equal(d.source.pane_id, "%64")
  assert.equal(readFileSync(argvLog, "utf8").trim().split("\n").at(-1), `%64 --from-file ${doc} --no-tui`)
  assert.equal((await readSourceIdentity(doc))?.pane_pid, "972543")
  assert.equal((await readSourceIdentity(doc))?.fetched_at, "2026-11-05T00:00:00.000Z")
  // Now one unbroken pane: no reply is read again.
  const lines = readFileSync(argvLog, "utf8").length
  await deliver("gaia-11", doc)
  assert.ok(!readFileSync(argvLog, "utf8").slice(lines).includes("--pick"))
})

test("deliver: the same place with an agent that does not hold the reply is refused, and leaves no copies behind", async () => {
  const doc = await vesselFrom("other-agent", { pane_id: "%999", session_name: "gaia-11", window_index: "0", pane_index: "0", pane_pid: "1" }, "# another reply\n\nnot this one\n")
  const before = readFileSync(argvLog, "utf8")
  const web = join(vessels, "web")
  const runsBefore = existsSync(web) ? readdirSync(web).length : 0
  await assert.rejects(
    () => deliver("gaia-11", doc),
    (e: unknown) => e instanceof TideError && /does not hold it among its last 5 replies/.test(e.message) && /deliver from the terminal/.test(e.message),
  )
  const asked = readFileSync(argvLog, "utf8").slice(before.length)
  assert.equal((asked.match(/--pick/g) ?? []).length, 5, "the five latest replies were read")
  assert.ok(!asked.includes("--from-file"), "nothing was pasted")
  assert.equal((await readSourceIdentity(doc))?.pane_id, "%999", "a refusal does not move the vessel")
  assert.equal(existsSync(web) ? readdirSync(web).length : 0, runsBefore, "the copies read for the proof are removed")
})

test("deliver: a renamed session with the same id and process is one unbroken pane, and no reply is read", async () => {
  const doc = await vesselFrom("renamed", { pane_id: "%64", session_name: "old-name", window_index: "3", pane_index: "2", pane_pid: "972543" }, "# an older reply\n")
  const before = readFileSync(argvLog, "utf8")
  const d = await deliver("%64", doc)
  assert.equal(d.delivered, true)
  assert.ok(!readFileSync(argvLog, "utf8").slice(before.length).includes("--pick"))
})

test("fetchReply: fetching again after a restart reopens the marked vessel and rebinds it", async () => {
  const doc = await vesselFrom("to-reopen", { pane_id: "%998", session_name: "scratch", window_index: "0", pane_index: "0", pane_pid: "2" }, REPLY)
  const f = await fetchReply("%110")
  assert.equal(f.doc, doc)
  assert.equal(f.reopened, true)
  assert.equal(f.source.pane_id, "%110")
  assert.equal((await readSourceIdentity(doc))?.pane_id, "%110")
})

test("deliver: a document without source.json is not delivered by this surface", async () => {
  const dir = join(vessels, "manual-run")
  mkdirSync(dir, { recursive: true })
  const doc = join(dir, "reply.md")
  writeFileSync(doc, "# reply\n\nmade by tan\n")
  await assert.rejects(
    () => deliver("%64", doc),
    (e: unknown) => e instanceof TideError && /no source identity/.test(e.message) && /Deliver it from the terminal/.test(e.message),
  )
})
