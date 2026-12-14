/**
 * A logic-less template renderer for review templates: the subset of Mustache a review needs, and nothing that runs
 * code. `{{name}}` and `{{a.b}}` place a value; `{{#name}}…{{/name}}` repeats over a list, opens on a true value or
 * an object, and is skipped when the value is empty; `{{^name}}…{{/name}}` renders when it is empty; `{{.}}` is the
 * current item; `{{! … }}` is a comment. A tag alone on its line takes its line with it, so a template reads as the
 * Markdown it produces.
 *
 * Each review type has a template (`lib/review-templates/<type>.md`), filled by the factory from the data it holds or
 * by the agent that creates the review (Guillaume, 2026-12-14). Its first line names it and its version:
 * `{{! review template: screenwalk, version 1 }}`.
 *
 * Pure: no fs, no Next import. Ref: jgwill/Miadi#1182.
 */

type Context = unknown[]

const STANDALONE = /^[ \t]*(\{\{[#^/!][^}]*\}\})[ \t]*\r?\n/gm
const TAG = /\{\{([#^/!]?)\s*([^}]*?)\s*\}\}/g

export interface TemplateName {
  type: string
  version: number
}

/** The type and version a template's first line names, or null. */
export function templateName(template: string): TemplateName | null {
  const m = /^\{\{!\s*review template:\s*([a-z0-9-]+),\s*version\s+(\d+)\s*\}\}/.exec(template.trimStart())
  return m ? { type: m[1], version: Number(m[2]) } : null
}

function lookup(stack: Context, name: string): unknown {
  if (name === ".") return stack[stack.length - 1]
  const [head, ...rest] = name.split(".")
  for (let i = stack.length - 1; i >= 0; i--) {
    const scope = stack[i]
    if (scope && typeof scope === "object" && head in (scope as Record<string, unknown>)) {
      let value: unknown = (scope as Record<string, unknown>)[head]
      for (const key of rest) value = value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined
      return value
    }
  }
  return undefined
}

const empty = (v: unknown) => v === undefined || v === null || v === false || v === "" || (Array.isArray(v) && v.length === 0)

interface Node {
  kind: "text" | "var" | "section" | "inverted"
  value: string
  children?: Node[]
}

function parse(template: string): Node[] {
  const root: Node[] = []
  const open: { name: string; nodes: Node[] }[] = [{ name: "", nodes: root }]
  let last = 0
  for (const m of template.matchAll(TAG)) {
    const here = open[open.length - 1].nodes
    if (m.index! > last) here.push({ kind: "text", value: template.slice(last, m.index) })
    last = m.index! + m[0].length
    const [, sigil, name] = m
    if (sigil === "!") continue
    if (sigil === "#" || sigil === "^") {
      const node: Node = { kind: sigil === "#" ? "section" : "inverted", value: name, children: [] }
      here.push(node)
      open.push({ name, nodes: node.children! })
    } else if (sigil === "/") {
      if (open.length < 2 || open[open.length - 1].name !== name) throw new Error(`The template closes {{/${name}}} where it did not open it.`)
      open.pop()
    } else here.push({ kind: "var", value: name })
  }
  if (open.length > 1) throw new Error(`The template opens {{#${open[open.length - 1].name}}} and never closes it.`)
  if (last < template.length) root.push({ kind: "text", value: template.slice(last) })
  return root
}

function run(nodes: Node[], stack: Context): string {
  let out = ""
  for (const node of nodes) {
    if (node.kind === "text") out += node.value
    else if (node.kind === "var") {
      const v = lookup(stack, node.value)
      out += v === undefined || v === null || typeof v === "object" ? "" : String(v)
    } else {
      const v = lookup(stack, node.value)
      if (node.kind === "inverted") {
        if (empty(v)) out += run(node.children!, stack)
      } else if (Array.isArray(v)) for (const item of v) out += run(node.children!, [...stack, item])
      else if (!empty(v)) out += run(node.children!, typeof v === "object" ? [...stack, v] : stack)
    }
  }
  return out
}

/** Fill a template with data. Throws on a section that does not close. */
export function renderTemplate(template: string, data: unknown): string {
  const text = run(parse(template.replace(STANDALONE, "$1")), [data])
  return `${text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim()}\n`
}
