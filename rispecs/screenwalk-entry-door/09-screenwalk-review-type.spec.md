# 09 — A screenwalk becomes a review of type screenwalk

Issue: jgwill/Miadi#1182. Asked by Guillaume on 2026-12-14 in Episode 587 (miadi-chronicle://587), takes 261214143721, 261214144947 and 261214145549, relayed by Mia's brief and its two addenda (`handoffs/261214-mia-brief-screenwalk-review-type*.md` in that episode). His words then replace D1 and D4 of `08`: a review is now created when a walk is registered, and a v0 prompt is written.

## Desired outcome

When a screenwalk's registration finishes, a Miadi review of type `screenwalk` exists within a minute. The factory writes it from the registration, not from a model watching the video. Guillaume opens it and reads it on his Kobo. Each later change of the registration updates it.

## The parts

| Part | Where | What it does |
|---|---|---|
| The document | `lib/screenwalk-review.ts` (pure) | The registration read as `miadi.screenwalk-review/1`. The reading parts come first (`summary`, `for_what`, `in_order`, `decided`, `open_items`, `open_questions`, `next_act`), then every list of the registration as plain strings. Holds no testimony file and no transcript text. Its digest leaves out the revision and the factory's own relation to the review. |
| The template | `lib/review-templates/screenwalk.md`, version 2 | The Kobo page: what the walk was for, what it showed in order, what was decided, what stays open, the next act, and where the record comes from. It uses no table, no colour and no link that must be followed. Edit this file to change the page, and raise its version on its first line. The next publication of each walk uses it. |
| The renderer | `lib/review-template.ts` (pure) | The subset of Mustache a template needs. It runs no code. Another type reuses it with its own `lib/review-templates/<type>.md`. |
| The publication | `lib/screenwalk-review-publish.ts` | It sends `PUT <review service>/api/reviews/typed/screenwalk/<id>` with this host's review token, keeps one line per attempt in `<MIADI_FACTORY_DIR>/screenwalk-reviews.jsonl`, and, once the review exists, writes the relation `review-<uuid>` (`correlates`) on the registration. The walk's page then reads the review's transcript (`08`, D7). Calls for one walk run one after the other. |
| The automation | the registry's write routes | After each landed write (create and amend at the entry door, every act on `/api/screenwalks/registrations/<id>`, PATCH, testimony), `schedulePublish` publishes once the answer is sent (`after`), when the registration is ready (D8) or its review already exists. A test record is never published. |
| The act | `GET` and `POST /api/screenwalks/registrations/<id>/review` | GET: where the walk is published, the last ten attempts, and the request it would send now (`?format=markdown` gives the page). POST: publish now, by a steward or the person who registered the walk, with `dry_run`. |
| The review service | `packages/review-service/prompts/261214-screenwalk-review-type.md` | The v0 prompt for the typed door. Guillaume sends it. |

Settings on the host, none required:

- `MIADI_SCREENWALK_REVIEW_PUBLISH`: `auto` (default), `manual` or `off`.
- `MIADI_SCREENWALK_REVIEW_VISIBILITY`: `link` (default) or `private`.
- `MIADI_REVIEW_TEMPLATES_DIR`: where the templates are read. The default is `lib/review-templates` under the server's working directory.
- `MIADI_REVIEW_BASE_URL` and `MIADI_REVIEW_TOKEN`: as the connector reads them.

## Decisions taken in this work

- D8. **The review is written once the registration is submitted for review** (revised 2026-12-14 at William's word: "not that it will become a review as soon as the agent starts registering it", and "sometimes the workflow of approval never ends... we want to end with a miadi-review to have a canvas to work on what the screenwalk revealed"). A write creates the review when the registration's status is `needs_review`, `approved` or `approved_with_changes` (`reviewReady`). It never does while the status is `proposed`, a round the agent keeps as a draft. An approval is not waited for. Once the review exists, every later write updates it, whatever the status. The service answers `unchanged` when nothing a reader sees changed.
  - The agent says when it is finished. A registration made in one entry is submitted at once (`submit` defaults to true). An agent that goes on registering after its first entry sends `submit: false`, then `{"action": "revise", "expected_revision": <n>, "submit": true}` on `/api/screenwalks/registrations/<id>` when the registration is finished. That act writes the review.
  - A steward or the registrant can write it at any time with `POST /api/screenwalks/registrations/<id>/review`. `GET` on the same path answers `ready`.
- D9. **The type lives in `data.type` of each version, and `kind` is left alone.** `kind` is the review service's workflow key, checked against the factory's catalog (`validateKind`). A screenwalk of an interface keeps `kind: ui-screenwalk`. This departs from Mia's position (`kind: screenwalk`) for that reason. Like her position, it adds no table and no column.
- D10. **The factory fills the template, and the service stores the page.** The template lives where the data lives, and moves with the factory if the service is absorbed. The service needs no template engine and no template table.
- D11. **The default visibility is `link`, and the review service lists the walk.** Settled by Guillaume on 2026-12-23 (Episode 587, miadi-chronicle://587, take 261223082517). The page opens to whoever has its UUID URL, as every review does today, so the Kobo opens it with no sign-in. `/review/list`, which needs no sign-in, shows it with the other reviews, and its filter offers "Screenwalk Review" (read on the live page; the copy of the service in `packages/review-service/app` is older). Guillaume opens the Kobo on that list and reads the walks from there, and the videos are already public on YouTube (80 of the 80 listed walks, read that day). Do not propose again to take the walks off that list. `private` (the manager's sign-in) is set per walk with `extensions.visibility.state`, or per host.
  - Until that day this decision said that a typed review is listed in no public feed or index. The session that built the type had written it. `/review/index` and `/review/feed.xml` still leave the walks out.
- D12. **An earlier review is adopted, not duplicated.** The review the registration names as its own (relation `review-<uuid>`), else the review of its video, becomes the walk's screenwalk review. Its UUID, versions, transcript and kind stay. 13 of the 71 walks have one.

## Until the review service has the typed door

Each publication answers 404. It is recorded as `service_not_ready` and nothing else happens. v0 deployed the door on 2026-12-14. Each of the 71 walks already registered gets its review at its next write. To write them all at once, as a steward:

```sh
for id in $(curl -s -H "authorization: Bearer $TOKEN" https://miadi.sanctuaireagentique.com/api/screenwalks/registrations | jq -r '.registrations[].screenwalk'); do
  curl -s -X POST -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{}' "https://miadi.sanctuaireagentique.com/api/screenwalks/registrations/$id/review" | jq -c '{id: "'"$id"'", state: .outcome.state, review: .outcome.review_id}'
done
```

## If the review service is absorbed into the factory

A screenwalk review holds nothing the factory cannot rebuild. Version N of it is the registration at `data.revision` (the chronicle's git history of `registration.json`) filled into the template at `template.version` (this repository's history). To move:

1. Export `reviews` and `review_versions` as JSON, one file per review. The external reviews' versions and every transcript exist only there.
2. Keep each review's UUID as its public name (`miadi-review://<uuid>`). The factory's `/reviews/<uuid>` already reads reviews by it (jgwill/Miadi#961).
3. A screenwalk review becomes a part of its registration: its UUID, its visibility and its published versions. Its `data` is recomputed, not copied.
4. The `data.*` keys the service queries (`type`, `subject`, `visibility`) become fields of the factory's store, which the service avoided adding as columns.

## Quality criteria

- A typed review's page reads whole with no video, no colour and no click.
- Two writes in a row never create two reviews or write the relation twice.
- A review service that does not answer never blocks or fails a registration write.
- Tests: `node --experimental-transform-types --test lib/screenwalk-review.test.ts`.
