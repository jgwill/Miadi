/**
 * The story document of the Story Architect studio, version 3: acts and their components, characters,
 * world elements, subplots, a required telling and optional links.
 *
 * This file is src/story/document.ts of the studio, carried as written. `readStory` is the one way in:
 * it accepts versions 1, 2 and 3 and always answers version 3.
 */
import { z } from "zod";

/** The version `readStory` answers and an export writes. */
export const STORY_VERSION = 3 as const;
/** The versions `readStory` accepts. */
export const ACCEPTED_VERSIONS = [1, 2, 3] as const;

const text = z.string();
const id = text.min(1);
const fields = { id, title: text.min(1), description: text.optional() };
const timestamps = { createdAt: text.optional(), updatedAt: text.optional() };
export const component = z
  .object({ ...fields, prompt: text.optional(), content: text })
  .strict();
const act = z.object({ ...fields, components: component.array() }).strict();
export const character = z
  .object({
    id,
    name: id,
    role: text,
    description: text,
    background: text,
    personality: text.array(),
    motivations: text.array(),
    relationships: z.record(text),
    notes: text,
    concept: text.optional(),
    ...timestamps,
  })
  .strict();
export const world = z
  .object({
    id,
    name: id,
    type: z.enum([
      "location",
      "concept",
      "culture",
      "technology",
      "magic",
      "history",
      "other",
    ]),
    description: text,
    significance: text.optional(),
    connections: text.array().optional(),
    details: z.record(z.unknown()).optional(),
    ...timestamps,
  })
  .strict();
const subplot = z
  .object({
    ...fields,
    description: text,
    content: text,
    plotPoints: text.array(),
    linkedComponentIds: id.array(),
  })
  .strict();
export const levels = ["sacred", "legend", "personal-experience"] as const;
export const tellingSchema = z
  .object({
    teller: text,
    occasion: z.object({ when: text, where: text }).strict(),
    level: z.enum(levels).nullable(),
    retoldFrom: text.optional(),
  })
  .strict();
export type Telling = z.infer<typeof tellingSchema>;
export const emptyTelling = (): Telling => ({
  teller: "",
  occasion: { when: "", where: "" },
  level: null,
});
export const needsTelling = (t: Telling) =>
  !t.teller.trim() ||
  !t.occasion.when.trim() ||
  !t.occasion.where.trim() ||
  t.level === null;

export const linksSchema = z.object({
  source: text.optional(),
  project: text.optional(),
  episode: text.optional(),
  tags: text.array().optional(),
}).strict();

export function linkEntries(links: z.infer<typeof linksSchema>) {
  return Object.entries(links).flatMap(([key, value]) => {
    const label = key.charAt(0).toUpperCase() + key.slice(1);
    const content = Array.isArray(value) ? value.filter((tag) => tag.trim()).join(", ") : value;
    return content?.trim() ? [[label, content] as const] : [];
  });
}

export const storySchema = z
  .object({
    version: z.literal(3),
    links: linksSchema.optional(),
    telling: tellingSchema,
    title: text.trim().min(1).max(200),
    structure: act.array(),
    characters: character.array(),
    worldElements: world.array(),
    subplots: subplot.array(),
  })
  .strict()
  .superRefine((story, ctx) => {
    const components = story.structure.flatMap((a) => a.components);
    for (const items of [
      story.structure,
      components,
      story.characters,
      story.worldElements,
      story.subplots,
    ]) {
      if (new Set(items.map((i) => i.id)).size !== items.length)
        ctx.addIssue({
          code: "custom",
          message: "Duplicate IDs within a collection",
        });
    }
    const ids = new Set(components.map((c) => c.id));
    if (
      story.subplots.some((s) => s.linkedComponentIds.some((i) => !ids.has(i)))
    )
      ctx.addIssue({ code: "custom", message: "Unknown linked component" });
  })
  .transform((story) => {
    if (story.links && !linkEntries(story.links).length) delete story.links;
    return story;
  });
export type StoryDocument = z.infer<typeof storySchema>;
export function readStory(raw: unknown): StoryDocument {
  const header = z
    .object({ version: z.union([z.literal(1), z.literal(2), z.literal(3)]) })
    .safeParse(raw);
  if (!header.success)
    throw Error("Unsupported story version. Accepted versions: 1, 2 and 3.");
  const source = raw as Record<string, unknown>;
  if (header.data.version === 1 && "telling" in source)
    throw Error("Invalid version 1 story: unexpected telling.");
  if (header.data.version !== 3 && "links" in source)
    throw Error(`Invalid version ${header.data.version} story: unexpected links.`);
  const result = storySchema.safeParse({
    ...source,
    version: 3,
    ...(header.data.version === 1 ? { telling: emptyTelling() } : {}),
  });
  if (!result.success) {
    const issue = result.error.issues[0];
    throw Error(issue ? `Invalid story: ${issue.path.join(".")}: ${issue.message}` : "Invalid story.");
  }
  return result.data;
}
export type StoryAct = z.infer<typeof act>;
export type StoryComponent = z.infer<typeof component>;
export type StoryStructure = StoryAct[];
export type CharacterProfile = z.infer<typeof character>;
export type WorldElement = z.infer<typeof world>;
export type Subplot = z.infer<typeof subplot>;

export function seedStory(title = "Untitled story"): StoryDocument {
  return {
    version: 3,
    telling: emptyTelling(),
    title,
    characters: [],
    worldElements: [],
    subplots: [],
    structure: [
      {
        id: "act1",
        title: "Act I: The Setup",
        components: [{ id: "comp1", title: "Inciting Incident", content: "" }],
      },
      {
        id: "act2",
        title: "Act II: Confrontation",
        components: [{ id: "comp2", title: "Rising Action", content: "" }],
      },
      {
        id: "act3",
        title: "Act III: Resolution",
        components: [{ id: "comp3", title: "Climax", content: "" }],
      },
    ],
  };
}

export type StoryLinks = z.infer<typeof linksSchema>;
export type StoryLevel = (typeof levels)[number];
