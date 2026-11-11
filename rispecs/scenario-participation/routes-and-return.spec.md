# Routes and return

What this enables: each participant writes their own route over the shared evidence, corrects or contradicts without erasing, and returns what they found. Any viewer reads the whole in one linear order.

## Desired Outcome

A scenario is readable top to bottom by a person using a screen reader or by voice. Every step has a durable id, a voice, a state, its provenance and its time. A correction and a contradiction are visible beside what they correct. A return says which steps it rests on. The reading shows a viewer only what the viewer may read.

## Current Reality

The Episode 567 pilot holds 20 steps in one data file (`miadi-chronicle://567/pilot-261111-two-route-screenwalk/pilot/nodes.json`). A small script writes the linear narrative and an optional SVG from it. A verifier checks that ids are unique, that every reference resolves, that no words are written on behalf of a person, and that the generated files match the data (59 checks, all passing at the last run on 2026-11-11). That is the whole mechanism today: a file, a script and a verifier, with no platform rule behind them.

`@miadi/authors-desk` keeps one author's text revision by revision. A scenario's steps need the same property for many authors, plus visibility and voice.

## Data

### Step

```ts
interface Step {
  id: string;                    // "root.3" or "<route key>.<n>", stable, carries no personal name
  scenario: string;
  route: string | "root";
  order: number;                 // reading order inside the route
  at: string;                    // when it was written, ISO time. Reading interleaves routes by this
  title: string;
  text: string;                  // the author's own words, never edited after saving
  author: string;                // a person id
  voice: "source-evidence" | "human-teaching" | "agent-action" | "companion-testimony" | "proposal";
  claim: "observed" | "hypothesis" | "desired_future" | "fiction" | "verified_implementation";
  state: "observed" | "offered" | "proposed" | "open" | "blocked";
  domain: "creative" | "ceremonial" | "engineering";
  circle?: "story" | "stewardship" | "engineering" | "evaluation" | "continuity";
  provenance: string[];          // addresses in the reference-ui grammar, or paths held by the episode
  visibility: "private" | "shared";
  next: string[];                // step ids this step leads to
  contradicts?: string;          // the step this one contradicts
}
```

The claim categories are the ones the connector already uses. Domains and circles stay separate: a step names one domain and at most one circle.

### Correction

```ts
interface Correction {
  id: string;
  step: string;
  author: string;
  at: string;
  text: string;
  visibility: "private" | "shared";
}
```

### Return

```ts
interface Return {
  id: string;
  scenario: string;
  author: string;                // a person
  at: string;
  points: { text: string; cites: string[]; relation: "complementary" | "contradicts" | "own" }[];
  visibility: "private" | "shared";
}
```

A return that cites steps from two or more routes is a synthesis. The system does not generate returns.

## Behavior

### Writing

A participant adds steps to their own route. A facilitator adds steps to the shared root. Saving a step stores the text as written. Editing a saved step is a correction by its author, appended with the date. The earlier text stays readable.

### Correcting and contradicting

Any participant who may read a step may append a correction to it or write a step that contradicts it. A correction on a step the participant cannot read is refused. A contradiction names its target by id. The target is not changed and gains no flag that the system sets on its own. The reading shows the contradiction beside the target when both are readable to the viewer.

### Voice

The voice is chosen by the author, validated against the author's kind. An agent seat cannot write `human-teaching`. A `human-teaching` step has a human author who wrote the words. A step that reports what a person said or planned is `companion-testimony` and says who supplied it. A `source-evidence` step names a source in its provenance.

### Returning

A participant writes a return that cites steps by id. Each point says whether it is complementary, contradicts, or is the author's own. A return never changes a step. The system never creates one from several routes. A facilitator can open a synthesis for others to cite. Others are not required to respond.

### The reading route

A viewer receives, in temporal order, every step they may read with: id, title, text, voice, state, claim, domain, circle, provenance, the count of corrections and contradictions, and who wrote it. Corrections and contradictions follow their target. Returns follow at the end. The shape is the one `pilot/linear-narrative.md` generates today. A picture of the branches, if offered, is built from the same list and carries the same ids and a text alternative. It is optional, and nothing in the reading depends on seeing it.

A short narration for voice is a rendering of the same list, with no step left out that the viewer may read.

## Acceptance

C1, C4 to C8 of `SPEC.md` apply here. Three more:

| | check |
|---|---|
| R1 | Saving a step and reading it back returns the same text byte for byte, and a later correction leaves that text readable |
| R2 | Two viewers with different permissions get different lists from the same data, and each list is internally consistent: no correction or contradiction appears without its target unless the target is unreadable, in which case only its id appears |
| R3 | The pilot's `nodes.json`, mapped to steps with route keys in place of `JR` and `CR`, reads the same in the linear narrative as the file it came from |
