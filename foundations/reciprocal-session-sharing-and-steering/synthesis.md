# Synthesis

2026-11-12 · Mia seat (Opus class) from the five field files · cites each field's own finding codes (TS, AZ, AU, CO, RE)

## In short

No implemented system and no standard does what the specification asks at its centre: a steer bound to one mission and one named steerer, kept apart from starting new work (S1). The rest has precedent. Revocation everywhere stops future use only, and only a stop at the owner's host acts without delay (S2). A relay can gate access without reading content, and the factory's relay today reads everything (S3). A grant is permission, not a shared goal. A shared goal needs a duty to tell, a reply to a steer and a way to repair (S9). What makes sharing reciprocal rather than extractive is that each party sees the other act, states what it gives and receives, and shares the power over the connection. The session itself stays its holder's (S10).

## Findings across the fields

### S1. Mission-bound steering is new ground

No product separates steering a running task from starting new work, and none limits a steer to a task's scope (TS7). No standard compares two authorization requests or turns a mission into a grant (AZ11). The nearest models are the transaction token's immutable context (AZ10) and GNAP's rule that a grant changes only by going back to approval (AZ9). Together they give P3 a checkable form: the delivery location and capability set are fixed in the grant, and a steer that would change either is refused and returns as an instruction (QAZ8).

### S2. The owner's local stop is the primary control

Every revocation model read has a delay, except a check at the resource (AZ6). No system withdraws content already delivered (TS4, AZ7, CO2). A factory-side revoke inherits the connector's declared cache delay (`miadi-foundation:external-research-contributor`, F11). So the stop on the owner's machine (P5) is the only revoke that takes effect at once. It also has to be a recorded act that tells the other parties (RE2, QRE4).

### S3. Relay trust is a design choice with two working answers

Live Share, Code With Me, sshx and Happy forward ciphertext. tmate, Zed, Warp and every hosted agent product handle plaintext (TS1). sshx shows that a relay can enforce a write level from a verifier without the decryption key (TS2). If scope checks for steers run on the owner's host, the factory need not read steers (QTS2). Three limits hold in either design. The relay still sees who acted, on what, and when (TS1). The agent's model provider reads every steer that reaches the agent (QTS1). Audit cannot stop a relay reading. It can make alteration and split histories detectable through digests signed at both ends and witnessed checkpoints (AU1, AU2). A relay that reads is a mandatary under Quebec's private-sector Act s. 18.3 (AU12). Hosted relays also end: tmate's public servers closed in July 2025 (TS11).

### S4. The factory is a party, and the one closest to extraction

The factory receives offered content, every steer text and every mission at every level, keeps them in plain text, and is named in no relation (RE13). Read as reciprocity, Q2 is not only "who can read" but "what does the party that reads everything give back" (QRE7, QR10).

### S5. Attribution is not yet accountability

A ledger read by its operator attributes each act. The parties become accountable to each other only when each sees the other act (RE6). A read changes nothing the owner can perceive, so the owner knows of a reader only if the service shows it (RE5). No product gives participants an exportable record that attributes each keystroke or steer to a person (TS10). The audit field adds a cost. A record per read is personal data about the reader, and NIST AU-3(3) asks to limit personal information in audit records (AU9, QAU7).

### S6. The grant decides, and the grant already has a shape

A connector that checks its own global write tier before steering someone's session acts as a confused deputy (AZ4). `may_act` (RFC 8693) is the standard place to name who may steer, with the actor in `act` and the person in `sub` (AZ1, AZ2). A separate revocable edge per grantee lets one steerer be removed while the others stay (AZ3, TS3). The research-participant Grant (`seat_id`, `audience`, `issued_by`, `expires_at`, `revoked_by`) is the existing record this extends. Its branch (`feature/research-participant-976`, `1b18c0cc`) also holds `SEAT_NEVER`, which bars every seat from `request_session_steer`, `request_authorized_run` and `list_sessions`. An agent participant at L2 or L3 conflicts with that floor as written.

### S7. One identity across hosts is acceptable with short-lived credentials

The IETF agent identity draft of 2 November 2026 gives each agent one identifier, requires expiring credentials, calls static API keys an antipattern and leaves per-host granularity open (AZ12). Products use service accounts as run-as identities, or one account with a credential per device (TS12). Today's Miadi tokens have no audience or expiry (`miadi-foundation:external-research-contributor`, F2), which does not meet the draft. Run-as identity can differ from the sender: Cursor runs team follow-ups with the creator's tokens (TS5). The specification has to say under whose credentials a participant's steer makes a commit (QTS5).

### S8. Flags act on material, before the flow

A flag names whose material it is, the session takes its strictest flag, and lowering one writes a reason (CO10). Flags have to act before anyone sees the material, because most multiparty conflicts were handled after sharing, when the harm had happened (CO5). Co-owners are often unknown in advance, so any party can raise a flag that only restricts (CO5). An owner's offer cannot authorize flows of First Nations community material (CO8, CO9, AU15). Drafts stay off by default: 71% of 3.9 million people wrote something and withheld it at least once in 17 days (CO12). No product offers unsent lines (TS9).

### S9. A grant is permission, not a shared goal

Grosz and Kraus: contracting "is not in and of itself collaborative" (RE1). L3 as designed is contracting. A shared goal adds a duty to tell when the goal is met, impossible or dropped (RE2) and direction that runs both ways, so a steer can be answered with a question or an objection (RE3). A steer is delivered before it is understood. `acknowledged` shows delivery, not common ground (RE4). Repair needs a channel that is not revocation (RE2, relation.md, Wilson p. 78).

### S10. Shared power covers the connection, and the session stays its holder's

Klein's mutual directability and Ostrom's collective choice support shared power over the connection: ending it, its record, its terms, its repair (RE14, RE8). Mauss and Sahlins deny that reciprocity makes parties equal, and Kimmerer and CARE leave the last word with the party taken from (RE14). Reciprocity does not need symmetric access. A one-way share is reciprocal when something else returns (RE9). A tally of gives and receives would push close relations toward balanced exchange (QRE8).

### S11. Two owners: widen with all, narrow with any

No product handles two owners of one session (TS). Revocation authority follows issuance (AZ, "What it means", Q4). Majority and veto rules each fail one way. The rule the evidence supports is that widening a flow needs every co-owner, and any one co-owner narrows or revokes alone (CO4, interpretation). The reciprocity field adds that the second owner is asked, or at least told, before an offer takes effect (RE8, QRE9).

### S12. Retention runs on two clocks

The act record and the delivered content need separate retention. The log holds salted digests, and content stays off-log with the owner, deletable with its key (AU6). After the key is deleted, the EDPB says the digest should no longer link to the data (AU6). The retention rule has to exist before the records, as a predicate, so each purge can be shown to follow it (AU3). Which law binds depends on whether Tide Share runs as an enterprise, as Concordia research or as personal activity (QAU1). Products keep about one week (TS10).

## Where the fields disagree

- **Mentions.** Guillaume's ruling (jgwill/Miadi#962) says a mention holds nothing back. The multiparty privacy literature counts comments that mention people as co-owned (CO4). The consent field reports both and does not override the ruling (QCO2).
- **Seeing the reader.** The reciprocity field asks that the owner see each read as it happens (RE5). The audit field warns that per-read records are personal data about the reader (QAU7).
- **Where the log lives.** The audit field proposes the log on the owner's host with witnessed checkpoints (AU2). The factory's ledger is on gaia. Code With Me keeps logs only on each participant's machine (TS10).
- **Equality.** `relation.md` reads Wilson p. 79 as shared power. The reciprocity field limits it to the connection (S10) and notes that p. 79, by the index of the photographed pages, speaks of the relationship formed when a new idea is brought into being. Applying it to account holders is the specification's reading.

## What the evidence supports, proposed

| area | proposal | evidence |
|---|---|---|
| relation | the holder's description and the receiver's own text, both kept verbatim. Writing the receiver's text is the act of accepting | RE10, RE11, QRE1, Wilson pp. 32, 77 |
| L1 | the owner sees each read live. The ledger keeps a summary unless a flag applies | RE5, AU9 |
| L2 | a grant per mission naming its steerers (`may_act`), fixed delivery and capabilities, attempts, expiry, quota. A steer carries its reason and can be answered | S1, S6, RE3, QRE6 |
| L3 | the mission names an outcome both parties hold and who is told when it ends. Off by default for anyone but the owner while the agent can run commands on the owner's machine | RE1, RE2, TS6 |
| L4 | credit names the contributor, and names a steer that changed the outcome | RE12 |
| stop | the owner's local stop is primary, recorded and announced | S2 |
| relay | scope checks on the owner's host. The relay holds digests and ciphertext. The trust statement names the model provider | S3 |
| identity | one identifier per agent, short-lived credentials per host, the host recorded on each act | S7 |
| two owners | widen with all, narrow or revoke with any, the other told | S11 |
| flags | on material, strictest wins, before the flow, any party may restrict, community material needs the community | S8 |
| drafts | off by default | S8 |
| retention | two clocks, a predicate declared with the offer, each party reads and exports its own record | S12, AU13 |

## Not covered

Wave 2 was not run. These are named, not researched:

- **Being watched.** What it does to the person working in a session that others read (evaluation apprehension, workplace monitoring). It bears on L1 and on RE5.
- **Language.** Whether Quebec's Charter of the French Language applies to a service offered to people in Quebec.
- **Quota and cost.** The reciprocity field raises it (QRE6). No field measured what a steer or a mission costs the owner.
- **Engineering of host-side scope checks.** S3 shows they are possible in principle. How the owner's `tide` would check a steer against a fixed mission context is not researched.
- **Community.** No community was asked, the limit miadi-chronicle://556 recorded. Applying Wilson to session sharing is a reading.

## Questions

Every field ends with its own questions (QTS, QAZ, QAU, QCO, QRE). The exploration's `relation.md` holds QR1 to QR10. They are ordered for Guillaume's session of 2026-11-13 in the exploration's `questions-for-261113.md` (miadi-chronicle `_staging_for_new_episodes/reciprocal-session-sharing-and-steering-261112/`).
