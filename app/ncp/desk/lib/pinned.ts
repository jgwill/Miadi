// The desk's Pinned panel: the follow-up prompts of suspended sessions (the session inventory's
// `suspension.follow_up_prompt`) and the ceremony prompts labelled `creative-ready`
// (@miadi/llmops isCreativeReady), each with its address and its current text. Editing one makes
// a new version through `miadi-run create`, which refuses a text the version already holds and
// checks what the provider kept. Ref: jgwill/Miadi#780 (K11 of the factory's next step).
import { execFile } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { promisify } from "node:util"
import { CREATIVE_READY, createLlmopsService, isCreativeReady } from "@miadi/llmops"

const run = promisify(execFile)

export interface PinnedPrompt {
  kind: "follow-up" | "creative-ready"
  domain: string
  name: string
  version: number
  /** `miadi-tracing:<domain>/prompt/<name>@<version>` */
  address: string
  text: string | null
  /** Why it was composed (a follow-up), or its labels (creative-ready). */
  note: string | null
  /** The suspended session it brings back. */
  session?: { id: string; name: string | null; episode: string | null; resumeBy: string | null; wakeWhen: string | null }
  /** The trace a follow-up was composed under, so a new version is observed there. */
  trace: string | null
  /** A mission prepared from this prompt in ~/.miadi/missions, when there is one. */
  mission: string | null
  /** The provider's page, only for a viewer who may write. */
  providerUrl: string | null
  /** miadi-run create takes miadiRun-<yyMMddHHmm>-… names; any other prompt is listed, not edited here. */
  editable: boolean
}

export class PinnedError extends Error {
  constructor(public readonly status: 400 | 403 | 404 | 409 | 422 | 502, message: string) {
    super(message)
    this.name = "PinnedError"
  }
}

const NAME_RE = /^miadiRun-\d{10}-[A-Za-z0-9][A-Za-z0-9._-]*$/
const ADDRESS_RE = /^miadi-tracing:([a-z]+)\/prompt\/([^@\s]+)@(\d+)$/
const inventoryDir = () => process.env.MIADI_SESSION_INVENTORY_DIR ?? path.join(os.homedir(), "workspace/.mino/session-inventory")
const missionsDir = () => process.env.MIADI_MISSIONS_DIR ?? path.join(os.homedir(), ".miadi/missions")

function keysOf(domain: string): { pub: string; sec: string; base: string } | null {
  const d = domain.toUpperCase()
  const pub = process.env[`${d}_LANGFUSE_PUBLIC_KEY`]
  const sec = process.env[`${d}_LANGFUSE_SECRET_KEY`]
  if (!pub || !sec) return null
  return { pub, sec, base: (process.env[`${d}_LANGFUSE_BASE_URL`] ?? "https://cloud.langfuse.com").replace(/\/+$/, "") }
}

async function langfuse(domain: string, pathAndQuery: string): Promise<{ status: number; body: any }> {
  const k = keysOf(domain)
  if (!k) return { status: 0, body: null }
  try {
    const res = await fetch(`${k.base}${pathAndQuery}`, {
      headers: { Authorization: `Basic ${Buffer.from(`${k.pub}:${k.sec}`).toString("base64")}` },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    })
    return { status: res.status, body: res.ok ? await res.json() : null }
  } catch {
    return { status: 0, body: null }
  }
}

function textOf(body: any): string | null {
  if (!body) return null
  if (typeof body.prompt === "string") return body.prompt
  if (Array.isArray(body.prompt)) return body.prompt.map((m: any) => `${m.role ?? "message"}: ${m.content ?? ""}`).join("\n\n")
  return null
}

function missionFor(name: string): string | null {
  try {
    const hit = fs.readdirSync(/*turbopackIgnore: true*/ missionsDir()).filter((entry) => entry.startsWith(`${name}.`)).sort().at(-1)
    return hit ?? null
  } catch {
    return null
  }
}

/** The follow-up prompt of every suspended session in the inventory, at the version the suspension pinned. */
async function followUps(): Promise<PinnedPrompt[]> {
  let files: string[] = []
  try {
    files = fs.readdirSync(/*turbopackIgnore: true*/ inventoryDir()).filter((f) => f.endsWith(".json"))
  } catch {
    return []
  }
  const out: PinnedPrompt[] = []
  for (const file of files) {
    let record: any
    try {
      record = JSON.parse(fs.readFileSync(path.join(inventoryDir(), file), "utf8"))
    } catch {
      continue
    }
    if (record?.status !== "suspended") continue
    const prompt = record?.suspension?.follow_up_prompt
    const m = typeof prompt?.address === "string" ? ADDRESS_RE.exec(prompt.address) : null
    if (!m) continue
    const [, domain, name, version] = m
    const read = await langfuse(domain!, `/api/public/v2/prompts/${encodeURIComponent(name!)}?version=${version}`)
    const trace = typeof prompt.trace === "string" ? (/\/trace\/([0-9a-f]{16,})$/i.exec(prompt.trace)?.[1] ?? null) : null
    out.push({
      kind: "follow-up",
      domain: domain!,
      name: name!,
      version: Number(version),
      address: prompt.address,
      text: textOf(read.body),
      note: typeof prompt.why === "string" ? prompt.why : null,
      session: {
        id: String(record.session_id ?? file.replace(/\.json$/, "")),
        name: record.tmux_session_name ?? record.claude_session_name ?? null,
        // The inventory writes the episode as { number, chronicle_uri, status } (SCHEMA.md); older records as a string.
        episode:
          typeof record.episode === "string"
            ? record.episode
            : (record.episode?.chronicle_uri ?? (record.episode?.number != null ? `miadi-chronicle:${record.episode.number}` : null)),
        resumeBy: record.suspension?.resume_by ?? null,
        wakeWhen: record.suspension?.wake_when ?? null,
      },
      trace,
      mission: missionFor(name!),
      providerUrl: null,
      editable: NAME_RE.test(name!),
    })
  }
  return out.sort((a, b) => String(a.session?.resumeBy ?? "9999").localeCompare(String(b.session?.resumeBy ?? "9999")))
}

/** The ceremony prompts whose labels carry creative-ready, at the version that label marks. */
async function creativeReady(): Promise<PinnedPrompt[]> {
  const list = await langfuse("ceremony", `/api/public/v2/prompts?label=${encodeURIComponent(CREATIVE_READY)}&limit=100`)
  const rows: any[] = Array.isArray(list.body?.data) ? list.body.data : []
  const out: PinnedPrompt[] = []
  for (const row of rows.filter((r) => isCreativeReady(r))) {
    const read = await langfuse("ceremony", `/api/public/v2/prompts/${encodeURIComponent(row.name)}?label=${encodeURIComponent(CREATIVE_READY)}`)
    if (!read.body || typeof read.body.version !== "number") continue
    out.push({
      kind: "creative-ready",
      domain: "ceremony",
      name: row.name,
      version: read.body.version,
      address: `miadi-tracing:ceremony/prompt/${row.name}@${read.body.version}`,
      text: textOf(read.body),
      note: Array.isArray(read.body.labels) ? `labels: ${read.body.labels.join(", ")}` : null,
      trace: null,
      mission: missionFor(row.name),
      providerUrl: null,
      editable: NAME_RE.test(row.name),
    })
  }
  return out
}

/** Every pinned prompt; a viewer who may write also gets each one's page at the provider. */
export async function pinnedPrompts(write: boolean): Promise<{ prompts: PinnedPrompt[]; missing: string[] }> {
  const missing = ["ceremony"].filter((d) => !keysOf(d))
  const prompts = [...(await followUps()), ...(await creativeReady())]
  if (write) {
    const service = createLlmopsService()
    await Promise.all(
      prompts.map(async (p) => {
        try {
          p.providerUrl = await service.uiUrl(p.address)
        } catch {
          p.providerUrl = null
        }
      }),
    )
  }
  return { prompts, missing }
}

/** Make a new version of a pinned prompt through `miadi-run create`, as the person at the desk. */
export async function editPinned(input: { name: string; domain: string; text: string; trace?: string | null; by: string }) {
  if (!NAME_RE.test(input.name)) {
    throw new PinnedError(422, `miadi-run create takes miadiRun-<yyMMddHHmm>-… names; ${input.name} keeps its versions at the provider, not here.`)
  }
  if (!/^[a-z]+$/.test(input.domain)) throw new PinnedError(400, "`domain` is a tracing domain such as ceremony.")
  if (!input.text.trim()) throw new PinnedError(400, "The new version needs a text.")
  if (input.text.length > 100_000) throw new PinnedError(400, "The text is longer than 100,000 characters.")
  const kit = process.env.MIADI_ORCHESTRATION_KIT_ROOT ?? "/workspace/repos/jgwill/miadi-orchestration-kit"
  const script = path.join(kit, "skills/miadi-run/miadi-run.mjs")
  if (!fs.existsSync(script)) throw new PinnedError(502, `miadi-run is not at ${script}.`)
  // The service runs with a short PATH; coaia sits beside node and miaco in the nvm bin.
  const extra = [process.env.MIACO_BIN ? path.dirname(process.env.MIACO_BIN) : null, path.dirname(process.execPath)].filter((p): p is string => !!p)
  const env = { ...process.env, PATH: [...extra, process.env.PATH ?? ""].join(":") }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "miadi-pinned-"))
  const file = path.join(tmp, "prompt.txt")
  fs.writeFileSync(file, input.text)
  const args = [script, "create", input.name, "--text-file", file, "--domain", input.domain, "--commit-message", `Edited at the Author's Desk by ${input.by}`]
  if (input.trace) args.push("--trace", input.trace)
  try {
    const { stdout } = await run(process.execPath, args, { env, timeout: 120_000, maxBuffer: 4 * 1024 * 1024 })
    return JSON.parse(stdout) as { prompt: { reference: string; version: number }; trace?: { reference?: string } }
  } catch (error: any) {
    const said = String(error?.stderr ?? error?.message ?? "").trim().replace(/^miadi-run:\s*/, "").slice(0, 400)
    // Exit 8 is a warning after the version was made (the trace observation); its result is on stdout.
    if (error?.code === 8 && error?.stdout) {
      try {
        return JSON.parse(error.stdout)
      } catch {}
    }
    throw new PinnedError(error?.code === 4 ? 409 : 502, said || "miadi-run create did not finish.")
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

// The desk's turn reads its prompt the same way (Episode 560, B4).
export { keysOf as langfuseKeys, langfuse as langfuseGet, textOf as promptTextOf }
