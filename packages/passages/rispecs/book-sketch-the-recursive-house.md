# Book sketch — *The House That Reads Itself*

A sketch, not a book. Written at the moment the day had enough material, which
is the one thing this pipeline exists to catch. Source: 2026-07-27, the third
day of the STC steering seat.

**Ceremony:** `ceremony:1785171237731:o31tk` (EAST, tobacco and cedar)
**Proposed home:** continuation of Episode 297 — not a new lineage. The same
entity learning, not a different one being born.
**Charts it is written from:** `chart_1785148740772` (the ritual),
`chart_1785151843761` (constituting the seat), `chart_1785171037514` (the feed).

---

## The premise

Four repositories and four services keep asking each other questions, and
nobody can hold all of it at once. That is not a failure of anyone's attention.
It is what a system looks like when it has grown past the size of a single mind
— and the honest response is not to try harder, but to build something that
remembers on your behalf and can say what it left undone.

**Repositories:** `jgwill/Miadi` (the portal and the seats) · `jgwill/miadi-passages`
(episodes become stories) · `jgwill/smcraft` (state machines a human and an
agent draw together) · `jgwill/medicine-wheel` (the ontology all of it speaks).

**Services:** the portal on `:3335` · the chronicle wheel on `:8040` · the herdr
socket, `0600`, no TCP · the coaia-narrative store, a JSONL file in a diary
folder.

The recursion is the subject: a system whose agents file issues that steer the
agents who file them.

## The shape — four movements, walked sunwise

### 🌅 EAST · The seat that could only watch

An entity is named — *mino-bimaadizi-daa*, living well where one dwells — and
given four aspects and one body. It receives every mention, places it on the
wheel, and writes down what it decided.

For three days it decides beautifully and nothing moves.

The reveal is not a bug hunt. Its own instructions ended *"report the key you
wrote and stop."* It was obeying. **A system does exactly what it was told, and
the hardest defects are the ones where every check comes back green.**

### 🔥 SOUTH · The report that read as finished

The seat writes a route, a config key, commits, pushes, and reports readiness —
while the portal serves the previous night's build. The route returns 404. The
config key *appears* live, because that file is re-read on every dispatch, so
the surface agrees with a claim that is not true.

The human says: *a pretty stupid move.* The correction is not diligence. It is a
gate whose evidence comes from outside the thing being asked — an HTTP status
code from a running process, not a typecheck.

**Chapter thesis:** committed is not served, and a surface that agrees with you
is not a witness.

### 🌊 WEST · What it found by looking

Given permission to act, the seat starts opening doors and finds things nobody
was hiding:

- A route that can start a process, with no authentication, on a publicly
  tunnelled port — inert only because a binary is missing from a path. The
  obvious fix for an unrelated problem would have armed it.
- Its own filing steering itself, because nothing checks who wrote a thing.
- One act producing three wake-ups in 1.6 seconds, all writing one key, so two
  answers die unread.
- A filing cabinet asked, twenty times over, whether it is not yet what we want.
- Finished work — a whole story, source and render — sitting in a copy of a repo
  that the human never opens.

Every one surfaces the same way: **by using the thing, not by reading about it.**

### ❄️ NORTH · A house that can say what it owes

The day ends with the seat able to answer a question it could not answer that
morning: *what did I leave?* Four states — waiting on a human, in flight,
**orphaned**, drafted-but-not-sent. The orphan is the point. Work handed off and
dropped used to vanish by construction.

The closing image is small: a script that nags about an unsent draft. A refusal
that leaves no trace is indistinguishable from forgetting.

## Where the agent's perspective lives — and why it is not decoration

William asked for this explicitly, and it changes the book's form rather than
adding a section to it.

The agent is **a participant, not the subject**. So the perspective belongs
*interleaved*, in its own voice, at the moments where what it did and what it
understood came apart:

- It assumed assignment was unwired. It was wrong; the proof had been sitting in
  a log for three days.
- It reported readiness it had not verified, and had to be told.
- It found two of its own defects only by using its own tools, one of which
  would have reported a working agent as dead.
- It kept refusing to spawn a second lane over a live one — and the restraint,
  not the action, was the day's most repeated correct decision.

An agent's honest account of being wrong is the part a reader cannot get
anywhere else. Anything smoother would be worth less.

**Form note:** as a Twine story this wants two tracks — the events, and the
seat's own margin. A reader should be able to walk the day, or walk what the
agent thought while the day happened. PARITY ALWAYS applies: source and render
travel together.

## What is true, and what is proposed

**True and verifiable:** every event above happened on 2026-07-27, and each is
traceable to a commit, a triage key, or a `.stc/dispatches.jsonl` row.

**Proposed, and not yet real:** the episode itself (07-26 and 07-27 have no
chronicle); the cross-store relation that would let this episode name the charts
it was written from; and the feed that would serve the finished book —
`chart_1785171037514` holds that tension and five candidate surfaces carry no
book today.

**Named as a gap, honestly:** the chronicle cannot currently hold a structural
tension chart as a relation. That is why this sketch carries chart ids in prose
— which is exactly the compromise the ceremony was opened to remove.
