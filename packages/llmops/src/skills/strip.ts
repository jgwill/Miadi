/**
 * What does not leave a workshop: personal data and private arrangements, turned into parameters.
 *
 * The gate runs this on every file of a package and on every free text of its provenance, then runs
 * it again on the result, which must hold nothing left to turn. It keeps how many of each kind were
 * turned, never what they were. A key or a password is not turned into anything: it stops the act.
 *
 * What it can recognise is what the factory knows or what has a shape: the people and agents on the
 * wheel, addresses, ids, paths, hosts, phone numbers, handles. The name of someone the factory has
 * never met has no shape, so the author can declare it (`parameters`), and the author, the one who
 * asked and the one who publishes each read the text before it is published.
 */

export type StrippedKind = "declared" | "address" | "id" | "email" | "personal-prompt" | "path" | "host" | "phone" | "handle" | "person" | "agent"

export interface Stripped {
  kind: StrippedKind
  count: number
}

/** Someone the factory knows, as the gate must recognise them. */
export interface KnownBeing {
  name: string
  being: "human" | "agent"
  /** Handles and account names they go by. */
  handles?: string[]
}

/** A private term the author names, and the parameter it becomes. The value is never kept. */
export interface DeclaredParameter {
  value: string
  name: string
}

export interface StripOptions {
  known: readonly KnownBeing[]
  parameters?: readonly DeclaredParameter[]
  /** Which parameter each being became, shared by the files of one package so a name reads the same in all of them. */
  seen?: Map<string, string>
}

const PROSE = new Set([".md", ".markdown", ".mdx", ".txt", ".rst", ".adoc"])

/** Shapes of a key, a token or a password in clear. Their text is never repeated. */
const SECRETS: ReadonlyArray<[string, RegExp]> = [
  ["a provider key", /(?:sk-lf-|pk-lf-|sk-ant-|sk-proj-|sk_live_|sk_test_|rk_live_|ghp_|gho_|ghu_|ghs_|ghr_|github_pat_|glpat-|xox[abeprs]-|xapp-|npm_[A-Za-z0-9]{20}|hf_[A-Za-z0-9]{20}|AKIA[0-9A-Z]{12}|ASIA[0-9A-Z]{12}|AIza[0-9A-Za-z_-]{20}|ya29\.|shp(?:at|ss)_)/],
  ["a provider key", /(?<![A-Za-z0-9_-])sk-[A-Za-z0-9_-]{20}/],
  ["a Miadi token", /(?<![A-Za-z0-9])mwt_[A-Za-z0-9_-]{12}/],
  ["a private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["a bearer token", /\bBearer\s+[A-Za-z0-9._~+/-]{20,}/],
  ["a sign-in header", /\bAuthorization\b["']?\s*[:=]\s*["']?(?:Basic|Token|ApiKey)\s+[A-Za-z0-9._~+/=-]{8,}/i],
  ["a signed token", /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/],
  ["a password or key written beside its name", /(?:api[_-]?key|access[_-]?key|private[_-]?key|secret|password|passwd|token)(?:[_-][A-Za-z0-9_-]{0,40})?["']?\s*[:=]\s*["']?(?![{<$[])[A-Za-z0-9_\-+/=.]{16,}/i],
  ["a password or key written beside its name", /(?:password|passwd|passphrase)["']?\s*[:=]\s*["']?(?=[^\s"'`,;]{0,60}\d)[^\s"'`,;{}<>$[\]()]{8,}/i],
  ["an address that carries a password", /(?<![a-z0-9+.-])[a-z][a-z0-9+.-]*:\/\/[^\s/:@{}]+:[^\s/@{}]+@/i],
]

/** The kinds of secret a text holds, by name. Never the secret. */
export function secretsIn(text: string): string[] {
  return [...new Set(SECRETS.filter(([, re]) => re.test(text)).map(([kind]) => kind))]
}

const escaped = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const ACCENTS: Record<string, string> = { a: "aàâä", c: "cç", e: "eéèêë", i: "iîï", o: "oôö", u: "uùûü", y: "yÿ", n: "nñ" }
const plain = (s: string): string => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
/** A name written with or without its accents. */
const spelled = (name: string): string =>
  [...plain(name)]
    .map((ch) => {
      const set = ACCENTS[ch.toLowerCase()]
      if (!set) return /[’']/.test(ch) ? "[’']" : escaped(ch)
      return `[${ch === ch.toLowerCase() ? set : set.toUpperCase()}]`
    })
    .join("")
export const slugOf = (name: string): string => plain(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")

/** Words a test or service account may be named with, which are not a person's name on their own. */
const COMMON = new Set(["Test", "User", "Admin", "Person", "Guest", "Agent", "Demo", "Service", "Account", "Label", "The", "Miadi", "Factory"])
/** Words a family name may begin with, which are everyday words on their own. */
const PARTICLES = new Set(["De", "Des", "Du", "La", "Le", "Les", "Van", "Von", "Der", "Den", "Di", "Da", "Al", "El"])

/**
 * The ways a being's name is written: whole, and for a person each capitalised part of it. A name
 * like "William's account" gives William, and one like "Jerry (Gerico)" gives both.
 */
export function namesOf(being: KnownBeing): string[] {
  const out = new Set<string>()
  const parts = [being.name.replace(/\([^)]*\)/g, " "), ...[...being.name.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]!)].map((p) => p.trim()).filter(Boolean)
  for (const part of parts) {
    const owner = /^(.+?)[’']s\b/.exec(part)
    const name = owner ? owner[1]! : part
    if (/^\p{Lu}/u.test(name) && name.length >= 2 && !COMMON.has(name)) out.add(name)
    if (being.being !== "human") continue
    for (const word of name.split(/[\s,]+/)) for (const w of [word, ...word.split("-")]) if (/^\p{Lu}\p{L}+$/u.test(w) && !COMMON.has(w) && !PARTICLES.has(w)) out.add(w)
  }
  return [...out].sort((a, b) => b.length - a.length)
}

interface Rule {
  kind: StrippedKind
  pattern: RegExp
  becomes: string | (() => string)
  /** A match this answers true for is left as it is. */
  keep?: (match: string) => boolean
}

const EXAMPLE_HOSTS = /@(?:[\w-]+\.)*example\.(?:com|org|net)$/i
const DOCUMENTATION_IPS = /^(?:127\.|0\.0\.0\.0$|255\.|192\.0\.2\.|198\.51\.100\.|203\.0\.113\.)/

function rulesFor(options: StripOptions, prose: boolean): Rule[] {
  const word = (inner: string, flags = "gu") => new RegExp(`(?<![\\p{L}\\p{N}_])(?:${inner})(?![\\p{L}\\p{N}_])`, flags)
  const people = options.known.filter((k) => k.being === "human")
  const slugs = [...new Set(options.known.flatMap((k) => [slugOf(k.name.replace(/\([^)]*\)/g, "")), ...namesOf(k).map(slugOf)]))].filter((s) => s.length >= 3)
  const personSlugs = [...new Set(people.flatMap((k) => [slugOf(k.name.replace(/\([^)]*\)/g, "")), ...namesOf(k).map(slugOf)]))].filter((s) => s.length >= 3)
  const handles = [...new Set(options.known.flatMap((k) => k.handles ?? []).map((h) => h.replace(/^@/, "")).filter((h) => h.length >= 2))]
  const rules: Rule[] = []
  for (const p of [...(options.parameters ?? [])].sort((a, b) => b.value.length - a.value.length)) rules.push({ kind: "declared", pattern: new RegExp(escaped(p.value), "g"), becomes: `{{${p.name}}}` })
  rules.push(
    { kind: "address", pattern: /\bmiadi-(?:circle|ceremony|tmux):(?:\/\/)?[^\s"'`)\]>,]+/g, becomes: "{{private_address}}" },
    { kind: "id", pattern: /\b(?:node:[a-z-]+|circle|ceremony|cred|credential|edge|turn|diary|person):\d{10,}:[a-z0-9]{4,}/gi, becomes: "{{id}}" },
    { kind: "id", pattern: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, becomes: "{{id}}" },
    // An ssh remote (git@host) and the reserved example domains are nobody's address.
    { kind: "email", pattern: /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, becomes: "{{email}}", keep: (m) => m.startsWith("git@") || EXAMPLE_HOSTS.test(m) },
    { kind: "personal-prompt", pattern: /(?<![\w}])\/?\bu\/[a-z0-9-]+\/[^\s"'`)\]>,]*/g, becomes: "{{personal_prompt}}" },
  )
  if (personSlugs.length) rules.push({ kind: "personal-prompt", pattern: new RegExp(`(?<![\\w./@-])(?:${personSlugs.map(escaped).join("|")})/[^\\s"'\`)\\]>,]+`, "g"), becomes: "{{personal_prompt}}" })
  rules.push(
    { kind: "path", pattern: /(?<![\w.}/:-])(?:~\/|\/(?:home|Users|root|srv|mnt|media|private|workspace|data|a|g|src)\/)[^\s"'`)\]>,;]*/g, becomes: "{{path}}" },
    { kind: "host", pattern: /(?<![a-z0-9.-])(?:[a-z0-9-]+\.)+(?:ts\.net|local|internal|lan|ngrok\.io|ngrok\.app|ngrok-free\.app|ngrok-free\.dev)\b/gi, becomes: "{{host}}" },
    { kind: "host", pattern: /(?<![\w.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?!\w|\.\d)/g, becomes: "{{host}}", keep: (m) => DOCUMENTATION_IPS.test(m) },
    { kind: "phone", pattern: /(?<![\w.+-])\+\d(?:[ .()-]{0,2}\d){7,14}(?!\w)/g, becomes: "{{phone}}" },
    { kind: "phone", pattern: /(?<![\w.+-])(?:\d{1,3}[ .-])?(?:\(\d{3}\)[ .-]?|\d{3}[ .-])\d{3}[ .-]\d{4}(?![\w-])/g, becomes: "{{phone}}" },
    { kind: "phone", pattern: /(?<![\w.+-])0[1-9](?:[ .-]\d{2}){4}(?![\w-])/g, becomes: "{{phone}}" },
    // Ten digits in a row, as a North American number is made: one that begins with 1 is a time.
    { kind: "phone", pattern: /(?<![\w.+/=-])[2-9]\d{2}[2-9]\d{6}(?![\w-])/g, becomes: "{{phone}}" },
  )
  // In prose an @name is a person. In code it is as often a decorator or a rule, so only known ones are turned there.
  if (prose) rules.push({ kind: "handle", pattern: /(?<![\w/@.}])@[A-Za-z0-9][A-Za-z0-9_-]{0,38}(?![\w/-])/g, becomes: "{{handle}}" })
  const known = [...new Set([...handles, ...slugs])]
  if (known.length) rules.push({ kind: "handle", pattern: new RegExp(`(?<![\\w/@.}])@(?:${known.map(escaped).join("|")})(?![\\w/-])`, "gi"), becomes: "{{handle}}" })
  // Numbered as they are met, so a number says nothing of who the factory knows.
  const seen = options.seen ?? new Map<string, string>()
  for (const being of options.known) {
    const names = namesOf(being)
    if (names.length === 0) continue
    const kind = being.being === "human" ? "person" : "agent"
    const becomes = () => {
      const key = `${kind}\n${being.name}`
      if (!seen.has(key)) seen.set(key, `{{${kind}_${[...seen.values()].filter((v) => v.startsWith(`{{${kind}_`)).length + 1}}}`)
      return seen.get(key)!
    }
    // In lower case a first name is as often a word, so only a whole name of several words is read that way.
    const forms = names.flatMap((name) => [spelled(name), spelled(name.toUpperCase()), ...(name.includes(" ") ? [spelled(name.toLowerCase())] : [])])
    rules.push({ kind, pattern: word(forms.join("|")), becomes })
  }
  // After the names: a person whose account is their first name reads as that person.
  if (handles.length) rules.push({ kind: "handle", pattern: word(handles.map(escaped).join("|"), "giu"), becomes: "{{handle}}" })
  return rules
}

function apply(text: string, rules: readonly Rule[]): { text: string; counts: Map<StrippedKind, number> } {
  const counts = new Map<StrippedKind, number>()
  let out = text
  for (const rule of rules) {
    out = out.replace(rule.pattern, (match) => {
      if (rule.keep?.(match)) return match
      counts.set(rule.kind, (counts.get(rule.kind) ?? 0) + 1)
      return typeof rule.becomes === "string" ? rule.becomes : rule.becomes()
    })
  }
  return { text: out, counts }
}

const listed = (counts: Map<StrippedKind, number>): Stripped[] => [...counts].map(([kind, count]) => ({ kind, count })).sort((a, b) => (a.kind < b.kind ? -1 : 1))

/** Is this file prose, where an @name is a person? A text with no path is. */
const isProse = (path?: string): boolean => path === undefined || PROSE.has(path.slice(path.lastIndexOf(".")).toLowerCase())

/** The text with what is personal turned into parameters, and how many of each kind were turned. */
export function stripText(text: string, options: StripOptions, path?: string): { text: string; stripped: Stripped[] } {
  const done = apply(text, rulesFor(options, isProse(path)))
  return { text: done.text, stripped: listed(done.counts) }
}

/** What is still personal in a text. An empty list is what the gate needs. */
export function personalIn(text: string, options: StripOptions, path?: string): Stripped[] {
  return stripText(text, options, path).stripped
}

/** Does a skill's name or a file's path say who somebody is? The part that does is not repeated. */
export function namesSomeone(value: string, options: StripOptions): boolean {
  const segments = plain(value).toLowerCase().split(/[^a-z0-9]+/)
  return options.known.some((k) => k.being === "human" && namesOf(k).some((n) => segments.includes(slugOf(n))))
}

/** Several counts as one. */
export function addStripped(...lists: ReadonlyArray<readonly Stripped[]>): Stripped[] {
  const counts = new Map<StrippedKind, number>()
  for (const s of lists.flat()) counts.set(s.kind, (counts.get(s.kind) ?? 0) + s.count)
  return listed(counts)
}
