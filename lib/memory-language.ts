/**
 * The language the circles' memory answers in (jgwill/Miadi#1013).
 *
 * The rule is the wheel's (`outputLanguageFor` in
 * @medicine-wheel/community-identity, jgwill/medicine-wheel#175): the language
 * the asker chose for this question, else their profile's
 * (`Person.output_language`), else the platform default set in /admin → Config,
 * always among the languages /admin offers. Miadi names it in the prompt
 * (lib/memory-prompt.ts), on the turn and in the trace. Server only.
 */

import { languageName, offeredLanguage, offeredLanguages, outputLanguageFor, type LanguageName, type OutputLanguageSource } from "@medicine-wheel/community-identity";
import { communityConfig, type Identity } from "@/lib/identity";

/** The language of one answer, with its names and where it came from. */
export interface AnswerLanguage extends LanguageName {
  source: OutputLanguageSource;
}

/** How the prompt names a language: "French (français)", or "English" when both names are one. */
export function promptLanguage(l: LanguageName): string {
  return l.native && l.native.toLowerCase() !== l.name.toLowerCase() ? `${l.name} (${l.native})` : l.name;
}

/** A language asked for that the platform does not offer. */
export class LanguageRefusal extends Error {
  status = 400;
}

/** The language this asker's answer is written in. Throws LanguageRefusal when `asked` names a language /admin does not offer. */
export async function answerLanguage(identity: Identity, asked: unknown): Promise<AnswerLanguage> {
  const config = await communityConfig().get();
  const named = typeof asked === "string" && asked.trim() ? asked.trim() : null;
  if (named && !offeredLanguage(named, config)) {
    throw new LanguageRefusal(`The memory does not answer in "${named}" here. It answers in ${offeredLanguages(config).languages.map((t) => languageName(t).name).join(", ")}.`);
  }
  const chosen = outputLanguageFor({ asked: named, person: identity.person, config });
  return { ...languageName(chosen.tag), source: chosen.source };
}

/** What a reader may choose, and the language their answers start in. */
export async function languageChoices(identity: Identity) {
  const config = await communityConfig().get();
  const offered = offeredLanguages(config);
  const mine = outputLanguageFor({ person: identity.person, config });
  return {
    languages: offered.languages.map(languageName),
    /** The language a new question starts in: the profile's, else the platform's. */
    default: mine.tag,
    source: mine.source,
    platform_default: offered.default,
    profile: identity.person.output_language ?? null,
  };
}

/**
 * A profile's `output_language` as a PATCH sends it: absent leaves it, null or
 * "" removes it, a tag sets it when /admin offers that language.
 */
export async function profileLanguageOf(input: unknown): Promise<{ value?: string | null; error?: string }> {
  if (input === undefined) return {};
  if (input === null || input === "") return { value: null };
  const config = await communityConfig().get();
  const tag = offeredLanguage(input, config);
  if (tag) return { value: tag };
  return { error: `output_language must be one of the languages offered in /admin: ${offeredLanguages(config).languages.join(", ")}` };
}
