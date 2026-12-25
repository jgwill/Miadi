/**
 * The three primitives every verb writes through.
 *
 * They are one module rather than a private pair in each verb file because of
 * `--json`. A single stray `console.log` in a second copy of `out` is enough to
 * put a human sentence in front of a JSON document, and the caller that breaks
 * is a pipeline, which fails at parse time far from the line that caused it.
 * One writer, and the rule "stdout is the answer, stderr is everything about
 * the answer" stays checkable by reading one file.
 */

/** The answer. Nothing explanatory ever goes here. */
export function out(text: string): void {
  process.stdout.write(text)
}

/** Everything about the answer: notices, counts, warnings, paths written. */
export function err(text: string): void {
  process.stderr.write(text)
}

/**
 * All of stdin, as bytes.
 *
 * Bytes and not text: `orpheus measure -` is handed Standard MIDI or WAV as often
 * as it is handed JSONL, and decoding a binary artefact as UTF-8 to hand it
 * back does not round-trip — every byte outside the ASCII range becomes
 * U+FFFD, and the file that reaches the reader is not the file the user piped.
 */
export async function readStdinBytes(): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string))
  }
  return Buffer.concat(chunks)
}
