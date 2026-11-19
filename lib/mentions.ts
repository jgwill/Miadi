/**
 * `@Name` in a talking circle, the way the draft composer writes it
 * (`mentionOf` in packages/chronicle-tui/src/draft.ts, jgwill/Miadi#1058):
 * the name as the wheel holds it, its part in parentheses dropped and spaces
 * as hyphens. The composer completes it from the circle's members, and a turn
 * links it to the person's page when exactly one member carries it
 * (jgwill/Miadi#1061). chronicle-tui imports `node:os`, so a page cannot import
 * it. This file is dependency-free, and tests/mentions.test.mjs holds the two
 * rules equal.
 */

export interface MentionPerson {
  id: string;
  name: string;
}

/** `@` and the name as the wheel holds it: `@Ava`, `@Jerry`, `@Miadi-Factory`. */
export function mentionOf(name: string): string {
  const word = name
    .replace(/\([^)]*\)/g, " ")
    .trim()
    .replace(/[^\p{L}\p{N}._-]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return `@${word || "someone"}`;
}

/** The `@word` being written just before the caret, or null: `{ start, query }` where query has no `@`. */
export function mentionAt(value: string, caret: number): { start: number; query: string } | null {
  const before = value.slice(0, caret);
  const m = /(^|[\s(\[{,'"])@([\p{L}\p{N}._-]*)$/u.exec(before);
  if (!m) return null;
  return { start: before.length - m[2].length - 1, query: m[2] };
}

/** The people whose mention starts with the query, then those whose name holds it, each once. */
export function mentionCandidates<P extends MentionPerson>(query: string, people: readonly P[]): P[] {
  const q = query.toLowerCase();
  const seen = new Set<string>();
  const once = (list: readonly P[]) => list.filter((p) => !seen.has(p.id) && seen.add(p.id));
  const starts = once(people.filter((p) => !q || mentionOf(p.name).toLowerCase().startsWith(`@${q}`)));
  return [...starts, ...once(people.filter((p) => p.name.toLowerCase().includes(q)))];
}

/** The text with the mention written in place of the `@query` at `start`, and where the caret goes. */
export function insertMention(value: string, at: { start: number; query: string }, person: MentionPerson): { value: string; caret: number } {
  const word = `${mentionOf(person.name)} `;
  const end = at.start + 1 + at.query.length;
  const rest = value.slice(end).replace(/^ /, "");
  return { value: value.slice(0, at.start) + word + rest, caret: at.start + word.length };
}

export type MentionPart = { text: string; person?: MentionPerson };

/**
 * A text cut where an `@Name` names exactly one of the people. A mention two
 * people carry, or nobody, stays text, so a link never opens the wrong person.
 */
export function splitMentions(text: string, people: readonly MentionPerson[]): MentionPart[] {
  if (!text.includes("@") || people.length === 0) return [{ text }];
  const byMention = new Map<string, MentionPerson[]>();
  for (const p of people) {
    const key = mentionOf(p.name).toLowerCase();
    const list = byMention.get(key) ?? [];
    if (!list.some((x) => x.id === p.id)) list.push(p);
    byMention.set(key, list);
  }
  const parts: MentionPart[] = [];
  let at = 0;
  for (const m of text.matchAll(/(?<![\p{L}\p{N}._@/-])@[\p{L}\p{N}._-]*[\p{L}\p{N}_]/gu)) {
    const start = m.index ?? 0;
    const owners = byMention.get(m[0].toLowerCase());
    if (!owners || owners.length !== 1) continue;
    if (start > at) parts.push({ text: text.slice(at, start) });
    parts.push({ text: m[0], person: owners[0] });
    at = start + m[0].length;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts.length ? parts : [{ text }];
}
