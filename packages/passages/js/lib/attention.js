"use strict"

/**
 * passages attention — the verbs that make the ATTENTION loop whole.
 *
 * William's requirement (2026-08-15, ep332): when an attention.json is
 * created via the toolsets, the WHOLE loop happens — file written, wheel
 * projected, verified reached, receipt recorded — so what needs a human is
 * visible on every surface (Miadi /chronicle reads the file; forgewright
 * reads the wheel) without him opening a terminal or a markdown file.
 *
 * Ownership follows mkepisode's law: passages imports inquiry-weave, never
 * the reverse. The projection lives in @miadi/inquiry-weave (attention-node);
 * the contract lives in @miadi/episodic-memory-schema; this file is only the
 * transaction and its truthful receipt.
 *
 * The file is authoritative. A wheel outage NEVER rolls back the file write —
 * the receipt records `pending` loudly and `attention sync` is the redemption
 * path. A malformed existing store REFUSES the write (never write over a
 * store you could not read).
 */

const fs = require("node:fs/promises")
const path = require("node:path")
const { pathToFileURL } = require("node:url")

const USAGE = `Usage: passages attention <verb> [flags]

Verbs:
  add     --episode <ref> --question <text> [--unlocks <text>] [--id <id>]
          [--depth <ref>]...     raise an item (state: open) + project to the wheel
  answer  --episode <ref> --id <id> --answer <text>
                                 answer an item + project the new state
  list    [--episode <ref>] [--open]
                                 read items (all episodes when no --episode)
  sync    (--episode <ref> | --all)
                                 re-project file state onto the wheel; redeem pending

Env: MIADI_CHRONICLE_ROOT (vessel root) · MIADI_CHRONICLE_MW_URL, then the
legacy MW_API_URL_OVERRIDE / MW_API_URL (the wheel, in that order). Without a
wheel url the file still writes and the receipt says pending.

Exit codes: 0 done+verified · 3 file written but wheel leg pending · 2 usage · 1 error
`

const RECEIPT_FILE = ".mw-attention.json"

function describeError(error) {
  return error instanceof Error ? error.message : String(error)
}

function isMissingPackage(error, name) {
  return (
    error &&
    (error.code === "ERR_MODULE_NOT_FOUND" || error.code === "MODULE_NOT_FOUND") &&
    String(error.message || "").includes(name)
  )
}

async function loadSibling(name, sibling, importModule) {
  try {
    return await importModule(name)
  } catch (error) {
    if (!isMissingPackage(error, name)) throw error
    const p = path.resolve(__dirname, sibling)
    return importModule(pathToFileURL(p).href)
  }
}

async function loadInquiryWeave(importModule = (s) => import(s)) {
  return loadSibling("@miadi/inquiry-weave", "../../../inquiry-weave/dist/index.js", importModule)
}

async function loadSchema(importModule = (s) => import(s)) {
  return loadSibling(
    "@miadi/episodic-memory-schema",
    "../../../episodic-memory-schema/dist/index.js",
    importModule,
  )
}

/**
 * `MIADI_CHRONICLE_MW_URL` is the wheel variable of record and is read FIRST.
 * `MW_API_URL_OVERRIDE` and `MW_API_URL` are legacy fallbacks only.
 */
function wheelUrl(env) {
  return env.MIADI_CHRONICLE_MW_URL || env.MW_API_URL_OVERRIDE || env.MW_API_URL || ""
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .split("-")
    .slice(0, 6)
    .join("-")
}

function parseFlags(argv) {
  const out = { depth: [], _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    const take = () => {
      i++
      if (i >= argv.length) throw new UsageError(`flag ${a} needs a value`)
      return argv[i]
    }
    if (a === "--episode" || a === "-e") out.episode = take()
    else if (a === "--question" || a === "-q") out.question = take()
    else if (a === "--unlocks" || a === "-u") out.unlocks = take()
    else if (a === "--answer") out.answer = take()
    else if (a === "--id") out.id = take()
    else if (a === "--asked") out.asked = take()
    else if (a === "--depth") out.depth.push(take())
    else if (a === "--open") out.open = true
    else if (a === "--all") out.all = true
    else if (a === "--chronicle-root") out.chronicleRoot = take()
    else if (a === "-h" || a === "--help") out.help = true
    else out._.push(a)
  }
  return out
}

class UsageError extends Error {}

async function readStoreFile(schema, dir) {
  const file = path.join(dir, schema.ATTENTION_FILE)
  let raw
  try {
    raw = await fs.readFile(file, "utf8")
  } catch (error) {
    if (error && error.code === "ENOENT") return { items: [], missing: true }
    throw error
  }
  return schema.parseAttentionStore(raw)
}

async function writeStoreFile(schema, dir, items) {
  const file = path.join(dir, schema.ATTENTION_FILE)
  const tmp = `${file}.tmp-${process.pid}`
  await fs.writeFile(tmp, schema.serializeAttentionStore(items))
  await fs.rename(tmp, file)
}

async function writeReceipt(dir, mwUrl, outcomes) {
  const file = path.join(dir, RECEIPT_FILE)
  let receipt = { mw_url: mwUrl, synced_at: new Date().toISOString(), items: {} }
  try {
    const prior = JSON.parse(await fs.readFile(file, "utf8"))
    if (prior && typeof prior.items === "object") receipt.items = prior.items
    receipt = { ...prior, ...receipt, items: receipt.items }
  } catch {
    // First receipt, or unreadable prior — a fresh truthful one replaces it.
  }
  for (const o of outcomes) {
    receipt.items[o.item_id] = {
      node_id: o.node_id,
      state: o.state === "pending" ? "pending" : "registered",
      verified: o.verified,
      verified_at: o.verified ? new Date().toISOString() : undefined,
      error: o.error,
    }
  }
  await fs.writeFile(file, JSON.stringify(receipt, null, 2) + "\n")
}

async function projectItems(weave, stdout, dir, episodeName, items, mw) {
  if (!mw) {
    await writeReceipt(
      dir,
      "",
      items.map((i) => ({
        item_id: i.id,
        node_id: `attention:${episodeName}/${i.id}`,
        state: "pending",
        verified: false,
        error: "no wheel url (MIADI_CHRONICLE_MW_URL unset)",
      })),
    )
    stdout.write(`wheel: PENDING — no wheel url; run 'passages attention sync' when one is set\n`)
    return 3
  }
  const sync = await weave.syncEpisodeAttention(mw, episodeName, items)
  await writeReceipt(
    dir,
    mw,
    sync.outcomes.map((o, idx) => ({ item_id: items[idx].id, ...o })),
  )
  for (const [idx, o] of sync.outcomes.entries()) {
    const mark = o.verified ? "[verified]" : o.state === "pending" ? `[PENDING${o.error ? `: ${o.error}` : ""}]` : "[unverified]"
    stdout.write(`wheel: ${o.state} ${o.node_id} ${mark}\n`)
    void idx
  }
  stdout.write(`receipt: ${RECEIPT_FILE} (${sync.verified}/${items.length} verified)\n`)
  return sync.pending > 0 || sync.verified < items.length ? 3 : 0
}

async function resolveDir(weave, flags, env) {
  const resolved = weave.resolveEnv({ chronicleRoot: flags.chronicleRoot }, env)
  const identity = await weave.resolveEpisode(resolved.chronicleRoot, String(flags.episode))
  return { dir: identity.dir, name: identity.name, chronicleRoot: resolved.chronicleRoot }
}

async function runAttention(argv, options = {}) {
  const stdout = options.stdout ?? process.stdout
  const stderr = options.stderr ?? process.stderr
  const env = options.env ?? process.env
  const loadWeave = options.loadInquiryWeave ?? loadInquiryWeave
  const loadSchemaImpl = options.loadSchema ?? loadSchema

  const [verb, ...rest] = argv
  let flags
  try {
    flags = parseFlags(rest)
  } catch (error) {
    stderr.write(`passages attention: ${describeError(error)}\n${USAGE}`)
    return 2
  }
  if (!verb || flags.help || verb === "help") {
    stdout.write(USAGE)
    return verb && verb !== "help" ? 0 : verb ? 0 : 2
  }

  try {
    const weave = await loadWeave()
    const schema = await loadSchemaImpl()
    // The Chronicle's memory, and none for an episode of another universe (jgwill/Miadi#1264).
    const { universe, series } = weave.resolveEnv({ chronicleRoot: flags.chronicleRoot, write: verb !== "list" }, env)
    const mw = weave.isMiadiChronicle && !weave.isMiadiChronicle({ universe, series }) ? "" : wheelUrl(env)

    if (verb === "answer") {
      if (!flags.episode) throw new UsageError("--episode is required")
      if (!flags.id) throw new UsageError("--id is required")
      if (!flags.answer) throw new UsageError("--answer is required")
      const resolved = weave.resolveEnv({ chronicleRoot: flags.chronicleRoot }, env)
      const result = await weave.answerChronicleAttention(
        resolved.chronicleRoot,
        String(flags.episode),
        flags.id,
        flags.answer,
        { mwUrl: mw },
      )
      stdout.write(`attention: answered ${result.item.id} in ${result.episode}\n`)
      const o = result.projection
      const mark = o.verified
        ? "[verified]"
        : o.state === "pending"
          ? `[PENDING${o.error ? `: ${o.error}` : ""}]`
          : "[unverified]"
      stdout.write(`wheel: ${o.state} ${o.node_id} ${mark}\n`)
      stdout.write(`receipt: ${RECEIPT_FILE} (${o.verified ? 1 : 0}/1 verified)\n`)
      return result.synchronized ? 0 : 3
    }

    if (verb === "add") {
      if (!flags.episode) throw new UsageError("--episode is required")
      const { dir, name } = await resolveDir(weave, flags, env)
      const store = await readStoreFile(schema, dir)
      if (store.parseError) {
        stderr.write(
          `passages attention: REFUSING to write — existing ${schema.ATTENTION_FILE} is malformed (${store.parseError}). Repair it first.\n`,
        )
        return 1
      }
      const items = store.items

      if (!flags.question) throw new UsageError("--question is required")
      const id = flags.id || slugify(flags.question)
      if (items.some((i) => i.id === id)) {
        stderr.write(`passages attention: item '${id}' already exists in ${name} — use --id for a distinct one\n`)
        return 1
      }
      const item = {
        id,
        question: flags.question,
        unlocks: flags.unlocks,
        asked: flags.asked || today(),
        state: "open",
        answer: null,
        answered_at: null,
        depth: flags.depth.length ? flags.depth : undefined,
      }
      items.push(item)
      await writeStoreFile(schema, dir, items)
      stdout.write(`attention: added ${id} (open) in ${name}\n`)
      return projectItems(weave, stdout, dir, name, [item], mw)
    }

    if (verb === "sync") {
      if (!flags.episode && !flags.all) throw new UsageError("sync needs --episode <ref> or --all")
      const resolved = weave.resolveEnv({ chronicleRoot: flags.chronicleRoot }, env)
      const targets = []
      if (flags.episode) {
        const { dir, name } = await resolveDir(weave, flags, env)
        targets.push({ dir, name })
      } else {
        const names = await fs.readdir(resolved.chronicleRoot)
        for (const n of names) {
          const dir = path.join(resolved.chronicleRoot, n)
          try {
            await fs.stat(path.join(dir, schema.ATTENTION_FILE))
            targets.push({ dir, name: n })
          } catch {
            /* no store here */
          }
        }
      }
      let worst = 0
      for (const t of targets) {
        const store = await readStoreFile(schema, t.dir)
        if (store.parseError) {
          stderr.write(`sync: ${t.name}: MALFORMED store (${store.parseError}) — skipped, named\n`)
          worst = Math.max(worst, 1)
          continue
        }
        if (store.items.length === 0) continue
        stdout.write(`sync: ${t.name} (${store.items.length} item${store.items.length === 1 ? "" : "s"})\n`)
        const code = await projectItems(weave, stdout, t.dir, t.name, store.items, mw)
        worst = Math.max(worst, code)
      }
      return worst
    }

    if (verb === "list") {
      const resolved = weave.resolveEnv({ chronicleRoot: flags.chronicleRoot }, env)
      const targets = []
      if (flags.episode) {
        const { dir, name } = await resolveDir(weave, flags, env)
        targets.push({ dir, name })
      } else {
        const names = await fs.readdir(resolved.chronicleRoot)
        for (const n of names) {
          const dir = path.join(resolved.chronicleRoot, n)
          try {
            await fs.stat(path.join(dir, schema.ATTENTION_FILE))
            targets.push({ dir, name: n })
          } catch {
            /* no store here */
          }
        }
      }
      let open = 0
      let answered = 0
      for (const t of targets) {
        const store = await readStoreFile(schema, t.dir)
        if (store.parseError) {
          stdout.write(`${t.name}: MALFORMED (${store.parseError})\n`)
          continue
        }
        for (const i of store.items) {
          if (flags.open && i.state !== "open") continue
          if (i.state === "open") open++
          else answered++
          stdout.write(`${i.state === "open" ? "OPEN    " : "answered"}  ${t.name}  ${i.id}  ${i.question}\n`)
        }
      }
      stdout.write(`${open} open · ${answered} answered\n`)
      return 0
    }

    stderr.write(`passages attention: unknown verb '${verb}'\n${USAGE}`)
    return 2
  } catch (error) {
    if (error instanceof UsageError) {
      stderr.write(`passages attention: ${describeError(error)}\n${USAGE}`)
      return 2
    }
    stderr.write(`passages attention: ${describeError(error)}\n`)
    return 1
  }
}

module.exports = { runAttention, USAGE, RECEIPT_FILE }
