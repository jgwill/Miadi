# 12 — The asset manifest of a walk (Iggy's Portal)

Builds jgwill/Miadi#1240. Parent jgwill/Miadi#1239. Rules: `packages/episodic-memory-schema/src/screenwalk-assets.ts`. Server side: `lib/screenwalk-assets.ts`. Doors: `app/api/screenwalks/registrations/[id]/assets/` and `app/api/screenwalks/assets/`. Addressing and custody come from the media provider (`rispecs/media-provider/`, jgwill/Miadi#1218, merged as PR jgwill/Miadi#1220).

## What exists

Every registered walk has a manifest of the media it holds or owes. Each asset has its `miadi-media:<sha256>` address when its digest is known, its source and version, its contributors, its consent, a custody state, how the factory hands it over, and whether it may be offered for reuse.

The registration stays the single source of what it holds. The manifest renders four kinds of asset from it and copies none:

| asset id | rendered from | custody |
|---|---|---|
| `video` | the registration's `video` | none in the factory: a publication surface (YouTube) is not a custodian. The video's watch URL is derived from its id |
| `transcript` | `knowledge.transcript` | a stored file on this host is asserted until the factory checks its digest. Parts held inside the record are verified by the read itself. Absent or acquiring is missing |
| `segment-map` | `knowledge.segments` | held inside the record, verified by the read itself |
| `testimony-<uuid>` | `testimonies[]` | its file on this host, digested by the factory at arrival. Verified while the file is there at the size recorded |

The current revision owes one spoken report (`spoken-report-r<n>`, jgwill/Miadi#1239). Until one is declared for that revision, the owed report is listed as missing.

What the record does not hold (a spoken report, a Short, a data sheet, a narration) is declared in an append-only event log beside the registration, `captures/screenwalk-<id>/assets.jsonl`, with an id `a-<n>`. The same log keeps every act on any asset of the walk. Each write is landed in the chronicle by path, as the registry lands its own.

## Custody

The custody state is mandatory and one of three:

- **verified retrievable**: a factory custodian holds bytes whose digest the factory checked, and they are there now.
- **asserted, not yet verified**: a custodian is named, and the factory has not checked its bytes.
- **missing**: no custodian holds them, or every custodian named has lost them.

A custodian is a provider of the media provider specification: `host` (a factory host's disk), `dropbox` or `r2`, with a holder (`gaia`, "Iggy's workspace", "Guillaume's Dropbox"). A declaration never carries a URL or a path. What the host shows now outranks an older act: a file gone is lost whatever was verified before it went, a file whose size changed asks for a new check, and a digest check that found other bytes makes the hold lost. A hold that is the only one left is flagged `last_custody`.

The factory verifies a custody only where it holds the bytes itself, on its own host. A Dropbox or R2 custody stays asserted until the media provider has its adapters.

## Consent and reuse

- A contributor is a person or an agent with a seat and a capacity. A testimony's speaker is its contributor from the record. Others are named by an act.
- An agreement names who agreed, the uses it clears (`short-form`, `portal-listening`, `episode-reuse`, `stream`, `embed`), the audience types it clears (A, B, C of jgwill/Miadi#1243, by code), and where the agreement itself is recorded. Withdrawing it removes that person's agreements and keeps the history.
- A takedown or a re-cut is requested, then honoured or declined, and the history is kept.
- An asset is offered for reuse only when its custody is verified retrievable, it is current, every named contributor's agreement is recorded, no takedown or re-cut stands, and at least one use is cleared by every contributor. The uses offered are those every contributor cleared.
- A reuse is recorded as a new contribution that relates back (`reuses` → the asset, in walk `<stamp>` at revision `<n>`). A reuse outside what the asset may offer is refused with each reason. The asset stays discoverable.

## Doors

- `GET /api/screenwalks/registrations/<id>/assets`: the manifest, with counts by custody state and the matters held. `?format=events&since=<seq>` returns the log from an event on.
- `POST /api/screenwalks/registrations/<id>/assets`: declare an asset. Required: `kind`, `label`, `source.cited` (where its existence is recorded). Optional: `ref`, `digest`, `bytes`, `mime`, `seconds`, `source.revision` (default the current one), `source.start`, `source.end`, `source.at`, `source.parent`, `version.derived_from`, `version.supersedes`, `version.generated_by`, `version.generation_log`, `publication` (`{ surface: "youtube", id }`), `custody`, `contributors`, `asserted_by`, `capacity`, `agent`, `expected_seq`. A Short takes the ref `miadi-short:<videoId>` from its video id. The same ref, digest or publication is never declared twice, and a revision's second spoken report supersedes the first.
- `GET` and `POST /api/screenwalks/registrations/<id>/assets/<asset>`: read one asset with its history, or act on it: `verify-custody`, `assert-custody`, `custody-lost`, `contributor`, `consent`, `withdraw-consent`, `request`, `settle-request`, `supersede`, `reuse`, `note`.
- `GET /api/screenwalks/assets?kind=&custody=&audience=&reusable=true`: discover assets across the walks the caller may read.

## Rights

The portal's (09): a steward, a reviewer (a facilitator of a circle of the walk's episode) and the walk's registrant read and act. No permission was added. A testimony's bytes are still handed over by its own door, to a steward or a reviewer.

## Held

- Putting and fetching media through the factory (the media provider and its agent upload door, Dropbox first) waits for Iggy's answer on what the Eva Eight delivery needs. Addresses are referenced, and no medium is fetched here.
- No asset relates to Episode 257. A declaration or a reuse naming it is refused, and the manifest names the walk, never the episode that keeps it. Guillaume lifts it.
- Who may listen to a spoken report by default, and the audience questions Q1 to Q6, are Guillaume's (jgwill/Miadi#1239, jgwill/Miadi#1243). No audience is cleared unless a recorded agreement clears it.
- Until the Shorts registry exists (jgwill/Miadi#1222, held on H1 to H3), a Short enters the manifest by declaration under its canonical id. Once it exists, the manifest is to render Shorts from it by relation, and a declaration of the same id is then superseded.
