/**
 * What changed between two versions of a text, line by line: the longest common subsequence, then the changed
 * lines with a few around them. No imports, so it runs under `node --test`. Ref: jgwill/Miadi#961.
 */

export type DiffOp = " " | "+" | "-"
export interface DiffLine {
  op: DiffOp
  text: string
}

export interface LineDiff {
  added: number
  removed: number
  /** Runs of changed lines with `context` unchanged lines around them. */
  hunks: DiffLine[][]
}

/** Beyond this many differing lines on both sides, the middle is shown as removed then added, not aligned. */
const MAX_CELLS = 6_000_000

function align(a: string[], b: string[]): DiffLine[] {
  if (a.length * b.length > MAX_CELLS) return [...a.map((text) => ({ op: "-" as const, text })), ...b.map((text) => ({ op: "+" as const, text }))]
  const width = b.length + 1
  const table = new Uint32Array((a.length + 1) * width)
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i * width + j] = a[i] === b[j] ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1])
    }
  }
  const out: DiffLine[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      out.push({ op: " ", text: a[i] })
      i++
      j++
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) out.push({ op: "-", text: a[i++] })
    else out.push({ op: "+", text: b[j++] })
  }
  while (i < a.length) out.push({ op: "-", text: a[i++] })
  while (j < b.length) out.push({ op: "+", text: b[j++] })
  return out
}

export function diffLines(before: string, after: string, context = 2): LineDiff {
  const split = (s: string) => (s === "" ? [] : s.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n"))
  const a = split(before)
  const b = split(after)
  // The shared head and tail need no table.
  let head = 0
  while (head < a.length && head < b.length && a[head] === b[head]) head++
  let tail = 0
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++
  const same = (lines: string[]): DiffLine[] => lines.map((text) => ({ op: " ", text }))
  const all = [...same(a.slice(0, head)), ...align(a.slice(head, a.length - tail), b.slice(head, b.length - tail)), ...same(a.slice(a.length - tail))]
  const keep = new Array<boolean>(all.length).fill(false)
  let added = 0
  let removed = 0
  all.forEach((line, at) => {
    if (line.op === " ") return
    if (line.op === "+") added++
    else removed++
    for (let k = Math.max(0, at - context); k <= Math.min(all.length - 1, at + context); k++) keep[k] = true
  })
  const hunks: DiffLine[][] = []
  let run: DiffLine[] = []
  all.forEach((line, at) => {
    if (keep[at]) run.push(line)
    else if (run.length) {
      hunks.push(run)
      run = []
    }
  })
  if (run.length) hunks.push(run)
  return { added, removed, hunks }
}
