#!/usr/bin/env node
/**
 * miadi-media: store media in the factory's providers, read it back, share it.
 *
 *   miadi-media put <file> --nature rendering [--stage working|produced|distributed] [--episode <dir>] [--production <name>]
 *                          [--title <title>] [--role <role>] [--mime <type>] [--by <who>] [--json]
 *   miadi-media url <address> [--seconds 600] [--download]
 *   miadi-media share <address> --by <person> [--expires 30d|12h|2w|<ISO date>|never] [--download] [--note <text>]
 *   miadi-media unshare <share id> --by <who>
 *   miadi-media ls [--episode <dir>] [--json]
 *   miadi-media show <address>
 *   miadi-media backup                    (a copy of records.jsonl and shares.jsonl with the providers)
 *   miadi-media door                      (the same as miadi-media-door)
 */

import { hostname, userInfo } from "node:os"
import path from "node:path"
import { STAGES, fileSource, isMediaError, type Stage } from "@miadi/media-provider"
import { privateMediaPlaces, refusePrivateMedia } from "@miadi/inquiry-weave/private-media"
import { mimeOf } from "./mime.js"
import { backupState } from "./backup.js"
import { MediaState, digestOf, doorUrl, loadService, type StoredRecord } from "./state.js"

type Flags = Record<string, string | boolean>

function parse(argv: string[]): { positional: string[]; flags: Flags } {
  const positional: string[] = []
  const flags: Flags = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith("--")) {
      const name = a.slice(2)
      const next = argv[i + 1]
      if (next !== undefined && !next.startsWith("--") && !["json", "download"].includes(name)) {
        flags[name] = next
        i++
      } else flags[name] = true
    } else positional.push(a)
  }
  return { positional, flags }
}

function str(flags: Flags, name: string): string | undefined {
  const v = flags[name]
  return typeof v === "string" ? v : undefined
}

export function parseExpiry(value: string | undefined, now = new Date()): Date | undefined {
  if (value === undefined) return new Date(now.getTime() + 30 * 86_400_000)
  if (value === "never") return undefined
  const m = /^(\d+)([hdw])$/.exec(value)
  if (m) return new Date(now.getTime() + Number(m[1]) * { h: 3_600_000, d: 86_400_000, w: 604_800_000 }[m[2] as "h" | "d" | "w"])
  const t = Date.parse(value)
  if (Number.isNaN(t)) throw new Error(`--expires takes 30d, 12h, 2w, an ISO date or never, not ${value}`)
  return new Date(t)
}

function defaultBy(): string {
  return process.env.MIADI_MEDIA_BY || `${userInfo().username}@${hostname()}`
}

/** The entry an episode's episode.yaml holds under media:, which its room reads (jgwill/Miadi#1218). */
export function mediaEntry(r: StoredRecord): string {
  const q = (s: string) => JSON.stringify(s)
  return [
    `  - address: ${r.address}`,
    `    title: ${q(r.title ?? r.name ?? r.digest.slice(0, 12))}`,
    `    mime: ${r.mimeType}`,
    `    bytes: ${r.bytes}`,
    `    stage: ${r.stage}`,
  ].join("\n")
}

function line(r: StoredRecord, base: string): string {
  return [r.address, r.stage, `${r.bytes} B`, r.mimeType, r.name ?? r.title ?? "", r.episode ?? "", `${base}/o/${r.digest}`].join("\t")
}

export async function main(argv = process.argv.slice(2)): Promise<number> {
  const { positional, flags } = parse(argv)
  const [command, arg] = positional
  const state = MediaState.fromEnv()
  const base = doorUrl()

  switch (command) {
    case "put": {
      if (!arg) throw new Error("miadi-media put <file>")
      const stage = (str(flags, "stage") ?? "working") as Stage
      if (!STAGES.includes(stage)) throw new Error(`--stage is one of ${STAGES.join(", ")}`)
      const file = path.resolve(arg)
      const refused = await refusePrivateMedia({ nature: str(flags, "nature"), names: [str(flags, "title")], file }, privateMediaPlaces())
      if (refused) throw new Error(refused.code === "not_compared" ? `${refused.reason} It is ${refused.at}` : refused.reason)
      const mimeType = str(flags, "mime") ?? mimeOf(file)
      const service = await loadService()
      const name = path.basename(file)
      const record = await service.put({
        source: fileSource(file, mimeType),
        stage,
        mimeType,
        episode: str(flags, "episode"),
        nature: "rendering",
        role: str(flags, "role"),
        production: str(flags, "production"),
        title: str(flags, "title"),
        name,
      })
      const stored: StoredRecord = {
        ...record,
        at: new Date().toISOString(),
        by: str(flags, "by") ?? defaultBy(),
        name,
        ...(str(flags, "episode") ? { episode: str(flags, "episode") } : {}),
        ...(str(flags, "production") ? { production: str(flags, "production") } : {}),
        ...(str(flags, "title") ? { title: str(flags, "title") } : {}),
      }
      state.addRecord(stored)
      if (flags.json) console.log(JSON.stringify({ ...stored, url: `${base}/o/${record.digest}` }, null, 2))
      else {
        console.log(line(stored, base))
        for (const c of record.custodies) console.log(`  kept by ${c.providerId} at ${c.key} (${c.layout})`)
        for (const f of record.failures) console.log(`  not kept by ${f.providerId}: ${f.code} ${f.message}`)
        if (stored.episode) {
          console.log(`\nFor the episode's episode.yaml, under media: (its room plays it from the door):`)
          console.log(mediaEntry(stored))
        }
      }
      return 0
    }
    case "url": {
      if (!arg) throw new Error("miadi-media url <address>")
      const record = state.findRecord(digestOf(arg))
      if (!record) throw new Error("No media record holds this address.")
      const service = await loadService()
      const seconds = Number(str(flags, "seconds") ?? 600)
      const signed = await service.signedRead(record.custodies, {
        seconds,
        disposition: flags.download ? "attachment" : "inline",
        filename: record.name,
      })
      if (!signed) throw new Error("No custody of this object gives a read URL. Read it through the door.")
      console.log(signed.url)
      console.error(`expires ${signed.expiresAt}`)
      return 0
    }
    case "share": {
      if (!arg) throw new Error("miadi-media share <address> --by <person>")
      const by = str(flags, "by")
      if (!by) throw new Error("A share is a person's act: --by names the person who creates it.")
      const share = state.addShare({
        digest: digestOf(arg),
        purpose: flags.download ? "download" : "stream",
        by,
        expires: parseExpiry(str(flags, "expires")),
        note: str(flags, "note"),
      })
      console.log(`${base}/m/${share.id}`)
      console.log(`${base}/m/${share.id}/embed`)
      console.error(share.expires ? `expires ${share.expires}` : "does not expire")
      return 0
    }
    case "unshare": {
      const by = str(flags, "by")
      if (!arg || !by) throw new Error("miadi-media unshare <share id> --by <who>")
      state.revokeShare(arg, by)
      console.log(`revoked ${arg}`)
      // The copy kept with the providers says it too, so records restored from it do not open this link again.
      const copied = await loadService().then((service) => backupState(service, state)).catch((error: unknown) => [{ custodies: [], failures: [{ message: error instanceof Error ? error.message : String(error) }] }])
      if (copied.some((l) => !l.custodies.length)) console.error(`The link is closed, and no new copy of the records could be kept (${copied.flatMap((l) => l.failures.map((f) => f.message)).join("; ")}). Run miadi-media backup.`)
      return 0
    }
    case "ls": {
      const episode = str(flags, "episode")
      const seen = new Set<string>()
      const records = state.listRecords().reverse().filter((r) => !episode || r.episode === episode).filter((r) => !seen.has(r.digest) && seen.add(r.digest))
      if (flags.json) console.log(JSON.stringify(records, null, 2))
      else for (const r of records) console.log(line(r, base))
      return 0
    }
    case "show": {
      if (!arg) throw new Error("miadi-media show <address>")
      const record = state.findRecord(digestOf(arg))
      if (!record) throw new Error("No media record holds this address.")
      console.log(JSON.stringify(record, null, 2))
      return 0
    }
    case "backup": {
      const lines = await backupState(await loadService(), state)
      if (!lines.length) console.log("unchanged since the last copy")
      for (const l of lines) {
        for (const c of l.custodies) console.log(`${l.file}\t${l.bytes} B\tkept by ${c.providerId} at ${c.key}`)
        for (const f of l.failures) console.log(`${l.file}\tnot kept by ${f.providerId}: ${f.code} ${f.message}`)
      }
      return lines.some((l) => l.failures.length && !l.custodies.length) ? 1 : 0
    }
    case "door": {
      const { startDoor } = await import("./server.js")
      await startDoor()
      return -1
    }
    default:
      console.log("miadi-media put|url|share|unshare|ls|show|backup|door — see the package README")
      return command ? 2 : 0
  }
}

const invoked = process.argv[1] && path.basename(process.argv[1]).replace(/\.js$/, "")
if (invoked === "cli" || invoked === "miadi-media") {
  main().then(
    (code) => {
      if (code >= 0) process.exitCode = code
    },
    (error) => {
      console.error(isMediaError(error) ? `${error.code}: ${error.message}` : error instanceof Error ? error.message : String(error))
      process.exitCode = 1
    },
  )
}
