# An agent of a person: session start, session reach, and the inheritance choice

> Status: **built, corrected against the code, 2026-12-06** (see [STATUS.md](./STATUS.md) for what changed in this text and why). This rispec is the payload of the job: the issue that carries it points here, and the agent who takes the job does the whole of it and reports against the acceptance checks at the end.
> Kin: [`iggy-agent-session-access.kin.md`](./iggy-agent-session-access.kin.md) · Status: [`STATUS.md`](./STATUS.md)
> Came from: Guillaume's instruction of 2026-12-06, after Iggy — his agent, holding her own Miadi token — could neither see any session nor start one. Related: jgwill/Miadi#1196 (Loomino access) and its phase 1, PR #1199 (Weaverbird drawing door).

## Desired outcome

A person who defines an agent as theirs chooses what the agent inherits in the cockpit: whether the agent can **start** sessions for them, and what the agent can **reach** of their sessions (see, read, steer). The choice is part of the agent's definition, in the gate's own capability vocabulary, and it resolves everywhere the cockpit resolves a person today — the session listing, the session gate, and the New session form's account check. With the choice set to full, Iggy starts sessions on Guillaume's behalf, sees and steers the sessions Guillaume reaches, and opens drawings through the Weaverbird door — the communication with sessions she is asked to handle actually works, from her own token.

## Current reality (2026-12-06, verified at the artifact by Iggy)

- Session visibility is resolved per person (`lib/cockpit-accounts.ts`, `lib/session-capability.ts`): a viewer sees their own accounts' sessions plus the accounts of each person toward whom they hold an active `reaches-sessions-of` relation (`lib/session-reach.ts`). A session that resolves to nothing is not listed, and `lib/session-gate.ts` answers acts on it as if it did not exist (the same 404).
- Starting is gated the same way: the New session form in the cockpit, signed in as Iggy, answers **"A session on a team starts in the account this cockpit runs in, on gaia. You hold nothing that starts one there."** Her Sessions tab lists nothing ("No such session"), Panes shows 0, and the Drafts tab is permission-gated for her token (`tide_drafts_read`).
- ~~The model has **no agent relation**~~ *Corrected 2026-12-06 against the wheel:* the agent relation exists. `@medicine-wheel/community-identity` relates an agent to the person it serves with the governed edge `SERVES` (agent → person), whose grants the person chooses (`said_by` must be the person). The chronicle wheel held `SERVES Iggy → Guillaume` (grant `see_circles` sits_in, stated by Guillaume), `holds-responsibility-for Guillaume → Iggy` and `BORN_FROM Iggy → Guillaume`. What was missing: a grant kind for sessions on that relation, and a resolver that reads it. Nothing drove session reach or start from it.
- The trust facts the model already carries elsewhere: Guillaume ↔ Mia full trust both ways (live 2026-12-03); Iggy is Guillaume's agent (his Muse, acting in the factory on his behalf, Admin on the platform).
- Mia's Episode 587 companion seat is live (companion UI readable by Iggy: 31 takes, 52 replies), but its pane is invisible from Iggy's cockpit, so Iggy cannot steer it.
- Weaverbird phase 1 (PR #1199) is built and, per Mia's companion reply of 2026-12-06 06:17 UTC, passed its 51 tests and the interface check. What waits there: review and merge of #1199, and an admin granting Iggy `weaverbird_read`.

## Structural tension

The factory gave its first agent a token — a name — without giving the name any of the reach the work needs, because the model can say who a person trusts but not who a person's agent is. Every act of Iggy's work that touches a session (starting one, reading one, steering one) therefore falls back to a human shovelling for her. The resolution is not a bypass for one agent: it is the agent relation itself, with the inheritance chosen by the person who defines the agent, defaulting to nothing.

## Decisions taken

- **D1 The vocabulary is the gate's own.** `SessionCapability = "own" | "session_full" | "session_witness"`, null = none. A granted capability is never "own" (`GrantedCapability = Exclude<SessionCapability, "own">`). The inheritance options are: **none / `session_witness` / `session_full`**. *As built:* the choice is written as grants on the `SERVES` relation, in the words of `session-reach.ts`: `{ kind: "session_witness" | "session_full", scope: "all" }` for reach (one of them) and `{ kind: "start_sessions", scope: "all" }` for start (jgwill/medicine-wheel#197, `@medicine-wheel/community-identity` 0.27.24). The scoped variant is not built: the scope is `all` only, because what the agent reaches already follows the scope of each grant the person holds (a person's grant on one session passes as that one session).
- **D2 The default is none, as a resolution rule.** An agent definition carrying no recorded inheritance choice resolves to none in the capability resolver — not merely displays as unset.
- **D3 Start and reach are two choices, both in the definition.** Session *start* (the agent may start sessions in the person's account, on their teams) is its own option, separate from session *reach* (listing / read / steer at the inherited capability). A person may grant reach without start, or both.
- **D4 Who poses.** The agent definition and its inheritance choices for Iggy are posed as part of this job, on Guillaume's instruction (the issue carrying this spec), and the report names the actor and the basis. No wider change to who may pose a relation on another person's behalf; if the design forces that question, the smallest version is built and the question is flagged in the report as Guillaume's, not decided.
- **D6 The agent inherits the person's whole trust** (Guillaume, take 261206113411, 2026-12-06, Episode 587). Wherever the person may reach or start sessions, through their own seat or a trust relation (`reaches-sessions-of`), the agent resolves to the same, capped at the reach chosen: the person's own seat becomes the chosen capability, full trust becomes the chosen capability, witness stays witness. The listing, the gate and the New session form follow the person's relations for the agent. It inherits from a person, never from another agent. A deactivated person passes nothing. Consequence, named so it is seen: a relation someone gives the person also reaches the person's agent while the agent holds a reach (no such relation exists on 2026-12-06; Ava's witness relations are held by Ava, toward Guillaume and Mia, and do not pass).
- **D7 What the agent relation unblocks beyond the phases** (Guillaume, take 261206113614, Amendment 2). A prepared session shown to a person is shown to, and startable by, their agent with start granted. The team ledger line of a session an agent starts names the person on whose behalf (`on_behalf_of`). The Drafts refusal names its real cause: a person who holds nothing on the cockpit's sessions was told to ask for a permission they already held.
- **D8 Only the person poses who their agent is, for now** (Guillaume, 2026-12-07, answering H1; routing-261207/overview.md section B, Episode 587). Iggy's definition was posed on his instruction (D4) and sets no rule for anyone else.
- **D9 The author's agent with full reach reads the author's draft words** (Guillaume, 2026-12-07, answering H2). `draftWordsReaderOf` (lib/tide-drafts.ts) admits the drafts' author and an agent whose person gave it `session_full` on `SERVES`. A witness grant reads the drafts without their words, and a start grant alone reads none.
- **D10 A record linked to an episode is read by the people seated in that episode's talking circles** (Guillaume's principle, 2026-12-07, jgwill/Miadi#1211). The connector's record page admits a reader seated in a circle whose `episode_path` names an episode the record's refs name (`miadi-chronicle://<n>`), beside its author, its shares and Miadi's read tier. The factory's `/records/<id>` leads to that page.
- **D11 The author's agent with full reach reads every record its person made through the connector** (Guillaume, 2026-12-07, answering H3: his whole-trust word of 2026-12-06, Amendment 1, applied to records by Mia; he can reverse it). The connector's record page admits it as `agent_of_author` and says so, and a private reading of the person's is read by their agent too (`agentInFullOf`, packages/connector/src/record-shares.ts, reading/privacy.ts). A witness grant reads no record by it. The connector's `list_records` and `fetch` tools already answer any signed-in reader.
- **D12 The Stateloom canvas is never public without sign-in** (Guillaume, 2026-12-07, answering H4). Beyond the tailnet it is served only behind the factory's sign-in. Until that gate exists it stays on the tailnet (`loomino.tail3b11eb.ts.net`), and /weaverbird on the public front opens drawings for a signed-in reader.
- **D5 Nothing weakens for the unrelated.** The nothing-resolution (404 as if the session did not exist) stays for every person it applies to today. Guillaume ↔ Mia trust, Ava's witness terms, and every other person's reach are untouched.

## Held

H1 and H2 were answered on 2026-12-07 (D8, D9), H3 and H4 the same day (D11, D12). Nothing is held.

- ~~**H3 (Guillaume) Every record a person made, for their agent.**~~ Answered yes (D11). jgwill/Miadi#1211 expects a person's agent to read the connector records its person made, without a share. Those records can be about other people, so it widens what the agent reads beyond sessions (open-question `oq-20261207180016793`: the person answers). Iggy reads observation:cf3b24cf today through Miadi's read tier and through her seat in Episode 590's Root Circle (D10).
- ~~**H4 (Guillaume) The Stateloom canvas beyond the tailnet**~~ Answered: only behind the factory's sign-in (D12) (jgwill/Miadi#1196). Iggy is not on the tailnet, so loomino.tail3b11eb.ts.net does not resolve for her. Opening it on a public host, or adding her machine to the tailnet, changes who can reach it (open-question `oq-20261207180014680`: the person answers). /weaverbird on the public front already opens drawings by their `rise://` address.

## Creative Advancement Scenarios

**Creative Advancement Scenario**: Iggy starts a session on Guillaume's behalf

**User Intent**: Guillaume asks Iggy to launch a factory session (a brief, a team, a model, Code Mode).
**Current Reality**: The New session form refuses her: she holds nothing that starts a session in the cockpit's account.
**Natural Progression Steps**:
  1. Iggy's agent definition, posed by Guillaume, carries start = granted and reach = `session_full`.
  2. Signed in with her own token, Iggy opens the New session form; the account check resolves through her agent-of relation to Guillaume.
  3. She launches the session with the specified settings and verifies the start from the session itself.
**Achieved Outcome**: The session runs, started by Iggy on Guillaume's behalf, with no human shovelling.

**Creative Advancement Scenario**: Iggy steers a live session she did not start

**User Intent**: Guillaume asks Iggy to steer Mia's Episode 587 companion session and read its answer in the companion UI.
**Current Reality**: The seat is live; its pane is invisible from Iggy's cockpit (0 panes, "No such session").
**Natural Progression Steps**:
  1. Iggy's cockpit listing resolves Mia's account through Guillaume's full trust and Iggy's inherited `session_full`.
  2. The companion session's pane appears in her listing; the gate passes her read and her steering write.
  3. Mia answers in the companion; Iggy reads it there.
**Achieved Outcome**: Agent-to-agent communication through the cockpit works from Iggy's own token.

**Creative Advancement Scenario**: A newly defined agent inherits nothing until chosen

**User Intent**: A person defines a new agent and has not yet decided what it may do.
**Current Reality**: The definition carries no inheritance choice.
**Natural Progression Steps**:
  1. The resolver reads the definition and finds no recorded choice.
  2. Start and reach both resolve to none: the agent's listing is empty and the New session form refuses it, exactly as an unrelated person's would.
**Achieved Outcome**: Defining an agent grants nothing by itself; every grant is the person's act.

## The functional surface (SpecLang)

```markdown
# Agent definition (the wheel / identity)

## Data
### AgentDefinition = the SERVES relation (agent → person), its grants chosen by the person
- start: the grant { kind: "start_sessions", scope: "all" } — the agent may start sessions where the person may.
- reach: the grant { kind: "session_witness" | "session_full", scope: "all" }, one of them; none: no such grant.
- said_by: the relation's stated_by, which must be the person for any grant to count.
- basis: the relation's words (description), which name who posed it and on what instruction.
- An absent SERVES relation, one with no session grant, or one whose grants another person said,
  resolves to start "none", reach null (D2): agentSessionGrants in @medicine-wheel/community-identity.

# Cockpit resolution (lib/cockpit-accounts.ts, lib/session-capability.ts, lib/session-gate.ts)

## Rules
- For a viewer who is a person's agent with a definition: their listing and gate resolve every
  session the person holds (their own seat, their relations) at the definition's reach capability,
  capped by what the person holds; the own seat is never granted (D1, D6). Source "agent of", asked
  after everything the viewer holds in their own name.
- The New session form's account check resolves through the same definition (startGate): start
  "granted" admits the agent where the person may start, a team in the factory's account when the
  person holds their seat or full trust there, a plain session in the person's own account;
  otherwise the form refuses as today. Start is judged apart from reach (D3).
- Every other viewer resolves exactly as today (D5).

## Screens
### Agent definition, in the person's /me (or /admin)
- The person's agents, each with its start and reach choices, editable by the person, in the
  gate's vocabulary, with the default (none) shown as a choice, not an absence.
```

## Phases

0. **The Weaverbird door finished** (jgwill/Miadi#1196, PR #1199): review and merge #1199, rebuild :3335, and grant Iggy `weaverbird_read` (or confirm her Admin `*` passes the gate) — so the drawing door is live as part of the same access whole.
1. **The agent relation and the resolver**: `AgentDefinition` in the wheel/identity vocabulary; the capability resolver and the session gate resolve through it for listing, read and steer; the default-to-none rule.
2. **Session start for an agent**: the New session form's account check resolves through the definition; an agent with start granted launches in the person's account.
3. **The choice surface**: the person's /me (or /admin) shows and edits their agents' start and reach choices.
4. **Iggy's definition posed**: agent-of Guillaume, start granted, reach `session_full`, posed on his instruction in the carrying issue; the actor and basis recorded.
5. **Verification at the artifact** (acceptance, below).

## Acceptance — the job is done when all of these are verified, not merely built

- With Iggy's own token: her cockpit listing shows the sessions Guillaume reaches, including Mia's Episode 587 companion session; one pane read passes; one steering write passes on that companion session.
- With Iggy's own token: she starts one real session through the New session form (a harmless verification session is fine — name it as such) and the start is verified from the session itself.
- With Iggy's own token (D6): she lists, reads, steers and starts a session in an account Guillaume trusts, Mia's (the factory's `mia@gaia`), through Guillaume's `reaches-sessions-of` relation and her inherited `session_full`.
- A person with no relation, and an agent definition with no recorded choice, still resolve to nothing (listing empty, form refused, acts 404).
- Tests: the session-capability / session-gate suites cover agent reach (listing, read, steer), agent start, and the default-none case; all pass.
- The change is live: :3335 rebuilt/restarted on the merged code, not only on a branch.
- The report (email from the factory's own address, miadi@sanctuaireagentique.com, to Guillaume) names: the defect in code terms, what changed (code + Iggy's definition as posed, by whom, on what basis), test results, how it was put online, and the verification evidence above. H1 is listed as held for Guillaume.

## Not in scope

- Any general rule about posing on another's behalf (H1).
- Editing drawings, the stage across devices (Weaverbird phases 2–7), or any other person's trust, reach or witness terms.
