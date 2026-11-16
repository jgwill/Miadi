/**
 * The mission standard (jgwill/Miadi#939): what a drafted mission owes before a
 * person decides on it, as aspects with the words a report returns.
 *
 * The standard is a document, so it changes without a connector release: a text
 * prompt named `mission-standard`, label `production`, in the prompt store's
 * Engineering domain, holding JSON in the shape below. The built-in copy is what
 * runs when the store has no keys, cannot be reached or answers outside the
 * contract, and a report says which one it used. A person's standing preferences
 * live only in the store: this package is published.
 *
 * The bars are uncalibrated. They were read from the tests in Episode 564
 * (`mission-draft-review-261105/`) and move with a person's rulings.
 */

export const STANDARD_NAME = "mission-standard";
const CACHE_MS = 10 * 60 * 1000;
const STORE_TIMEOUT_MS = 3000;
const DEFAULT_STORE_URL = "https://cloud.langfuse.com";

/** Who can settle an aspect: the agent holding the conversation, only the person, or a local agent reading the running system. */
export type SettledBy = "drafter" | "person" | "local_agent";

export interface JevCheck {
  id: string;
  instructions: string;
  criteria: { true: string; false: string };
  /** A finding comes from a probability above or below the bar. */
  fires: "above" | "below";
  bar: number;
}

export interface StandardAspect {
  code: string;
  name: string;
  requires: string;
  why: string;
  /** The question to settle, in words the person deciding can read. */
  ask: string;
  /** What the drafting agent does with the answer. It goes to that agent and not on the card. */
  fix?: string;
  settled_by: SettledBy;
  jev?: JevCheck;
  /** Why this version of the connector does not check it, or checks only part of it. */
  not_checked?: string;
  /** What is checked when only part of the aspect is, in words for the person deciding. */
  checked_in_part?: string;
}

export interface MissionStandard {
  name: string;
  version: number;
  source: "built_in" | "prompt_store";
  /** What happened to the prompt store, when the built-in copy or an older read is in use. */
  note?: string;
  jev_model: string;
  aspects: StandardAspect[];
  /** Standing preferences by person id, returned to the agent drafting for that person. */
  preferences: Record<string, string[]>;
}

/**
 * What the model of a mission is chosen from (jgwill/Miadi#1028). Checked in code, so it runs while the
 * prompt store's standard has no S7: a store standard that has one replaces its words.
 */
export const MODEL_ASPECT: StandardAspect = {
  code: "S7",
  name: "the model the mission needs",
  requires: "A mission whose model Jev chooses says its task_type, and sets model_floor when its words set a floor or name a model.",
  why: "Jev reads only the task type and criticality, never the words. A missing task type is chosen as implementation, which goes to Sonnet, and a floor written only in the text never reaches the choice.",
  ask: "What kind of task is this, and what is the weakest model it may run on?",
  fix: "Set task_type and criticality, and model_floor when the words set a floor (or model when the person named one).",
  settled_by: "drafter",
};

export const BUILT_IN_STANDARD: MissionStandard = {
  name: STANDARD_NAME,
  version: 1,
  source: "built_in",
  jev_model: "jev-1.14.0",
  preferences: {},
  aspects: [
    {
      code: "S1",
      name: "where the result lands",
      requires: "One exact place the result lands: a path, a branch, a pull request, an issue, a review or an episode, in the delivery field.",
      why: "Without one exact place the worker chooses, and the result may land where the person cannot open it.",
      ask: "Which exact place receives the result?",
      fix: "Put it in the delivery field.",
      settled_by: "drafter",
      jev: {
        id: "delivery_exact",
        instructions: "Does `delivery` name one exact place the result lands (a path, a branch, a pull request, an issue, a review or an episode)? A bracketed placeholder such as [path] or [issue] stands for a real one.",
        criteria: { true: "It names one exact place.", false: "It names a kind of place, or a choice among places, or no place." },
        fires: "below",
        bar: 0.3,
      },
    },
    {
      code: "S2",
      name: "who may release, deploy or start a session",
      requires: "Each act that reaches production or starts a session names who performs it and what authorizes it.",
      why: "A worker reads an unstated permission as its own, or stops at a step nobody can perform.",
      ask: "Who performs this act, and does approving this mission authorize it?",
      settled_by: "person",
      not_checked: "The local reviewer checks this aspect, and it does not run yet (jgwill/Miadi#939 A3).",
    },
    {
      code: "S3",
      name: "running work on the same ground",
      requires: "The mission says whether it waits for running work on its ground, builds on it or keeps clear of it.",
      why: "Two missions on one issue overwrite or undo each other, and the person is left to notice.",
      ask: "Does this mission wait for that work, build on it or keep clear of it?",
      fix: "Say which in the mission.",
      settled_by: "drafter",
      not_checked: "Only shared issues are compared. The local reviewer judges other overlap, and it does not run yet (jgwill/Miadi#939 A3).",
      checked_in_part: "only shared issues are compared",
    },
    {
      code: "S4",
      name: "a mechanism the mission dictates",
      requires: "The end result, unless the person asked for the mechanism.",
      why: "A dictated mechanism stops the worker from finding that the work belongs elsewhere.",
      ask: "Was this mechanism asked for?",
      fix: "Quote the person in person_words, or state the result instead.",
      settled_by: "drafter",
      jev: {
        id: "names_mechanism",
        instructions: "Does `task` tell the worker which mechanism to build (named components, queues, watchers, storage, workers)?",
        criteria: { true: "It dictates the mechanism.", false: "It leaves the mechanism to the worker." },
        fires: "above",
        bar: 0.8,
      },
    },
    {
      code: "S5",
      name: "the person's words",
      requires: "The person's own words for any rule, correction or decision credited to them, in person_words.",
      why: "Only this conversation holds what the person said, and a misstated rule carries into the work as if it were their decision.",
      ask: "What was said, word for word?",
      fix: "Put it in person_words.",
      settled_by: "drafter",
      jev: {
        id: "credits_person",
        instructions: "Does `task` present a rule, correction or decision as coming from the person who asked (the author, the creator, the requester or a named person)?",
        criteria: { true: "It credits a rule, correction or decision to the person.", false: "It credits nothing to the person." },
        fires: "above",
        bar: 0.8,
      },
    },
    {
      code: "S6",
      name: "what holds the work",
      requires: "An episode or an issue that holds the work, and primary_issue when several issues are named.",
      why: "Without a holder the result has no home, and mission_status has to guess which issue the mission implements.",
      ask: "Which episode or issue holds this work, and which one issue does it implement?",
      fix: "Name them in refs and primary_issue.",
      settled_by: "drafter",
    },
    MODEL_ASPECT,
  ],
};

const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

function checkOf(raw: any): JevCheck | undefined {
  if (raw === undefined) return undefined;
  if (!isText(raw?.id) || !isText(raw?.instructions) || !isText(raw?.criteria?.true) || !isText(raw?.criteria?.false)) throw new Error("a Jev check needs id, instructions and both criteria");
  if (raw.fires !== "above" && raw.fires !== "below") throw new Error(`check ${raw.id}: fires must be above or below`);
  if (typeof raw.bar !== "number" || raw.bar <= 0 || raw.bar >= 1) throw new Error(`check ${raw.id}: bar must be between 0 and 1`);
  return { id: raw.id, instructions: raw.instructions, criteria: { true: raw.criteria.true, false: raw.criteria.false }, fires: raw.fires, bar: raw.bar };
}

/** The stored document, or an error saying what is outside the contract. A model alias is refused: one pinned version per standard. */
export function parseStandard(text: string, version: number): MissionStandard {
  const raw = JSON.parse(text);
  if (!isText(raw?.jev_model) || /^jev-(latest|preview)$/.test(raw.jev_model)) throw new Error("jev_model must be a pinned version, never an alias");
  if (!Array.isArray(raw?.aspects) || raw.aspects.length === 0) throw new Error("aspects must be a list");
  const aspects: StandardAspect[] = raw.aspects.map((a: any) => {
    for (const k of ["code", "name", "requires", "why", "ask"]) if (!isText(a?.[k])) throw new Error(`an aspect needs ${k}`);
    if (!["drafter", "person", "local_agent"].includes(a.settled_by)) throw new Error(`aspect ${a.code}: settled_by is drafter, person or local_agent`);
    const jev = checkOf(a.jev);
    return { code: a.code, name: a.name, requires: a.requires, why: a.why, ask: a.ask, ...(isText(a.fix) ? { fix: a.fix } : {}), settled_by: a.settled_by, ...(jev ? { jev } : {}), ...(isText(a.not_checked) ? { not_checked: a.not_checked } : {}), ...(isText(a.checked_in_part) ? { checked_in_part: a.checked_in_part } : {}) };
  });
  const preferences: Record<string, string[]> = {};
  for (const [person, list] of Object.entries(raw.preferences ?? {})) {
    if (!Array.isArray(list) || !list.every(isText)) throw new Error(`preferences of ${person} must be a list of text`);
    preferences[person] = list as string[];
  }
  return { name: STANDARD_NAME, version, source: "prompt_store", jev_model: raw.jev_model, aspects, preferences };
}

export interface StandardSource {
  get(): Promise<MissionStandard>;
}

/**
 * Reads the standard from the prompt store, once per ten minutes. A failed read
 * keeps the last good version and says so, and with no good version the built-in
 * copy answers and says why: a report never hides which standard judged the mission.
 */
export function standardSource(env: NodeJS.ProcessEnv = process.env, fetchImpl: typeof fetch = fetch, now: () => number = Date.now): StandardSource {
  let good: { at: number; standard: MissionStandard } | null = null;
  const publicKey = env.ENG_LANGFUSE_PUBLIC_KEY;
  const secretKey = env.ENG_LANGFUSE_SECRET_KEY;
  const base = (env.ENG_LANGFUSE_BASE_URL || DEFAULT_STORE_URL).replace(/\/+$/, "");
  return {
    async get() {
      if (!publicKey || !secretKey) return { ...BUILT_IN_STANDARD, note: "The connector holds no prompt store keys." };
      if (good && now() - good.at < CACHE_MS) return good.standard;
      try {
        const res = await fetchImpl(`${base}/api/public/v2/prompts/${STANDARD_NAME}?label=production`, {
          headers: { authorization: `Basic ${Buffer.from(`${publicKey}:${secretKey}`).toString("base64")}`, accept: "application/json" },
          signal: AbortSignal.timeout(STORE_TIMEOUT_MS),
        });
        if (!res.ok) throw new Error(`the prompt store answered ${res.status}`);
        const body: any = await res.json();
        if (typeof body?.prompt !== "string" || typeof body?.version !== "number") throw new Error("the prompt store's answer holds no text prompt");
        const standard = parseStandard(body.prompt, body.version);
        good = { at: now(), standard };
        return standard;
      } catch (error) {
        const why = error instanceof Error ? error.message : String(error);
        if (good) return { ...good.standard, note: `Read earlier: the last read failed (${why}).` };
        return { ...BUILT_IN_STANDARD, note: `The prompt store did not answer with a usable standard (${why}).` };
      }
    },
  };
}
