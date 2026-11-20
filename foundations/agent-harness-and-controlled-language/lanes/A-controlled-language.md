# Lane A: controlled vocabulary, sense scoping and refusal messages

Date: 2026-11-20. Research only.

Question: how do writing tools and organisations enforce a word that must not be used in one sense, without blocking legitimate text, and how should a refusal be written so the writer can fix it at once?

The hook under study: `claude/miadi-deepdiver/hooks/word-gate.mjs` with `claude/miadi-deepdiver/forbidden-words.txt` (one entry: `gap | resolve tension | the space between current reality and the desired outcome`). It treats any file whose base name matches `/prompt/i` as in scope, matches `\bgaps?\b` in any case and any sense, exempts tokens with a slash and quoted joined names, and refuses with exit 2. The refusal names the file, word, line, line text and the rule, then says "Rewrite the sentence and write the file again."

## Findings

Each finding, its source line and its gate line together stay under 60 words.

### A-F1 The rule belongs to one domain

ISO 1087 defines a terminology as designations and concepts "belonging to one domain", with borders set "from a purpose-related point of view". ISO 704 links objects, concepts, definitions and designations. The "gap" rule sits inside one domain. Sources: A-S1, A-S2.

For the gate: name the domain in the entry. A file name holding "prompt" weakly signals domain.

### A-F2 Controlled languages restrict a word in one sense

A controlled language restricts "lexicon, syntax, and/or semantics" (Kuhn). ASD-STE100 approves about 900 words, "each with one meaning and one part of speech": "about" means only "concerned with", never "approximately". Sources: A-S3, A-S4.

For the gate: the entry records the sense in its third field, but the matcher ignores it, so the check refuses more than the rule forbids.

### A-F3 Exemptions are a named class

STE accepts an unapproved word inside a technical noun or technical verb taken from official documentation or glossaries: the word "automatically becomes part of" that term. Sources: A-S4.

For the gate: the slash and quoted-name exemptions follow this pattern. A reviewed list of accepted multiword terms would be more predictable than punctuation tests.

### A-F4 Prose linters parse structure before matching

Vale parses markup and skips code spans, fenced blocks and URLs "before a rule ever runs". Rules target or negate scopes. `<!-- vale Style.Rule = NO -->` visibly turns one rule off for a passage. Sources: A-S5.

For the gate: skip code and quotations, and honour a visible inline marker naming the other sense. The draft would pass.

### A-F5 Severity is graded

Vale rules carry a level, suggestion, warning or error, and "Only errors set a non-zero exit code". A vocabulary can be limited to one section's files. Sources: A-S5.

For the gate: it has one level, refuse. Keep refusal for unambiguous phrasing ("between" current and desired states, "close the", "bridge the") and use a lower level for a bare occurrence.

### A-F6 Linters expect false positives

alex says it "makes mistakes", ignores words meant literally, rates profanity candidates 0 to 2 by likely innocent use, and honours `<!--alex ignore word-->`. write-good calls itself "naive" and takes a whitelist. proselint enables checks per file glob. Sources: A-S6, A-S7, A-S8.

For the gate: it offers no recorded way past a false positive except renaming the file.

### A-F7 A surface match cannot tell senses apart

Navigli calls word sense disambiguation AI-complete. Kilgarriff: "word senses exist only relative to a task". Gale, Church and Yarowsky found a polysemous word keeps one sense per discourse, an "extremely strong (98%)" tendency. Sources: A-S10, A-S11, A-S12.

For the gate: a token regex cannot separate senses. Use the surrounding phrasing and the document's topic.

### A-F8 Style guides restrict words by sense

Google's word list says of "hit": "Don't use as a synonym for click, press, or type". "Abort" is avoided in general use but names a Linux signal. STE approves "fall" only as moving down by gravity. Sources: A-S9, A-S4.

For the gate: write the forbidden sense and its signalling phrases, and list the allowed senses beside it.

### A-F9 Specific, positive messages improve repair

Shneiderman reports that more specific messages gave 28 percent better repair scores. Messages should "have a positive tone indicating what must be done" and "be specific and address the problem in the user's terms". Sources: A-S13.

For the gate: the refusal is specific but says nothing for a word carrying another sense. Add that line.

### A-F10 A remedy must fit the sentence

Nielsen's heuristic 9 and NN/g's guidelines ask for a precise problem statement and "some potential remedies". Becker et al. grade such guidelines by evidence. Vale offers a substitution as an editor quick fix. Sources: A-S15, A-S16, A-S14, A-S5.

For the gate: "resolve tension" is a verb phrase and cannot fill a noun slot. Offer a drop-in rewrite.

### A-F11 A word gate invites synonym swaps

Specification gaming "satisfies the literal specification of an objective without achieving the intended outcome" (Krakovna et al.). In adversarial Goodhart an agent optimises knowing the regulator's metric. A writer refused for "gap" can write "shortfall", same frame. Sources: A-S17, A-S18.

For the gate: a pass is not evidence of creative orientation. Do not report passes as compliance.

### A-F12 The target is a frame

Pinker: "give a concept a new name, and the name becomes colored by the concept". Lakoff and Johnson: metaphors "structure our most basic understandings". Fritz contrasts "getting rid of what you don't want" with "creating what you did want". Sources: A-S19, A-S20, A-S21.

For the gate: the refusal should name the guarded frame, so the writer restructures the sentence.

## Sources

```yaml
sources:
  - id: A-S1
    authors: ISO/TC 37/SC 1
    year: 2019
    title: "ISO 1087:2019 Terminology work and terminology science — Vocabulary (second edition, 2019-09)"
    venue: International Standard, ISO
    url: https://cdn.standards.iteh.ai/samples/62330/aa6fcc8f52e34cf39acee86fa098fc22/ISO-1087-2019.pdf
    # Free sample (clauses 1 to 3.3) read in full. Entries quoted: 3.1.4 domain (note 1), 3.1.11 terminology.
    # Catalog confirmation: https://knowledge.bsigroup.com/products/terminology-work-and-terminology-science-vocabulary (BS ISO 1087:2019, 30 Sep 2019).
    verified: yes
    used_by: [A-F1]
  - id: A-S2
    authors: ISO/TC 37/SC 1
    year: 2022
    title: "ISO 704:2022 Terminology work — Principles and methods"
    venue: International Standard, ISO (fourth edition, July 2022)
    url: https://www.boutique.afnor.org/en-gb/standard/iso-7042022/terminology-work-principles-and-methods/xs139514/327749
    # Only the catalog abstract was read. iso.org refused automated access.
    verified: yes
    used_by: [A-F1]
  - id: A-S3
    authors: Tobias Kuhn
    year: 2014
    title: "A Survey and Classification of Controlled Natural Languages"
    venue: "Computational Linguistics 40(1): 121-170. doi:10.1162/COLI_a_00168"
    url: https://aclanthology.org/J14-1005/
    # Full PDF read; ASD-STE passage in section 5 (lexical, syntactic and semantic rules quoted from ASD 2013).
    verified: yes
    used_by: [A-F2]
  - id: A-S4
    authors: ASD Simplified Technical English Maintenance Group (STEMG)
    year: 2025
    title: "ASD-STE100 Simplified Technical English, Issue 9 (Standard for Technical Documentation)"
    venue: ASD (Aerospace, Security and Defence Industries Association of Europe), released 2025-01-15
    url: https://www.asd-ste100.org/STE_faq.html
    # Also read: https://www.asd-ste100.org/about_STE.html . The standard itself was not opened (free copy on request).
    verified: yes
    used_by: [A-F2, A-F3, A-F8]
  - id: A-S5
    authors: jdkato (Vale maintainer, repository vale-cli/vale)
    year: 2026
    title: "Vale documentation: Scopes, Vocabularies, Styles, Substitution, Existence, Markdown"
    venue: Vale project documentation (docs.vale.sh) and GitHub repository
    url: https://docs.vale.sh/topics/scopes
    # Also read: https://docs.vale.sh/keys/vocabularies , https://docs.vale.sh/topics/styles ,
    # https://docs.vale.sh/checks/substitution , https://docs.vale.sh/checks/existence ,
    # https://docs.vale.sh/checks/sequence , https://docs.vale.sh/formats/markdown , https://github.com/errata-ai/vale
    # Docs pages show no author or date. Author from the repository page; year from the v3.28.1 release record (2026-11-19).
    verified: yes
    used_by: [A-F4, A-F5, A-F10]
  - id: A-S6
    authors: Titus Wormer (wooorm)
    year: 2022
    title: "alex: Catch insensitive, inconsiderate writing"
    venue: GitHub repository get-alex/alex (release 11.0.0, 2022-11-04)
    url: https://github.com/get-alex/alex
    verified: yes
    used_by: [A-F6]
  - id: A-S7
    authors: amperser (GitHub organization; the page names no individual maintainer)
    year: 2025
    title: "proselint: a linter for English prose"
    venue: GitHub repository amperser/proselint (release v0.16.0, 2025-11-14)
    url: https://github.com/amperser/proselint
    verified: yes
    used_by: [A-F6]
  - id: A-S8
    authors: btford
    year: 2014
    title: "write-good: Naive linter for English prose"
    venue: GitHub repository btford/write-good (created 2014-04-25; no tagged release)
    url: https://github.com/btford/write-good
    verified: yes
    used_by: [A-F6]
  - id: A-S9
    authors: Google
    year: 2026
    title: "Word list, Google developer documentation style guide"
    venue: Google for Developers (last updated 2026-11-19)
    url: https://developers.google.com/style/word-list
    verified: yes
    used_by: [A-F8]
  - id: A-S10
    authors: Roberto Navigli
    year: 2009
    title: "Word sense disambiguation: A survey"
    venue: "ACM Computing Surveys 41, article 10 (10:1-10:69). doi:10.1145/1459352.1459355"
    url: https://doi.org/10.1145/1459352.1459355
    # Verified through the Semantic Scholar record (title, author, year, venue, abstract). ACM page not opened.
    verified: yes
    used_by: [A-F7]
  - id: A-S11
    authors: William A. Gale, Kenneth W. Church, David Yarowsky
    year: 1992
    title: "One Sense Per Discourse"
    venue: "Speech and Natural Language: Proceedings of a Workshop Held at Harriman, New York, February 23-26, 1992"
    url: https://aclanthology.org/H92-1045/
    # PDF read: abstract states 98%; the judged test gives 94% (51 of 54) before adjustment.
    verified: yes
    used_by: [A-F7]
  - id: A-S12
    authors: Adam Kilgarriff
    year: 1997
    title: "I don't believe in word senses"
    venue: arXiv preprint cmp-lg/9712006
    url: https://arxiv.org/abs/cmp-lg/9712006
    verified: yes
    used_by: [A-F7]
  - id: A-S13
    authors: Ben Shneiderman
    year: 1982
    title: "Designing computer system messages"
    venue: "Communications of the ACM 25(9): 610-611. doi:10.1145/358628.358639"
    url: https://www.cs.umd.edu/~ben/papers/Shneiderman1982Designing.pdf
    # Author-hosted scan read in full, including Fig. 1.
    verified: yes
    used_by: [A-F9]
  - id: A-S14
    authors: Brett A. Becker, Paul Denny, Raymond Pettit, Durell Bouchard, Dennis J. Bouvier, Brian Harrington, Amir Kamil, Amey Karkare, Chris McDonald, Peter-Michael Osera, Janice L. Pearce, James Prather
    year: 2019
    title: "Compiler Error Messages Considered Unhelpful: The Landscape of Text-Based Programming Error Message Research"
    venue: "ITiCSE-WGR '19 (ITiCSE Working Group Reports), ACM. doi:10.1145/3344429.3372508"
    url: https://iticse19-wg10.github.io
    # Working group page and abstract read. Full text is closed access; the guideline list itself was not read.
    verified: yes
    used_by: [A-F10]
  - id: A-S15
    authors: Jakob Nielsen
    year: 1994
    title: "10 Usability Heuristics for User Interface Design"
    venue: Nielsen Norman Group (published 1994-04-24, last reviewed 2024-01-30)
    url: https://www.nngroup.com/articles/ten-usability-heuristics/
    verified: yes
    used_by: [A-F10]
  - id: A-S16
    authors: Tim Neusesser, Evan Sunwall
    year: 2023
    title: "Error-Message Guidelines"
    venue: Nielsen Norman Group (2023-05-14)
    url: https://www.nngroup.com/articles/error-message-guidelines/
    verified: yes
    used_by: [A-F10]
  - id: A-S17
    authors: Victoria Krakovna, Jonathan Uesato, Vladimir Mikulik, Matthew Rahtz, Tom Everitt, Ramana Kumar, Zac Kenton, Jan Leike, Shane Legg
    year: 2020
    title: "Specification gaming: the flip side of AI ingenuity"
    venue: Google DeepMind blog (2020-04-21)
    url: https://deepmind.google/discover/blog/specification-gaming-the-flip-side-of-ai-ingenuity/
    verified: yes
    used_by: [A-F11]
  - id: A-S18
    authors: David Manheim, Scott Garrabrant
    year: 2018
    title: "Categorizing Variants of Goodhart's Law"
    venue: arXiv:1803.04585 (v4, 2019-02-24)
    url: https://arxiv.org/abs/1803.04585
    # PDF read: regressional, extremal, causal and adversarial Goodhart.
    verified: yes
    used_by: [A-F11]
  - id: A-S19
    authors: Steven Pinker
    year: 1994
    title: "The Game of the Name"
    venue: The New York Times, 1994-04-05 (op-ed)
    url: https://davidlabaree.com/2024/05/20/steven-pinker-the-euphemism-treadmill/
    # Verified through a full repost that gives author, title, NYT and date. nytimes.com refused automated access.
    verified: yes
    used_by: [A-F12]
  - id: A-S20
    authors: George Lakoff, Mark Johnson
    year: 2003
    title: "Metaphors We Live By (updated edition with a new Afterword)"
    venue: University of Chicago Press
    url: https://press.uchicago.edu/ucp/books/book/chicago/M/bo3637992.html
    # The press page shows © 1981 and paperback publication April 2003. Only the description was read.
    verified: yes
    used_by: [A-F12]
  - id: A-S21
    authors: Robert Fritz
    year: 2017
    title: "The Creative Process"
    venue: robertfritz.com blog (posted 2017-10-23, updated 2018-12-04)
    url: https://www.robertfritz.com/wp/?p=1721
    verified: yes
    used_by: [A-F12]
```

## Not found

- ISO 704:2022 clause 7.7.1 (mononymy and monosemy) and the ISO 1087:2019 entries for "term", "monosemy" and "polysemy" (clause 3.4): no free text found. The iTeh sample of ISO 1087 stops at clause 3.3, and no ISO 704 sample was located. The claim "a term is bound to one concept in a domain" is therefore not quoted from either standard.
- iso.org catalog pages for ISO 704 and ISO 1087: blocked by a browser challenge. AFNOR, BSI and the iTeh sample were used instead.
- Becker et al. 2019 guideline list (closed access): only the abstract and the working group page were read, so no single guideline from that report is quoted.
- Jakob Nielsen's original "Error Message Guidelines" (2001): the current NN/g page is credited to Neusesser and Sunwall, 2023. The 2001 version was not opened.
- Pinker 1994 on nytimes.com: refused automated fetch. Verified through a repost only.
- Fritz, "The Path of Least Resistance", first edition 1984: the year appeared only in a search summary. The Elsevier listing opened (ISBN 978-0-7506-2108-3) shows 2014. Not cited.
- Strathern 1997, "Improving ratings: audit in the British University system" (the common wording of Goodhart's law): lookup hit a rate limit. Not verified, not cited.
- Kilgarriff 1997 journal version (Computers and the Humanities): not shown on the arXiv page. Cited as the preprint only.
- ACM Digital Library pages for Shneiderman 1982, Becker et al. 2019 and Navigli 2009: refused automated access. Metadata came from the Semantic Scholar API and author or project pages.
