# Separation, identity and moving

Date: 2026-12-24
Lane: Claude Opus 5.6 research lane
Sources: 30, of which 30 verified. One of them (SIS05) quotes its speaker at second hand.

Here an owner is a person whose work the installation holds. A space is all the work of one owner. The product calls it a universe.

## 1. The answer in five lines

1. For a handful of owners on one machine, share the application and give each owner a separate store (SI1, SI2).
2. A separate store does not protect the shared parts around it: caches, uploads, jobs, search, logs and backups (SI3, SI4, SI5).
3. Give each space a permanent identifier that is not its name, its folder or its server's address (SI6, SI7).
4. A name may change. The old name stays reserved for the same space and travels with it (SI8, SI9, SI10).
5. A space has one writing home at a time. To move it, copy it, check it, then switch the home once (SI11 to SI16).

## 2. Terms this field uses

| term | meaning | source |
|---|---|---|
| tenant | a person or group whose data must be kept apart from the others | SIS03 |
| silo, pool, bridge | separate resources for each tenant, shared resources, or a mix | SIS01 |
| row security | a database rule that hides rows a user may not see | SIS08 |
| handle | a readable name that can change, linked to an identifier that does not | SIS19 |
| RepoJacking | taking an abandoned account name to receive the visitors of its old links | SIS15 |
| primary | the one copy that accepts new writing | SIS28 |

## 3. Findings

### Keeping work separate

**SI1. The advice changes with the number of owners.** Microsoft writes that with "only a few customers, you might want to consider using single-tenant resources that are dedicated to each customer". It also names a middle form: one application, with one database for each owner. Amazon calls separate resources "much simpler to enforce", and says that 20 separate accounts might be manageable where a thousand would hurt. (SIS02, SIS03)

**SI2. One database file per owner works on one machine.** SQLite's documentation describes it. Bluesky gave every user their own SQLite database, so that people could run a server "without having to worry about managing a database". 37signals built it for a product, then launched on one shared database because of writing from several regions. For a single machine, their engineer said, "we totally could have flipped the switch". The return to a shared database exposed many bugs, because the code had assumed that everything it could reach belonged to one customer. (SIS04, SIS05, SIS06)

**SI3. Documented leaks happened in the shared parts around the store.** In March 2023 ChatGPT showed some people the chat titles of others. A reused cache connection returned an answer that "appears valid, even if it belongs to another user". In 2026 a shared memory pool in an AI model at Cloudflare put other customers' data into 155 responses. The 37signals engineer names two more places: page caches keyed only by record number, and uploads "all dumped into one big directory". Their library covers caches, jobs, uploads and logs. It raises an error when no tenant is named. (SIS06, SIS07, SIS10, SIS11)

**SI4. Hiding rows inside a shared database or search index is weaker than it looks.** In PostgreSQL, superusers always bypass row security and table owners normally do. Its manual warns that a backup could silently leave rows out. A 2026 peer-reviewed paper reconstructed hidden PostgreSQL records by measuring time, and recovered indexed words from Elasticsearch through ranking scores. The queries ran over all the data and the filter came after. (SIS08, SIS09)

**SI5. A shared store makes it slow to restore one owner.** In April 2022 a script at Atlassian deleted 883 customer sites. Some customers waited up to 14 days. Each store held several customers, so staff had to "manually extract and restore individual pieces from our backups". The deleting command accepted a site identifier or an app identifier, and gave no warning about which one it had received. (SIS12)

### Naming a space

**SI6. Keeping the old identifiers made the repair faster.** Atlassian first restored sites under new identifiers. That took about 70 steps, because "many systems embed these identifiers in data records". It then re-used "all of the old site identifiers", which removed over half of the steps. (SIS12)

**SI7. Systems that put an address inside an identifier have had to undo it or live with it.** Recent Matrix rooms have an identifier without a server name. Matrix user identifiers still carry one. Inrupt separated people's identifiers from their storage in 2022, and announced that the old identifiers would stop working. WordPress builds a post's permanent identifier from its web address, and tells people never to change it, even when the address changes. AT Protocol keeps a permanent identifier and a changeable handle from the start. Each must point to the other before the handle is trusted. (SIS19, SIS22, SIS23, SIS24)

**SI8. A redirect after a rename is partial and can end.** After a GitHub username change, links to repositories redirect. Links to the profile and to gists return "a 404 error". The old username "becomes available for anyone else to claim", and a new repository under it can end the redirect. Slack frees an old workspace address in the same way. (SIS13, SIS14)

**SI9. Freed names are a measured risk.** A security company found 36,983 repositories open to takeover this way, 2.95% of its sample. A peer-reviewed study found 11,788 of 597,340 Go packages exposed. Jira takes a safer course. While a renamed project exists, its old key cannot be given to another project, and old links still work. (SIS15, SIS16, SIS17)

**SI10. Renaming and then moving can lose the old names.** If you export a renamed Jira project and import it, "all historical keys for that project will be removed". Each step works alone. Together they break older citations. (SIS17)

### Moving a space

**SI11. A safe move has an order, and the switch comes near the end.** AT Protocol creates the new account inactive. It copies the records, the media and the private settings, and compares counts on both sides. Then the identity points to the new host, the new account is activated and the old one is deactivated. Until the identity changes, "you can bail on the migration with no ill effects". (SIS18)

**SI12. Exports leave things behind.** Mastodon's profile move brings the followers, and "Your posts will not be moved". GitLab's export leaves out webhooks, encrypted tokens, activity logs and links between issues. In some imports every comment is credited to the person who ran the import. GitLab says not to use this export as a backup. (SIS20, SIS21)

**SI13. Git carries history well and carries only Git.** One bundle file can hold every branch, tag and commit. Git's manual says that it does not carry the stash, the configuration or the hooks. It discourages plain folder copying, because writing during the copy can corrupt it. (SIS25)

**SI14. Numbers in sequence need one place that gives them out.** Bailis and colleagues show that independent copies can create unique identifiers without talking to each other, if each has its own range. Numbers that must follow one another do require coordination. Mercurial's revision numbers are "very likely to be different in another copy", so it tells people not to cite them. (SIS26, SIS27)

**SI15. Two writing homes cost far more than a pause.** PostgreSQL says the old primary must be told that it is no longer the primary, or the result is "confusion and ultimately data loss". In 2018 GitHub lost a link between two sites for 43 seconds. Each site then held writes that the other lacked. Service was degraded for 24 hours and 11 minutes. (SIS28, SIS29)

**SI16. An owner can leave a lost host only if they prepared.** AT Protocol allows it with a key the owner holds and a copy made earlier. Without a copy, "old content would be missing". European guidance on portability asks for open formats with useful metadata, and calls tools for leaving out other people's data "a leading practice". It is cited here as practice, not as legal advice. (SIS18, SIS30)

## 4. Cautions

- Most of this evidence comes from commercial platforms with very many customers. It shows where to look. Its rates do not apply to a small group.
- Amazon, Microsoft and GitLab sell what they document. Aqua sells protection against the risk it measured, on one month of data from 2019.
- SI2 rests on two engineers' accounts. I found no measured comparison.
- SI4 describes a determined attacker. Among people who trust each other, the ordinary mistake in SI2 is more likely.
- Separate files do not stop a program or an agent that runs under one system account and can open every folder. No source here tests that case.
- The sources are North American and European.

## 5. What it asks of a design

| code | ask | rests on |
|---|---|---|
| SIA1 | Keep each space in its own folder, database and Git repository, behind one application. | SI1, SI2 |
| SIA2 | Refuse any read or write that does not name its space. | SI2, SI3 |
| SIA3 | Put the space's identifier in every cache key, upload path, job and log line. | SI3 |
| SIA4 | Build one search index per space. | SI4 |
| SIA5 | Back up and restore each space alone, and rehearse it. | SI5 |
| SIA6 | Make a delete command name what it is about to delete. | SI5 |
| SIA7 | Give each space a permanent identifier with no name, folder or host inside it. | SI6, SI7 |
| SIA8 | Keep every former name for the same space, and never give it to another. | SI8, SI9 |
| SIA9 | Put the identifier, the former names and the authors' names in the parcel that moves. | SI6, SI10, SI12 |
| SIA10 | Give out episode numbers only at the space's home. Other copies are for reading. | SI14, SI15 |
| SIA11 | Make the old home refuse writing after a move. | SI11, SI15 |
| SIA12 | Show the owner what stays behind, and count both sides before the switch. | SI11, SI12, SI13 |
| SIA13 | Let the owner take a complete copy at any time, in open formats. | SI16 |

## 6. Against the draft

Written after sections 1 to 5. V and Q are in the Miadi draft. S and C are in the orchestration kit's draft.

**Supported.** V7, one store for each universe (SI1, SI2, SI4, SI5). V11, old addresses keep their meaning (SI8, SI9). V16, one home, no writing during the move and equal counts before the end (SI11, SI14, SI15). Q2, numbers begin again in each series, because the series is the range (SI14). S4, one universe for one session (SI3).

### Contradicted

**V17 and Q1: a readable word as the identifier that never changes.** This is my main disagreement. Two installations can each choose `jerry`. Neither draft says what happens when one arrives at the other, which is the move V15 is for. A word is unique only where it was chosen (SI14), and people do rename (SI8, SI9). The draft also writes the word into the id of each memory record, `universe:<universe>:<folder>`. That is the case Atlassian found costly (SI6). Create a second identifier that two installations cannot choose alike, and use it in the records. Keep the readable word for addresses and reserve every former word.

**V15: "Its repository and its memory store are the whole of it."** V2 says otherwise. Places are kept on the factory's wheel, and the owner is written as a person's identifier on that wheel. After a move, that identifier points into the old installation. The parcel also needs the places, the names of the people cited in it, and the former names (SI10, SI12).

**V7: "With separate stores there is nothing to forget."** The leaks in SI3 happened outside the store. The draft handles one cache, in `getManifest.ts`. Its table of what stays separate should add search, other caches, uploads, jobs, logs and backups.

**V14, step 4: `MIADI_CHRONICLE_ROOT` as a fallback.** The draft says today's sessions have this variable set. In those sessions an act that names nothing would go to the first universe, and T4 would fail. Once a second universe is open, keep step 4 for a written list of old jobs, such as the timer in C3 (SI2, SI3).

### Left out

1. **Backup and restore of one universe** (SI5).
2. **A home that is lost.** V16 assumes the old home takes part. The owner needs a recent complete copy before that day (SI16).
3. **The old home after a move.** It should refuse writing and say where the universe went (SI8, SI15).
4. **What stays behind, shown first.** S13 leaves the transcripts. The owner should read that before starting (SI12).
5. **Reading files across universes.** S9 guards writing only. Separate folders alone do not make C2 true (section 4).

## 7. Not done

- The Data Transfer Initiative's page of principles did not open. Wong and Henderson's study of 230 portability requests refused automated reading. Neither is cited.
- Asana's 2025 leak through its agent connector was found only in reports by others, so it is not cited.
- Discord and npm were read about and left out, because they repeat SI8 and SI9.
- On moving a Solid pod between unrelated providers I found forum discussion and no study.
- Nothing was tested in the factory's code. What is said of it comes from the two drafts.
- How a nation or a community governs its records on someone else's machine was not researched in this lane.
