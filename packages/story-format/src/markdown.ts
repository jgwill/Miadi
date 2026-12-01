/** The Markdown of a story: the telling under the title, the links under the telling, then the acts, characters, world and subplots. */
import { linkEntries, type StoryDocument } from "./schema.js";

export function displayValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(displayValue).join("\n");
  if (value && typeof value === "object")
    return Object.entries(value)
      .map(([key, v]) => `${key}: ${displayValue(v)}`)
      .join("\n");
  return String(value ?? "");
}

export function markdown(s: StoryDocument) {
  const names = new Map(
    s.structure.flatMap((a) =>
      a.components.map((c) => [c.id, c.title] as const),
    ),
  );
  const details = (record: Record<string, unknown>) =>
    Object.entries(record)
      .filter(([k]) => k !== "id" && k !== "name")
      .map(([k, v]) => `**${k}:** ${displayValue(v)}`)
      .join("\n\n");
  return (
    [
      `# ${s.title}`,
      "## Telling",
      `**Teller:** ${s.telling.teller || "Not recorded"}`,
      `**When:** ${s.telling.occasion.when || "Not recorded"}`,
      `**Where:** ${s.telling.occasion.where || "Not recorded"}`,
      `**Level:** ${s.telling.level ?? "Not selected"}`,
      s.telling.retoldFrom && `**Retold from:** ${s.telling.retoldFrom}`,
      ...(s.links ? ["## Links", ...linkEntries(s.links).map(([label, value]) => `**${label}:** ${value}`)] : []),
      "## Structure",
      ...s.structure.flatMap((a) => [
        `### ${a.title}`,
        a.description,
        ...a.components.flatMap((c) => [
          `#### ${c.title}`,
          c.description,
          c.prompt && `**Prompt:** ${c.prompt}`,
          c.content,
        ]),
      ]),
      "## Characters",
      ...s.characters.flatMap((c) => [`### ${c.name}`, details(c)]),
      "## World elements",
      ...s.worldElements.flatMap((w) => [`### ${w.name}`, details(w)]),
      "## Subplots",
      ...s.subplots.flatMap((p) => [
        `### ${p.title}`,
        p.description,
        p.content,
        ...p.plotPoints.map((t) => `- ${t}`),
        p.linkedComponentIds.length &&
          `**Linked components:** ${p.linkedComponentIds.map((i) => names.get(i)).join(", ")}`,
      ]),
    ]
      .filter(Boolean)
      .join("\n\n") + "\n"
  );
}
