# Delegated authorization, attenuation, revocation and identity for people and agents acting on someone else's session

2026-11-12 · method: deep-research-foundations lane (Opus class, dispatched by the Mia seat in tmux session t7-iggy-handle-for-miadi-factory-261112) · verification: 25 sources, all 25 opened on 2026-11-12, three read in part (RFC 9635 first fifth, OpenID Foundation whitepaper first 88 percent, South et al. 2025 abstract only), six are Internet-Drafts or draft specifications.

This builds on `foundations/external-research-contributor/synthesis.md` (F2, F3, F6, F7, F11) and `foundations/delegation-and-adjustable-autonomy/README.md`.

## Canonical concepts

- **Permission and authority.** Permission is direct access. Authority is the ability to cause effects, including through others (AZ-S1).
- **Attenuation.** Each link in a delegation chain may only restate or narrow what it received (AZ-S1, AZ-S5, AZ-S7).
- **Caveat.** A condition inside a credential that narrows its use. A first-party caveat is checked by the resource. A third-party caveat requires a fresh proof, a discharge, from another service (AZ-S3).
- **Delegation and impersonation.** Under impersonation the actor becomes the subject. Under delegation it keeps its own identity in `act`, and `may_act` names who may act (AZ-S8).
- **Delegation and invocation.** UCAN separates passing authority on from using it once. An invocation is signed and has a unique id (AZ-S5).
- **Transaction token.** A short-lived token bound to one transaction with an immutable context, valid in one trust domain (AZ-S17).
- **Audience and key binding.** A token names its resource (AZ-S24) and can be bound to a key (AZ-S15).
- **Workload identity.** A SPIFFE ID names a workload within a trust domain, and a short-lived document (SVID) proves it (AZ-S19).
- **Confused deputy.** A program applies its own authority to a request where the requester's should apply (AZ-S2).

## Findings

### AZ1. Delegation keeps two identities, and policy reads only the current actor

RFC 8693 says that under delegation "A is an agent for B" and keeps its own identity (AZ-S8). Nested `act` claims record prior actors, and these are "informational only" and "not to be considered in access control decisions" (AZ-S8). Two agent documents put the delegating person in `sub` and the agent in `act` (AZ-S21, AZ-S23). A chain of who acted for whom is audit evidence in OAuth, not policy input.

### AZ2. `may_act` is the standard place to name who may act

`may_act` "makes a statement that one party is authorized to become the actor and act on behalf of another party", and the authorization server checks it at exchange time (AZ-S8). The WSO2 draft binds the authorization code to the user, the client and the one `requested_actor` the user approved (AZ-S23).

### AZ3. Capabilities do not revoke themselves, and a gate per grantee does

Miller writes that a passed reference gives "unconditional, full, and perpetual access" and that "Capabilities do not directly provide for revocation" (AZ-S1). Redell's caretaker answers this: the grantor hands out a forwarder and keeps a gate that disables it (AZ-S1). Revocation is selective only when each grantee holds their own forwarder.

### AZ4. The factory connector is a deputy

Hardy's compiler overwrote a billing file because it used its own home-directory licence for a file name a user supplied (AZ-S2). His remedy is a capability supplied by the requester that "both identifies the file and authorizes" the write (AZ-S2). MCP requires servers to accept only tokens issued for them and forbids token passthrough (AZ-S11, AZ-S12). A connector that checks its global write tier (F3) before steering someone's session decides with its own authority.

### AZ5. A holder can attenuate offline

Macaroons chain HMACs so any holder can add caveats confining "when, where, by who, and for what purpose" a request is honoured, without contacting the issuer (AZ-S3). Biscuit does the same with signed blocks and Datalog checks, so that "the token cannot increase its rights with later blocks" (AZ-S4). ZCAP requires every delegated capability to carry `expires` and to be no less restrictive than its parent (AZ-S7).

### AZ6. Every revocation model has a delay, except a check at the resource

Macaroons name four strategies: short-lived credentials, freshness constraints, external state such as revocation lists, and split credentials (AZ-S3). RFC 7009 admits "a propagation delay", longer for self-contained tokens (AZ-S13). A cached introspection answer leaves "a window during which a revoked token could be used" (AZ-S14). CAEP pushes revocation events with no receiver deadline (AZ-S16). UCAN revocation allows full eventual consistency, and bounded confirmation is possible only when the revocation goes to the agent that controls the resource (AZ-S6).

### AZ7. Revocation stops future use, never effects already produced

UCAN revocations are "immutable and irreversible", kept until the revoked delegation expires, and do not guarantee loss of access through other proofs (AZ-S6). ZCAP verifiers "MUST store revoked zcaps until they expire" and should reject expiries more than three months away (AZ-S7). The factory's own revoke tool already says "a correction already read cannot be taken back" (AZ-S25).

### AZ8. Typed authorization details can carry a mission

RFC 9396 replaces flat scopes with typed objects carrying `locations`, `actions`, `identifier` and `privileges`, whose permissions "are the product of all the values" (AZ-S9). The person may grant a subset (AZ-S9). There is "no standardized mechanism to compare two arbitrary authorization detail requests" (AZ-S9), so deciding whether a request fits a grant is the resource's own logic.

### AZ9. A grant changes only by going back to approval

In GNAP a request to modify a grant "causes the AS to move the request back to the processing state", and a finalized grant cannot be revived (AZ-S10). GNAP separates the end user who operates the client from the resource owner who approves, who "may or may not be the same" person (AZ-S10). Tokens under a grant are key-bound by default and can be rotated or revoked while the grant stands (AZ-S10).

### AZ10. The transaction token is the nearest standard to a mission-bound credential

Txn-Tokens are "short-lived (on the order of minutes or less)", carry a unique `txn`, a `scope` set "as narrowly as possible" to this transaction's purpose, and a `tctx` that stays immutable through the call chain (AZ-S17). A Txn-Token "MUST NOT be accepted outside the Trust Domain" it names (AZ-S17). AIMS adds that it cannot be reused for another transaction or after the transaction details change (AZ-S20).

### AZ11. No standard translates a mission into a grant

AIMS defines the Mission as "the task or objective the Agent will pursue" and puts its translation into authorization out of scope (AZ-S20). South et al. propose turning natural-language permissions into "auditable access control configurations" without a standard to do it (AZ-S22). The sibling packet's AuthBench finding applies to any automatic translation.

### AZ12. Agent identity: one identifier, expiring credentials, granularity left open

AIMS says an agent "MUST be assigned exactly one WIMSE identifier, which MAY be a SPIFFE ID", never reassigned, with credentials that must carry an explicit expiration. It calls static API keys "an antipattern" and says the model "MUST NOT have access to an agent's credentials" (AZ-S20). SPIFFE lets one workload "span many nodes" and rotates short-lived SVIDs automatically (AZ-S19). Neither decides between per instance and per host. The OpenID whitepaper favours per-instance identifiers and finds "No popular protocol exists to support shared agents" (AZ-S21).

### AZ13. Step-up is per operation and follows scope hierarchy

An MCP server answers an under-scoped call with `insufficient_scope` naming all scopes the operation needs, and the client asks for the union (AZ-S11). Servers "MUST account for scope hierarchies, where a broader scope implies narrower ones" (AZ-S11).

## What it means for Tide Share

**L1 to L4.** P6 is a scope hierarchy the server must honour (AZ13). L4 writes into the factory, not the session, so it needs its own audience and no session grant (AZ4).

**P1 and P2, a mission-bound and person-named steering grant.** Today a steer names an approved `run_request` and a session, and its instruction is "material within the approved mission's scope, not new authority" (AZ-S25). The grant names no persons and rests on the global write tier. In this field's terms the grant holds:

1. Grantor: the person who approved the L3 instruction (P2).
2. Target: one mission id, with session and pane as `locations` and the single action `steer` (AZ8).
3. Actors: the person and agent node ids allowed to steer, the grant's `may_act` (AZ2). Each actor has a separate revocable edge, so revoking one leaves the others (AZ3).
4. Fixed context: the delivery location and capability set, immutable in the way `tctx` is (AZ10). A steer that would change either fails the check and is resubmitted as L3, which is P3 and GNAP's return to approval (AZ9).
5. Limits: max attempts, expiry and the end of the mission, whichever comes first.
6. Each steer as an invocation: its own id, the grant id, the acting node in `act`, and the person in `sub` when an agent steers for a person (AZ1, AZ-S5). F7 says records cannot hold both today.
7. The credential presented: audience-bound to the Tide Share endpoint and short-lived or key-bound (AZ-S24, AZ-S15). The grant decides, not the write tier (AZ4).

**P4.** The grant binds to the mission, not to the agent's run state, so a stopped agent with an open mission still takes L2. Tokens under the grant stay short-lived and are reissued, as GNAP rotates tokens under a standing grant (AZ9).

**P5.** Every model read here revokes future use only (AZ6, AZ7), so P5 is the field's normal behaviour. The owner's local stop for an approved L3 mission is the caretaker gate at the resource (AZ3). It must be local because only the agent controlling the resource can confirm a revocation within a bound (AZ6). A stop through the factory inherits delays such as F11's five-minute cache.

**Q4.** In every system read here, revocation authority follows issuance (AZ-S6). Two designs have evidence for two owners. Each owner issues independently and revokes only what they issued (AZ-S6). Or the offer carries one third-party caveat per owner and holds only while each owner's discharge is fresh, so either owner ends it by withholding a discharge (AZ-S3).

**Q5.** One logical agent identity across hosts is allowed (AZ-S19) if each host's credential is short-lived and expiring rather than a standing secret in an environment variable (AZ12), and if the authority that issues it is named. A participant's own agent from another trust domain would enter through identity chaining, which reissues at each boundary and may only narrow scope (AZ-S18).

## Questions for Guillaume's session

QAZ1. For a session with two owners, does an offer need both owners or either one? This decides between one issuer and a fresh discharge from each owner.

QAZ2. When one co-owner revokes, do grants the other co-owner approved continue? Issuance-chain revocation says yes, a two-discharge offer says no.

QAZ3. Does a steering grant name persons, letting any agent acting for a named person steer, or each agent node? This decides what `may_act` holds and whether every steer records both `sub` and `act`.

QAZ4. May a named steerer pass their steer to another person or agent? Capability systems allow re-delegation by default, so a no needs an explicit non-delegation caveat.

QAZ5. What is the longest acceptable time between an L2 revoke and the last steer that can land? The answer chooses between today's cache, a pushed event and a check at the local service.

QAZ6. Does each record name the host instance of the factory's one identity? This decides whether an audit can say which host's agent acted.

QAZ7. Who issues an identity to a participant's own agent on the participant's machine, the factory or the participant's own trust domain? This decides whether Tide Share needs cross-domain chaining.

QAZ8. Should the L3 approver fix the delivery location and capability set in a form a program can check? This decides whether P3 is enforced by a check or by a person's judgment.

## Cautions

- Six sources are drafts: transaction tokens, identity chaining, AIMS, the WSO2 draft (expired February 2026), UCAN revocation (release candidate) and ZCAP. Cite them by revision.
- A grant checks form, not meaning. A steer is natural language and can ask for a different mission while every field passes. The check bounds permission, while the text decides authority (AZ-S1).
- Macaroons and Biscuit are bearer tokens unless bound to a key. A copied grant is a usable grant.
- The OpenID whitepaper and South et al. are neither peer-reviewed nor normative.
- Who should be accountable, and whether a grant was fair, belong to the consent and reciprocity lanes.

## Sources

| id | title | URL or DOI | verified | via |
|---|---|---|---|---|
| AZ-S1 | Miller, M. S. (2006). Robust Composition. PhD thesis, Johns Hopkins University | https://lispmeister.github.io/file/2011/06/6365052-robust-composition-mark.s.miller-thesis.pdf | true | full text, sections 2.2 and 9.3 |
| AZ-S2 | Hardy, N. (1988). The Confused Deputy. ACM SIGOPS Operating Systems Review 22(4) | https://www.cs.utexas.edu/~witchel/S25-380L/papers/hardy88confused.pdf | true | full text |
| AZ-S3 | Birgisson et al. (2014). Macaroons. NDSS 2014 | doi:10.14722/ndss.2014.23212, https://www.ndss-symposium.org/wp-content/uploads/2017/09/04_3_1.pdf | true | full text, abstract and section II |
| AZ-S4 | Biscuit specification | https://doc.biscuitsec.org/reference/specifications | true | docs page |
| AZ-S5 | UCAN specification v1.0.0 | https://github.com/ucan-wg/spec | true | spec text |
| AZ-S6 | UCAN Revocation v1.0.0-rc.1 | https://github.com/ucan-wg/revocation | true | spec text |
| AZ-S7 | Authorization Capabilities (ZCAP) v0.4.0, CCG draft | https://w3c-ccg.github.io/zcap-spec/v0.4.0/ | true | spec text |
| AZ-S8 | RFC 8693, OAuth 2.0 Token Exchange | https://www.rfc-editor.org/rfc/rfc8693.html | true | RFC text |
| AZ-S9 | RFC 9396, OAuth 2.0 Rich Authorization Requests | https://www.rfc-editor.org/rfc/rfc9396.html | true | RFC text |
| AZ-S10 | RFC 9635, Grant Negotiation and Authorization Protocol | https://www.rfc-editor.org/rfc/rfc9635.html | true | RFC text, first fifth |
| AZ-S11 | MCP 2026-07-28, authorization | https://modelcontextprotocol.io/specification/latest/basic/authorization | true | docs page |
| AZ-S12 | MCP 2026-07-28, authorization security considerations | https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations | true | docs page |
| AZ-S13 | RFC 7009, OAuth 2.0 Token Revocation | https://www.rfc-editor.org/rfc/rfc7009.html | true | RFC text |
| AZ-S14 | RFC 7662, OAuth 2.0 Token Introspection | https://www.rfc-editor.org/rfc/rfc7662.html | true | RFC text |
| AZ-S15 | RFC 9449, OAuth 2.0 DPoP | https://www.rfc-editor.org/rfc/rfc9449.html | true | RFC text |
| AZ-S16 | OpenID Continuous Access Evaluation Profile 1.0 | https://openid.net/specs/openid-caep-1_0-final.html | true | spec text |
| AZ-S17 | draft-ietf-oauth-transaction-tokens-11 | https://datatracker.ietf.org/doc/html/draft-ietf-oauth-transaction-tokens | true | draft text |
| AZ-S18 | draft-ietf-oauth-identity-chaining-17 | https://datatracker.ietf.org/doc/html/draft-ietf-oauth-identity-chaining | true | draft text |
| AZ-S19 | SPIFFE Concepts | https://spiffe.io/docs/latest/spiffe-about/spiffe-concepts/ | true | docs page |
| AZ-S20 | draft-ietf-wimse-aims-01, AIMS | https://datatracker.ietf.org/doc/html/draft-ietf-wimse-aims | true | draft text |
| AZ-S21 | South et al. (2025). Identity Management for Agentic AI (OpenID Foundation) | https://arxiv.org/abs/2510.25819 | true | full text, first 88 percent |
| AZ-S22 | South et al. (2025). Authenticated Delegation and Authorized AI Agents | https://arxiv.org/abs/2501.09674 | true | abstract |
| AZ-S23 | draft-oauth-ai-agents-on-behalf-of-user-02 | https://www.ietf.org/archive/id/draft-oauth-ai-agents-on-behalf-of-user-02.html | true | draft text |
| AZ-S24 | RFC 8707, Resource Indicators for OAuth 2.0 | https://www.rfc-editor.org/rfc/rfc8707.html | true | RFC text |
| AZ-S25 | Miadi Factory steer and revoke tools (jgwill/Miadi#893, jgwill/Miadi#930) | no URL | true | tool schema |
