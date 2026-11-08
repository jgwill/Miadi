/**
 * Content hashing for takes — the provenance primitive the family was missing.
 *
 * `@miadi/capture` exists to make "provenance that survives the process that
 * captured it" true, and a content hash is the strongest form of that: it
 * survives a copy, a move, a restore from backup, and a filesystem that lost
 * its timestamps. gmtermux hashes every file it writes into an episode; before
 * this module, `grep -rn "sha256\|createHash"` over `capture`, `capture-service`
 * and `capture-client` returned nothing at all.
 *
 * Two rules, both learned from the thing being replaced:
 *
 *   - **Streamed, never `readFileSync`.** The ancestor read whole files into
 *     memory synchronously; on the phone that blocks the recorder's event loop
 *     while a take is still being written. Everything here streams.
 *   - **Exported, not inlined.** A bundle hashes at least three files per take
 *     — the copied audio and each transcription output. A hash loop that lives
 *     inside one caller gets re-implemented by the next one, slightly
 *     differently, which is the pattern this whole family is untangling.
 *
 * A hash is a property of bytes, not of the capture event, so it does not
 * enter `CaptureProvenance` — that type belongs to the schema package and its
 * adjustments are held (`capture-vocabulary.spec.md` §11.3).
 */

import { createHash } from "node:crypto"
import { createReadStream, promises as fs } from "node:fs"
import { pipeline } from "node:stream/promises"

/** The digest this family speaks. Stated once so no caller re-picks it. */
export const TAKE_DIGEST = "sha256" as const

/** What a verified copy reports about the bytes it moved. */
export interface VerifiedBytes {
  bytes: number
  sha256: string
}

/**
 * The sha256 of a file, streamed.
 *
 * Throws if the file cannot be read — unlike most reads in this family, an
 * unhashable file is a real failure: the caller asked for a fact about bytes
 * that are supposed to be there.
 */
export async function sha256File(filepath: string): Promise<string> {
  const hash = createHash(TAKE_DIGEST)
  await pipeline(createReadStream(filepath), hash)
  return hash.digest("hex")
}

/** The sha256 of a buffer already in hand. */
export function sha256Bytes(bytes: Uint8Array | string): string {
  return createHash(TAKE_DIGEST).update(bytes).digest("hex")
}

/** Size and digest of a file in one pass over it. */
export async function measureFile(filepath: string): Promise<VerifiedBytes> {
  const hash = createHash(TAKE_DIGEST)
  let bytes = 0

  await pipeline(
    createReadStream(filepath),
    async function* (source) {
      for await (const chunk of source) {
        const buffer = chunk as Buffer
        bytes += buffer.length
        hash.update(buffer)
        yield buffer
      }
    },
    // A sink that keeps nothing: this is a measurement, not a copy.
    async function (source) {
      for await (const _ of source) {
        void _
      }
    },
  )

  return { bytes, sha256: hash.digest("hex") }
}

/**
 * Copy a take's bytes and report what arrived.
 *
 * The copy is atomic at the destination — written to a sibling temp name and
 * renamed — so a reader never sees a half-copied take, and an interrupted copy
 * leaves the destination absent rather than truncated. The digest is taken
 * from the bytes as they are written, so it describes what actually landed
 * rather than what the source claimed.
 *
 * When `expectedSha256` is given and the arriving bytes disagree, the
 * destination is removed and the call throws. A copy that silently differs
 * from its source is worse than a copy that failed.
 */
export async function copyTakeVerified(
  source: string,
  destination: string,
  options: { expectedSha256?: string } = {},
): Promise<VerifiedBytes> {
  const hash = createHash(TAKE_DIGEST)
  let bytes = 0
  const temporary = `${destination}.tmp-${process.pid}-${Date.now()}`

  try {
    const { createWriteStream } = await import("node:fs")
    await pipeline(
      createReadStream(source),
      async function* (chunks) {
        for await (const chunk of chunks) {
          const buffer = chunk as Buffer
          bytes += buffer.length
          hash.update(buffer)
          yield buffer
        }
      },
      createWriteStream(temporary),
    )
  } catch (error) {
    await fs.rm(temporary, { force: true })
    throw error
  }

  const sha256 = hash.digest("hex")

  if (options.expectedSha256 !== undefined && options.expectedSha256 !== sha256) {
    await fs.rm(temporary, { force: true })
    throw new TakeDigestMismatchError(source, options.expectedSha256, sha256)
  }

  await fs.rename(temporary, destination)
  return { bytes, sha256 }
}

/** The bytes that arrived are not the bytes that were promised. */
export class TakeDigestMismatchError extends Error {
  constructor(
    readonly source: string,
    readonly expected: string,
    readonly actual: string,
  ) {
    super(`Digest mismatch copying ${source}: expected ${expected}, got ${actual}`)
    this.name = "TakeDigestMismatchError"
  }
}

/**
 * Whether a file still matches a digest recorded earlier.
 *
 * A missing file answers `false` rather than throwing: "the bytes this record
 * describes are not here" is a verification result, not a failure to verify.
 */
export async function verifyFileDigest(
  filepath: string,
  expectedSha256: string,
): Promise<boolean> {
  try {
    return (await sha256File(filepath)) === expectedSha256
  } catch {
    return false
  }
}
