# L3 Linguistics, semiotics and textual scholarship

Model class: Claude Opus 5.5 (`claude-opus-5-5`). Written 2026-10-13.

## Verdict

No single word from these fields replaces "tracing" in English and French without a cost. The fields agree that "trace" is precise for one resource, the record of one run, because a trace there is a mark caused by what it signifies (Ricoeur's *effet-signe*, Peirce's index). It is the wrong word for the whole layer, which also holds instructions (prompts are directive acts, *consignes*), versions of texts (witnesses and states of a *dossier génétique*) and judgments (verdictive acts). The best umbrella candidates are **dossier** (same word in both languages) for what is stored, and **apparatus / apparat critique** for what an episode shows a reader. Build the ISO 704 concept system before choosing.

## Terms

| term (EN) | terme (FR) | field | definition there (one sentence) | source | maps to our | fit |
|---|---|---|---|---|---|---|
| trace, sign-effect | trace, effet-signe | philosophy of history | A mark left by a past passage, read both as its effect and as its sign. | L3-S02 | trace | close |
| index | indice | semiotics | A sign tied to its object by an existential or causal connection. | L3-S01 | trace, observation | close |
| clue, evidential paradigm | indice, paradigme indiciaire | history of knowledge | Knowledge inferred from small involuntary details. | L3-S04 | judgment | partial |
| unintentional evidence | témoignage involontaire | historical method | Evidence that informs although it was not made to inform. | L3-S05 | trace | close |
| testimony | témoignage | philosophy of history | A declared account by someone present, before archive and document. | L3-S03 | judgment | partial |
| archive, document | archive, document | philosophy of history | Testimony kept, then consulted to support a claim. | L3-S03 | relation (a cited trace) | close |
| directive | acte directif | pragmatics | An act meant to get the hearer to do something, with world-to-word fit. | L3-S08, L3-S07 | prompt | close |
| instruction | consigne | pragmatics, didactics | The stated task given to the one who performs it. | none (ordinary French) | prompt | close |
| verdictive | verdictif | speech act theory | An act that delivers a finding or appraisal. | L3-S07 | score, judgment | close |
| declaration, exercitive | déclaration, exercitif | speech act theory | An act that makes something so when an authorized party says it. | L3-S08, L3-S07 | label | close |
| felicity conditions | conditions de félicité | speech act theory | Conditions under which an act comes off, failing as misfire or abuse. | L3-S07 | criterion | partial |
| turn | tour de parole | conversation analysis | One party's stretch of talk, built from turn-constructional units. | L3-S09 | observation | partial |
| adjacency pair | paire adjacente | conversation analysis | A two-part sequence where a first pair-part makes a second relevant. | L3-S09 | observation | close |
| speech-exchange system | système d'échange de parole | conversation analysis | A turn-taking organization such as conversation, meeting or ceremony. | L3-S09 | domain, session | partial |
| transcript | transcription | conversation analysis | A written rendering of talk under declared conventions. | L3-S10 | trace | close |
| evidential | évidentiel, médiatif | linguistic typology | A grammatical mark of how the speaker knows: saw, heard, inferred, or was told. | L3-S11 | none (proposed) | partial |
| corpus | corpus | corpus linguistics | Texts selected by external criteria to represent a language variety. | L3-S12 | dataset | partial |
| representativeness | représentativité | corpus linguistics | How far a sample covers the variability of a population. | L3-S13 | dataset | partial |
| annotation | annotation | corpus linguistics | Analytic information about a text, stored apart from it. | L3-S12 | score | close |
| header, revision description | en-tête, description des révisions | text encoding | The metadata prefix of a text, including its revision history. | L3-S14 | version | close |
| witness | témoin | textual and genetic criticism | A document that transmits a text or testifies to its genesis. | L3-S14, L3-S18 | trace, version | close |
| variant | variante | textual criticism | An alteration in a text, one of the competing readings at a place. | L3-S15 | version | close |
| version | version | scholarly editing | One form of a work as intended at a moment, represented by a text. | L3-S15 | version | partial |
| copy-text | texte de base | scholarly editing | The text an editor adopts as basis and departs from only for cause. | L3-S15 | label | partial |
| stemma | stemma | textual criticism | A genealogical tree of a text's witnesses. | L3-S18 | relation | close |
| recension | recension (recensio) | textual criticism | Gathering and relating witnesses before choosing readings. | none (unverified) | session | partial |
| fluid text | texte fluide | scholarly editing | A work that exists in more than one version. | L3-S16 | prompt | close |
| genetic dossier, avant-texte | dossier génétique, avant-texte | genetic criticism | All kept written witnesses of a work's genesis, ordered by stage. | L3-S18, L3-S17 | session, version | close |
| pass for press | bon à tirer | genetic criticism, print | The author's approval of a text for print, which ends its genesis. | L3-S17 | label | close |
| concept, term, concept system | notion, terme, système de notions | terminology science | A unit of knowledge, its designation, and their structured set. | L3-S20, L3-S19 | (method) | exact |
| trace (syntax) | trace | generative syntax | The silent position left by a moved constituent. | none | none | false friend |

## Findings

**L3-F1.** Semiotics gives "trace" a stronger meaning than telemetry does. Ricoeur's trace is a sign-effect: a causal mark of a passage that also carries its significance and stands for the past (*représentance*) (L3-S02). Peirce's index rests on the same causal link (L3-S01). A provider trace qualifies only for what instrumentation captured. Atkin reports Peirce's later view that indices are always partly conventional, and here the convention is the instrumentation. Keep "trace" for one run record, not for the layer.

**L3-F2.** Bloch's split between intentional and unintentional evidence names a distinction our manifest lacks (L3-S05). A captured trace is unintentional evidence. An agent's return or a person's note is testimony. Ricoeur's documentary phase runs from testimony to archive to documentary proof (L3-S03). The provider store is an archive, and an episode citing a trace with `is-traced-in` makes it a document. Instrumentation is designed to inform, so a trace is only partly unintentional.

**L3-F3.** French *indice* names both Peirce's index and Ginzburg's clue (*paradigme indiciaire*) (L3-S01, L3-S04). Reading a trace is reasoning from clues, so a person's judgment of it is an interpretation open to argument, not a measurement.

**L3-F4.** Speech act theory sorts our resources by act type. A prompt is a directive (L3-S08). Promoting a version to `production` is a declaration: it holds because an authorized party said it. A score is a verdictive, which needs a party with standing (L3-S07), so a judgment record should name who judged. The manifest has no such key. A trace is a record of acts, not an act.

**L3-F5.** A recorded agent conversation is a transcript of a speech-exchange system, and prompt with completion is an adjacency pair. Sacks, Schegloff and Jefferson list "ceremonies" among speech-exchange systems (L3-S09). Turns form a flat sequence while provider observations nest, so "observation = turn" is partial. A transcript declares its conventions (L3-S10). A trace should declare what its instrumentation records and omits.

**L3-F6.** Evidentiality is the closest model for marking how a record knows what it says (L3-S11). Aikhenvald separates information source from epistemic modality. A record could carry a source mark: captured, reported by the agent, inferred by a judge model, or given by a person. That mark stays apart from the score's value and from confidence.

**L3-F7.** `dataset` covers two concepts. Sinclair's corpus is selected by external criteria to represent a variety, and he excludes selections made by internal criteria (L3-S12). A documented story collection for narrative training can be a corpus (L3-S13). A test set is not. Crossing: the dataset lane owns datasheets and DCAT.

**L3-F8.** Our manifest entry has the shape of a TEI header (L3-S14): `name` and `id` as file description, `domain` as profile description, `version`, `label` and `added` as revision description. No key records how the trace was captured, which the encoding description holds.

**L3-F9.** A prompt is a fluid text (L3-S16). Its saved versions are witnesses, their differences are variants, and forks form a stemma (L3-S15, L3-S18). Our `version` marks a stored state (Grésillon's *état*), not Shillingsburg's intended form. The label `production` is closer to *bon à tirer* than to copy-text.

**L3-F10.** De Biasi separates the dossier (collected documents) from the avant-texte (the critic's construction from them) (L3-S17). Grésillon treats them as synonyms (L3-S18). The provider's record of one work is a dossier, and an episode's account of its making is an avant-texte. The `story` domain, where writing becomes fiction, is what genetic criticism studies.

**L3-F11.** Our terms carry several senses. "Trace" names the layer, the resource and a relation verb. "Session" names a provider session, an agent's working session and a person's sitting. "Label" is a deployment pointer here and a category in corpus annotation. "Score" also means the musical score of the composition studio. Candidates collide too: "witness" names the `miadi-witness` seat (68 files) and "verdict" names gate results in code (71 files).

**L3-F12.** English "evidence" is a false friend of French *évidence* (obviousness).

## Where the field has no word

- No field here has one word for the bundle of question, trace, interface evidence, criteria and judgment. The critical apparatus comes closest.
- `score-config` has no exact term. Nearest: felicity conditions, Greg's "rationale" for copy-text, and an annotation scheme (not verified in a fetched source).
- `session` has no exact term. Genetic criticism's *campagne d'écriture* is a lead I did not verify.
- Only evidentiality's source categories separate a model's judgment from a person's (L3-F6).

## Candidate names

| code | EN | FR | reason | cost |
|---|---|---|---|---|
| L3-N1 | dossier | dossier | Same word in both languages. The ordered set of a work's genetic witnesses (L3-S18). Suits "revisitable". | In English it suggests a file on a person. Scores and judgments sit at its edge. |
| L3-N2 | apparatus | apparat critique | Holds witnesses, readings and the editor's choice so a reader can check and disagree (L3-S14). Suits "inspectable" and "a person's judgment". | Engineers read "apparatus" as equipment. It names a view more than a store. |
| L3-N3 | genesis record | dossier génétique | Names how a work came to be. Strong for `story`. | Weak for `eng` and scores. Religious sense in English. |
| L3-N4 | instruction, witness, verdict | consigne, témoin, verdict | Three families that follow the Factory's chain of question, trace, judgment. | Three words. "Witness" and "verdict" collide in the codebase (L3-F11). |
| L3-N5 | tracing (kept) | traçage | Continuity with packages and the reference prefix. | Polysemous. French *traçage* also means tracking people. |

Lane recommendation: L3-N1 for the stored layer, L3-N2 for the episode's reader-facing view, "trace" as preferred term for one run record, "tracing" as an admitted term for package and provider names only.

## Ontology implications

The steps paraphrase ISO 704 (L3-S19). The standard's text was not read.

1. Delimit the subject field. ISO 1087 calls it a "domain", a fourth sense beside our `domain` key (L3-S20).
2. List objects and their characteristics before naming them (run record, instruction version, deployment pointer, criterion, judge, information source).
3. Build the concept system with generic (a judgment is a kind of score), partitive (an observation is part of a trace) and associative relations (a score applies a score-config).
4. Write intensional definitions from characteristics. ISO 1087 defines a concept as a "unit of knowledge created by a unique combination of characteristics" (3.2.7).
5. Then give one preferred term per concept in English and French, rate others admitted or deprecated, and record provider terms as mapped terms.

Crossing: the ontology lane owns SKOS, OWL and `@medicine-wheel/ontology-core`.

## Cautions

- Do not cite Derrida for the Factory's trace. His trace divides the origin and complicates presence with non-presence (L3-S06), which works against L3-F1.
- Ricoeur came through Řídký's quotations, Bloch through Ginzburg's lecture page, Ginzburg through search summaries, and the editing definitions through the Lexicon of Scholarly Editing.
- iso.org returned 403. The French ratings *terme privilégié*, *admis*, *déconseillé* are from memory.
- *Témoin* also means a court witness.
- Crossing: the surveillance sense of "tracing" belongs to the data governance lane.

## Sources

```yaml
- {id: L3-S01, field: semiotics, title: "Peirce's Theory of Signs (SEP)", authors: [Albert Atkin], year: 2022, url: "https://plato.stanford.edu/entries/peirce-semiotics/", doi: null, isbn: null, supports: index, verified: true, verified_how: "HTTP 200, read"}
- {id: L3-S02, field: philosophy of history, title: "Time and Narrative vol. 3", authors: [Paul Ricoeur], year: 1988, url: null, doi: null, isbn: "0226713350", supports: "trace, sign-effect", verified: true, verified_how: "Open Library; pp. 120, 143 read in Řídký 2023, DOI 10.5195/errs.2023.524"}
- {id: L3-S03, field: philosophy of history, title: "Memory, History, Forgetting", authors: [Paul Ricoeur], year: 2004, url: null, doi: null, isbn: "0226713415", supports: "testimony, archive, document", verified: true, verified_how: "Open Library; contents via search"}
- {id: L3-S04, field: history of knowledge, title: "Morelli, Freud and Sherlock Holmes: Clues and Scientific Method", authors: [Carlo Ginzburg], year: 1980, url: null, doi: "10.1093/hwj/9.1.5", isbn: "0801834589", supports: evidential paradigm, verified: true, verified_how: "Crossref; Open Library; content via search"}
- {id: L3-S05, field: historical method, title: "The Historian's Craft", authors: [Marc Bloch], year: 1953, url: "https://www.ici-berlin.org/events/carlo-ginzburg/", doi: null, isbn: "0394705122", supports: unintentional evidence, verified: true, verified_how: "Open Library; content via ICI Berlin page"}
- {id: L3-S06, field: philosophy, title: "Jacques Derrida (SEP)", authors: [Leonard Lawlor], year: 2021, url: "https://plato.stanford.edu/entries/derrida/", doi: null, isbn: null, supports: caution, verified: true, verified_how: "HTTP 200, read"}
- {id: L3-S07, field: speech act theory, title: "How to Do Things with Words", authors: [J. L. Austin], year: 1975, url: "https://plato.stanford.edu/entries/speech-acts/", doi: null, isbn: "0674411528", supports: "verdictive, felicity, fit", verified: true, verified_how: "Open Library; content via SEP Speech Acts"}
- {id: L3-S08, field: pragmatics, title: "A classification of illocutionary acts", authors: [John R. Searle], year: 1976, url: null, doi: "10.1017/S0047404500006837", isbn: null, supports: "directive, declaration", verified: true, verified_how: "Crossref, abstract read"}
- {id: L3-S09, field: conversation analysis, title: "A simplest systematics for the organization of turn-taking for conversation", authors: [Harvey Sacks, Emanuel A. Schegloff, Gail Jefferson], year: 1974, url: "https://conversationanalysis.org/mp-files/simplest-systematics-for-the-organization-of-turn-taking-for-conversation-language.pdf", doi: "10.2307/412243", isbn: null, supports: "turn, adjacency pair, ceremonies", verified: true, verified_how: "Crossref; PDF searched"}
- {id: L3-S10, field: conversation analysis, title: "Glossary of transcript symbols with an introduction", authors: [Gail Jefferson], year: 2004, url: null, doi: "10.1075/pbns.125.02jef", isbn: null, supports: transcript, verified: true, verified_how: "Crossref; text not read"}
- {id: L3-S11, field: linguistic typology, title: "Evidentiality", authors: [Alexandra Y. Aikhenvald], year: 2004, url: null, doi: "10.1093/oso/9780199263882.001.0001", isbn: "0199263884", supports: evidentiality, verified: true, verified_how: "Crossref abstract; Open Library"}
- {id: L3-S12, field: corpus linguistics, title: "Corpus and Text: Basic Principles", authors: [John Sinclair], year: 2004, url: "https://users.ox.ac.uk/~martinw/dlc/chapter1.htm", doi: null, isbn: null, supports: "corpus, annotation", verified: true, verified_how: "HTTP 200, read"}
- {id: L3-S13, field: corpus linguistics, title: "Representativeness in Corpus Design", authors: [Douglas Biber], year: 1993, url: null, doi: "10.1093/llc/8.4.243", isbn: null, supports: representativeness, verified: true, verified_how: "Crossref; definition via Lancaster unit A02"}
- {id: L3-S14, field: text encoding, title: "TEI P5 Guidelines 4.12.0, ch. 2 and 13", authors: [TEI Consortium], year: 2026, url: "https://tei-c.org/release/doc/tei-p5-doc/en/html/HD.html", doi: null, isbn: null, supports: "header, apparatus, witness", verified: true, verified_how: "HTTP 200, HD and TC read"}
- {id: L3-S15, field: scholarly editing, title: "Scholarly Editing in the Computer Age (3rd ed.)", authors: [Peter L. Shillingsburg], year: 1996, url: "https://lexiconse.uantwerpen.be/lexicon/version", doi: null, isbn: "0472066005", supports: "version, variant, copy-text", verified: true, verified_how: "Open Library; Lexicon of Scholarly Editing"}
- {id: L3-S16, field: scholarly editing, title: "The Fluid Text", authors: [John Bryant], year: 2002, url: null, doi: "10.3998/mpub.12024", isbn: "0472098152", supports: fluid text, verified: true, verified_how: "Crossref; Open Library; Lexicon"}
- {id: L3-S17, field: genetic criticism, title: "What is a Literary Draft? Toward a Functional Typology of Genetic Documentation", authors: [Pierre-Marc de Biasi], year: 1996, url: "https://lexiconse.uantwerpen.be/lexicon/geneticDossier", doi: "10.2307/2930337", isbn: null, supports: "dossier, phases", verified: true, verified_how: "Crossref; Lexicon"}
- {id: L3-S18, field: genetic criticism, title: "Éléments de critique génétique", authors: [Almuth Grésillon], year: 1994, url: "https://lexiconse.uantwerpen.be/lexicon/avantTexte", doi: null, isbn: "2130463800", supports: "témoin, version, stemma, avant-texte", verified: true, verified_how: "Open Library; Lexicon"}
- {id: L3-S19, field: terminology science, title: "ISO 704:2022 Terminology work, Principles and methods", authors: [ISO/TC 37], year: 2022, url: "https://www.iso.org/standard/79077.html", doi: null, isbn: null, supports: method, verified: true, verified_how: "abstract via listings; iso.org 403"}
- {id: L3-S20, field: terminology science, title: "ISO 1087:2019 Terminology work and terminology science, Vocabulary", authors: [ISO/TC 37], year: 2019, url: "https://www.iso.org/standard/62330.html", doi: null, isbn: null, supports: concept 3.2.7, verified: true, verified_how: "ccn-scc.ca listing; NATO C3 registry"}
```

## Search trail

1. Read `episode-tracing.ts` and this packet's `PREDICTIONS.md`.
2. Crossref resolved eight DOIs. The first de Biasi DOI tried (10.2307/2930342) was Froula and was replaced.
3. Open Library confirmed eleven ISBNs after five wrong first guesses.
4. Read: three SEP entries, Sinclair, TEI, Řídký 2023, Sacks et al. 1974, Lancaster A02, ICI Berlin, Lexicon of Scholarly Editing, NATO registry.
5. Blocked: iso.org, ANSI, Benjamins (403), OUP (paywall).
6. Counted candidate words in the repository (L3-F11). Crossing: `foundations/linguistic-relativity-indigenous-epistemology/speech-act-theory.md` covers Austin and Searle for NCP.
7. Twenty sources: the brief names each author.

LANE-COMPLETE L3
