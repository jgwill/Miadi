# Separation, identity and moving

Date: 2026-12-24
Lane: Claude Opus 5.6 research lane
Sources: 31, all 31 opened and read for the claim they support. Two of them are second-hand reports of someone else's words, and their `via` line says so.

In this page an "owner" is a person whose work the installation holds. A "space" is all the work of one owner. The product calls it a universe.

## 1. The answer in five lines

1. For a handful of owners on one machine, give each owner a separate store and share the application (SI1, SI2).
2. Separate stores do not cover the shared parts around them: caches, uploads, background jobs, search, logs, backups (SI3, SI4, SI5).
3. Give each space a permanent identifier that is not its name, its folder or its server address (SI6, SI7).
4. A name may change, but an old name stays reserved for the same space and travels with it (SI8, SI9, SI10).
5. A space has one writing home at a time. To move it, copy it, check it, then switch the home once (SI11 to SI15).

## 2. Terms this field uses

| term | meaning | source |
|---|---|---|
| tenant | the person or group whose data must be kept apart | SIS02 |
| silo | each tenant has resources of their own | SIS01 |
| pool | tenants share the same resources, and the software tells them apart | SIS01 |
| bridge | some parts are shared and some are separate | SIS01 |
| row security | a database rule that hides rows a user may not see | SIS07 |
| handle | a readable name that can change, linked to an identifier that does not | SIS21 |
| repojacking | taking an abandoned account name to receive the visitors of its old links | SIS16 |
| split brain | two copies both believe they are the one that may write | SIS29 |
| mirror | a copy of a Git repository with every branch, tag and note | SIS27 |

"Tenant" is a commercial word. It suits the software and does not suit the screen.

## 3. Findings

### Keeping work separate

**SI1. The advice changes with the number of owners, and yours is the small case.** Microsoft writes that with "only a few customers, you might want to consider using single-tenant resources that are dedicated to each customer". Amazon calls separate resources "much simpler to enforce". Its example says that 20 separate accounts might be manageable and a thousand would hurt. Microsoft also describes a middle form, one application with one database per owner. (SIS01, SIS02)

**SI2. One database file per owner is a proven choice on one machine.** SQLite's own documentation names it. Bluesky gave every user their own SQLite database, so that a person could run a server "without having to worry about managing a database". 37signals tried it for a product and launched on one shared database instead. The reason was writing from several regions of the world. For one machine, their engineer said, "we totally could have flipped the switch". Going back to a shared database produced many bugs, because the code had assumed that everything in reach belonged to one customer. (SIS03, SIS04, SIS05)

**SI3. Leaks happen in the shared parts around the store.** In March 2023 OpenAI's service showed some people the chat titles of others. A reused cache connection returned another person's data, and the answer "appears valid, even if it belongs to another user". In 2026 a shared memory pool at Cloudflare's hosted AI model returned text from other customers in 155 responses. The 37signals engineer names two more places: page caches keyed only by record number, and uploads in "one big directory". Their library therefore covers caches, jobs, uploads and logs, and it raises an error when no tenant is named. (SIS05, SIS06, SIS09, SIS10)

**SI4. Hiding rows in a shared database or search index is weaker than it looks.** PostgreSQL says table owners normally bypass row security, and so do superusers. It warns that a backup could silently leave rows out. A 2026 peer-reviewed paper recovered hidden records from PostgreSQL by timing. It recovered indexed words from Elasticsearch through ranking scores. The hidden data had still been read before it was filtered. (SIS07, SIS08)

**SI5. A shared store makes it slow to restore one owner.** In April 2022 a script at Atlassian deleted 883 customer sites. Some customers waited up to 14 days. Each data store held several customers, so staff had to "manually extract and restore individual pieces from our backups". The deleting command accepted a site identifier or an app identifier and did not say which it had received. (SIS11)

### Naming a space

**SI6. Keeping the old identifiers was the faster repair.** Atlassian first restored sites under new identifiers. That took about 70 steps, because "many systems embed these identifiers in data records". Then it re-used "all of the old site identifiers", which removed over half of the steps. (SIS11)

**SI7. Several systems first put the server's address in the identifier, and then had to live with it.** Newer Matrix rooms have an identifier without a server name. Matrix user identifiers still carry one. Inrupt separated a person's identifier from their storage in 2022, and the old form of identifier stopped working. WordPress used a post's web address as its permanent identifier. Its moving guide now says never to change that column, even when the domain changes. AT Protocol separates the two from the start: a permanent identifier, and a handle that may change. Each must point to the other before the handle is trusted. (SIS21, SIS24, SIS25, SIS26)

**SI8. A redirect after a rename is partial and temporary.** After a GitHub username change, repository links redirect. Profile and gist links return "not found", and code-owner files must be edited by hand. The old username "becomes available for anyone else to claim". A new repository under the old name ends the redirect. Slack does the same with workspace addresses. npm does not offer renaming an account at all. (SIS12, SIS14, SIS15)

**SI9. Freed names do get taken.** A security company found 36,983 of about 1.25 million sampled repositories open to takeover this way. A peer-reviewed study found 11,788 of 597,340 Go packages on GitHub exposed (2.0%). GitHub now permanently retires some names, but only for repositories used enough. Jira takes the safer course: while a renamed project exists, its old key cannot be given to another project, and old links still work. (SIS13, SIS16, SIS17, SIS18)

**SI10. Moving after renaming can lose the old names.** Jira's documentation says that if you export a renamed project and import it elsewhere, "all historical keys for that project will be removed". Rename worked, move worked, and the two together broke every older citation. (SIS18)

### Moving a space

**SI11. A safe move has an order, and the switch comes near the end.** AT Protocol creates the new account inactive, copies the records, then the media, then the private settings. It compares counts on both sides. Then the identity is pointed to the new host, the new account is activated and the old one is deactivated. Until the identity changes, "you can bail on the migration with no ill effects". Repeating the copy is harmless. (SIS20)

**SI12. What does not move is where owners are hurt.** Mastodon's Move brings followers to the new account, and "Your posts will not be moved". GitLab's export leaves out webhooks, encrypted tokens, activity logs and links between issues. In some imports every comment is credited to the person who ran the import. GitLab also says not to use this export as a backup. (SIS22, SIS23)

**SI13. Git carries history well and carries only Git.** A bundle or a mirror takes every commit, branch and tag. Git's manual says these tools do not carry the stash, the configuration or the hooks. It discourages plain folder copying, because a write during the copy can corrupt it. Databases, search indexes and accounts are outside Git and need their own line in the parcel. (SIS27)

**SI14. Numbers in order need one place that hands them out.** Bailis and colleagues proved that independent copies can hand out unique identifiers without talking, if each has its own range. Numbers that must follow each other cannot be given that way. Mercurial shows the result: its revision numbers are "very likely to be different in another copy", so people are told not to cite them. (SIS28, SIS30)

**SI15. Two writing homes cost far more than a pause.** PostgreSQL says the old primary must be told it is no longer primary, or the result is "confusion and ultimately data loss". In 2018 GitHub lost a link between two sites for 43 seconds. Both sites then held writes that the other lacked, and service was degraded for 24 hours and 11 minutes. (SIS29, SIS31)

**SI16. An owner can leave only if they prepared before they needed to.** Leaving a Bluesky host that has disappeared requires a recovery key and a recent copy, both made in advance. The author adds that it remains a process for developers. European guidance on data portability, used here as practice and not as legal advice, asks for open formats with enough metadata to be reused. It calls tools for leaving out other people's data "a leading practice". (SIS19, SIS32)
