import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"

/**
 * Save any value larger than `maxChunkBytes` by splitting into parts.
 * Controller key: `${baseKey}:index` stores meta { byteSize, chunkCount, mimeType }
 * Chunks: `${baseKey}:part.${idx}` (0-based)
 */
export async function saveLarge(
  redis: Redis,
  baseKey: string,
  value: string | Buffer,
  ttlSeconds: number,
  maxChunkBytes = 60 * 1024,
): Promise<void> {
  const buf = typeof value === "string" ? Buffer.from(value) : value
  if (buf.byteLength <= maxChunkBytes) {
    await redis.set(baseKey, buf.toString("utf8"), { ex: ttlSeconds })
    trace("chunker.save.small", { key: baseKey, size: buf.byteLength })
    return
  }
  const chunkCount = Math.ceil(buf.byteLength / maxChunkBytes)
  const tasks: Promise<any>[] = []
  for (let i = 0; i < chunkCount; i++) {
    const slice = buf.subarray(i * maxChunkBytes, (i + 1) * maxChunkBytes)
    const partKey = `${baseKey}:part.${i}`
    tasks.push(redis.set(partKey, slice.toString("base64"), { ex: ttlSeconds }))
  }
  const index = {
    byteSize: buf.byteLength,
    chunkCount,
    encoding: "base64",
  }
  trace("chunker.save.large", { key: baseKey, chunkCount, byteSize: buf.byteLength })
  tasks.push(redis.set(`${baseKey}:index`, JSON.stringify(index), { ex: ttlSeconds }))
  await Promise.all(tasks)
}

/**
 * Reassemble a previously chunked value.
 * If baseKey exists as normal string, returns it directly.
 */
export async function fetchLarge(redis: Redis, baseKey: string): Promise<string | null> {
  const normal = await redis.get<string>(baseKey)
  if (normal !== null) return normal
  const metaRaw = await redis.get<string>(`${baseKey}:index`)
  if (!metaRaw) return null
  const meta = JSON.parse(metaRaw) as { chunkCount: number; encoding: string }
  const parts = await Promise.all(
    Array.from({ length: meta.chunkCount }, (_, i) => redis.get<string>(`${baseKey}:part.${i}`)),
  )
  if (parts.some((p) => p == null)) return null
  const buf = Buffer.concat(parts.map((p) => Buffer.from(p!, meta.encoding)))
  trace("chunker.fetch.reassembled", { key: baseKey, chunkCount: meta.chunkCount, byteSize: buf.byteLength })
  return buf.toString("utf8")
}
