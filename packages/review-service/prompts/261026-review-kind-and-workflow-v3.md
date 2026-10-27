# A review has a kind, a list of editors, and a button that starts its kind's workflow in the factory (v3)

Ref: jgwill/Miadi#818 · 2026-10-26 · replaces `261020-review-kind-and-workflow-v2.md`, which was never applied; builds on `261012-ready-for-deep-diver.md`

This prompt is complete on its own. Nothing from v1 or v2 is needed.

**New in v3:** two more kinds, `explainer-feedback` and `decomposition-chain` (requirement 2); each kind names the factory endpoint it is sent to (requirements 2 and 6); a kind proposed by the factory's agent is shown as a suggestion that the person saves (requirement 5); and the transcript, with its speakers named, is part of `/review/[id]/json` (requirements 7 and 8). Everything else is v2's.

## Answers to v0's questions

1. **The kind cannot change while a workflow is pending.** The service stores the kind it sent as `workflow_kind`. While `workflow_version` is set, the Kind select is disabled and says "Withdraw first to change the kind". Withdraw always sends `workflow_kind` and `workflow_version`, never the review's current kind. The factory removes the waiting brief of that review and that kind, whatever version is waiting.
2. **Editors work on their own page, `/review/[id]/editor`.** It shows only the controls their abilities allow and posts to editor actions that check `canChange`. `/review/manage` and its actions stay owner-only, with `requirePortalAuthorization` unchanged. The controls are the same components in both places (named in requirement 4).
3. **A failed withdraw keeps everything needed to retry it.** The four workflow fields are cleared only when the factory answers `cancelled` or `not-pending`. On any other answer they stay, the status becomes `withdraw · HTTP <code>` or `withdraw · unreachable`, and **Send withdraw again** resends the same kind and version.
4. **Every action that changes a review is in the table under requirement 3.** Transcript changes, AI generation, delete and editor management stay with the owner and the API in this version.

## Context

Today a review reaches the factory one way: the **Ready for Deep Diver** checkbox. It signs `review.ready_for_diver` and posts it to `MIADI_FACTORY_WEBHOOK_URL` (`lib/diver.ts`, `sendWebhook`, `setDiverReady`). Guillaume also knows, review by review, what kind of review it is, and so which work it should start. Review `a425d070` is a screenwalk of a Miadi interface in which he says what should change. That kind goes to a seat that drafts the change spec and waits for his go.

The portal has one user today (`PORTAL_USER`). Everyone with the portal session may change every review.

The factory side is live:
- `GET <factory>/api/factory/review-workflow` answers the kinds it runs: `{ events, kinds: [{ kind, label, description, workflow, seat, team, team_note?, endpoint? }] }`.
- `endpoint` is the path, on the factory's origin, that takes this kind's events. A kind without `endpoint` is sent to `/api/factory/review-workflow`. The factory adds `endpoint` and the two new kinds on its side; until it does, its answer has neither, and the rules below still hold.
- `POST` to a kind's endpoint takes `review.workflow_requested` and `review.workflow_withdrawn`. They are signed exactly as the diver event is.
- It queues one brief per review, kind and version. A newer version replaces the waiting brief.
- It answers `{ state }`:

  | state | status | meaning |
  |---|---|---|
  | `queued` | 202 | a brief was queued |
  | `updated` | 202 | the waiting brief was rewritten |
  | `already-queued` | 200 | this version is waiting or was delivered |
  | `cancelled` | 200 | withdraw removed a waiting brief |
  | `not-pending` | 200 | withdraw found no waiting brief: it was delivered or never queued |

The factory's base is the origin of `MIADI_FACTORY_WEBHOOK_URL`. The catalog URL is `new URL("/api/factory/review-workflow", process.env.MIADI_FACTORY_WEBHOOK_URL)`, and every endpoint is read from the catalog, so this prompt needs no new environment variable.

The factory also has an agent, Jev, that reads a review (title, summary, its first transcript lines) and proposes its kind with a confidence. The proposal is a suggestion. Only a person's Save sets the kind.

## Requirements

### 1. Store the kind, the workflow state and the editors

In a new module `lib/workflow.ts`, check once per process, as `ensureDiverSchema` does in `lib/diver.ts`. Do not use the Neon SQL tool. Create what is missing with the app's own `sql` client:

```sql
ALTER TABLE reviews
  ADD COLUMN IF NOT EXISTS kind text,
  ADD COLUMN IF NOT EXISTS workflow_kind text,
  ADD COLUMN IF NOT EXISTS workflow_version integer,
  ADD COLUMN IF NOT EXISTS workflow_requested_at timestamptz,
  ADD COLUMN IF NOT EXISTS workflow_requested_by text,
  ADD COLUMN IF NOT EXISTS workflow_status text,
  ADD COLUMN IF NOT EXISTS workflow_at timestamptz,
  ADD COLUMN IF NOT EXISTS kind_suggestion text,
  ADD COLUMN IF NOT EXISTS kind_suggestion_confidence real,
  ADD COLUMN IF NOT EXISTS kind_suggestion_by text,
  ADD COLUMN IF NOT EXISTS kind_suggestion_at timestamptz,
  ADD COLUMN IF NOT EXISTS transcript_speakers jsonb;
CREATE TABLE IF NOT EXISTS review_editors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  name text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  abilities text[] NOT NULL DEFAULT ARRAY['edit'],
  added_by text NOT NULL,
  added_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
```

- Add the twelve fields to `ReviewRow` in `lib/db.ts` as optional.
- "Pending" means `workflow_version IS NOT NULL`.

### 2. The kinds come from the factory

`getReviewKinds()` in `lib/workflow.ts` fetches the factory's `GET` with a 5-second timeout and keeps the answer in memory for 5 minutes.

When the factory cannot be reached, use this list and say under the select "the factory did not answer; these are the kinds of 2026-10-26":
- `ui-screenwalk`, "Interface screenwalk": "A person walks a Miadi interface on screen and says what should change in it."
- `deep-diver`, "Deep Diver": "The review and its video become a notebook whose media land in the episode that holds the review."
- `explainer-feedback`, "Explainer feedback": "A person comments aloud on a Deep Diver explainer video, and each point goes to the repository that owns the change before the notebook is made again."
- `decomposition-chain`, "Decomposition chain": "The review is decomposed into the person's points and the lanes that carry them, each linked to its episode."

A review's kind is one of the `kind` values of the list in use (the factory's answer, or this list when it does not answer), or null. Refuse any other value with 400.

**The endpoint of a kind.** `endpointFor(kind)` in `lib/workflow.ts` returns `new URL(entry.endpoint ?? "/api/factory/review-workflow", <the factory's origin>)`. Refuse to send when that URL's origin is not the factory's origin, and store `not sent · endpoint outside the factory` as the status: a signed event never leaves the factory's origin. The fallback list has no `endpoint`, so its kinds use the default path.

### 3. Who may change a review

`canChange(reviewId, ability)` in `lib/workflow.ts` answers for the current request:
- **The owner:** the portal session (`isValidPortalSession`). The owner may do everything and is shown as `PORTAL_USER`.
- **An editor:** the `miadi_review_editor` cookie names an editor row. The row is used only if its `review_id` is this review, `revoked_at` is null, and `abilities` holds the ability. The row is read on every call, so a revoked editor stops at once.

The API keeps `checkToken`.

Every action and route that changes a review, and who may call it:

| Action or route | Owner (portal) | Editor ability | API token |
|---|---|---|---|
| `createReview` (`app/review/manage/actions.ts`) | yes | none | `POST /api/reviews` |
| `saveReviewEdit`, `saveReviewEditInline` (a new version from edited text) | yes | `edit`, through the editor action | `POST /api/reviews/import` |
| `POST /api/reviews/[id]/versions` (AI generation) | through the API only, as today | none | yes |
| `fetchReviewTranscript`, `POST /api/reviews/[id]/transcript` | yes | none | yes |
| `updateManagedDiver`, `updateDiverFromPortal`, `PUT /api/reviews/[id]/diver` | yes | `diver`, through the editor action | yes |
| Set the kind (new) | yes | `kind` | `PUT /api/reviews/[id]/kind` |
| Propose a kind (new, the factory's agent) | no | none | `PUT /api/reviews/[id]/kind-suggestion` |
| Name the transcript's speakers (new) | yes | none | `PUT /api/reviews/[id]/speakers` |
| Start or withdraw the workflow (new) | yes | `workflow` | `POST /api/reviews/[id]/workflow` |
| Add or revoke an editor (new) | yes | none | none |
| `deleteManagedReview`, `DELETE /api/reviews/[id]` | yes | none | yes |

Rules for the table:
- The owner actions in `app/review/manage/actions.ts` and `app/review/[id]/actions.ts` keep `requirePortalAuthorization` exactly as they are.
- The editor actions are new functions in `app/review/[id]/editor/actions.ts`. Each calls `canChange(id, <ability>)` first, answers 403 without it, and then calls the same library function the owner action calls. An editor never calls an owner action.
- Record who acted: the owner's name, or the editor's name, wherever a name is stored today (`by` for the diver, `workflow_requested_by`, a version's author if the store has one).

### 4. The editor's page

- **Adding an editor.** The owner adds one in the review's editor on `/review/manage`:
  - A name, checked with the factory's rule `/^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,39}$/u` after trimming, 400 otherwise.
  - Abilities as checkboxes, with only `edit` checked by default. Under `workflow` and `diver` the form says "Starts work by an agent in the factory".
  - The service makes a random key (32 bytes, base64url), stores only its SHA-256 as `key_hash`, and shows the key once: "Give this key to <name>. It is shown once."
  - The list shows each editor's name, abilities, who added them and when, with **Revoke**.
- **Signing in.** `/review/[id]/editor` without a valid cookie for this review shows one field for the key. A valid key sets `miadi_review_editor` (HttpOnly, Secure, SameSite=Lax, path `/review/<id>`, 30 days). Its value is the editor id signed with HMAC, as `createPortalSessionToken` signs the portal session. A wrong key answers "That key opens nothing here."
- **The page itself.** It shows only the controls the abilities allow, as the same components `/review/manage` uses:
  - `edit`: `ReviewManagerEditor`, the version editor.
  - `kind` and `workflow`: the new `ReviewKindControl` and `ReviewWorkflowControl`.
  - `diver`: `DiverReadyControl`.

  When a component imports the owner action directly, give it the action as a prop, so the same component posts to the owner action on `/review/manage` and to the editor action here. The page never links to `/review/manage` and never renders the list, create, delete, transcript or editor-management controls.
- **The old edit links.** `/review/[id]/edit` and `/review/[id]/e` redirect to `/review/manage` today. With an editor cookie for this review and no portal session, they redirect to `/review/[id]/editor` instead.

### 5. Choose the kind

`ReviewKindControl` is a select labelled **Kind**. It lists the kinds by `label`, with each `description` under it, plus "none". It is a `<form action={serverAction}>` with a small **Save** button, so it works without JavaScript.

It appears:
- on `/review/[id]` next to Ready for Deep Diver, for the owner;
- in the review's editor on `/review/manage`;
- on `/review/[id]/editor` for the ability `kind`.

While pending, the select is disabled and says "Withdraw first to change the kind". The server action refuses a change while pending with 409, whatever the browser sent.

For agents: `PUT /api/reviews/[id]/kind` with `{ "kind": "<kind>" | null }`, behind `checkToken`, with the same 409.

**A suggested kind.**
- The factory's agent sends `PUT /api/reviews/[id]/kind-suggestion` with `{ "kind": "<kind>" | null, "confidence": <0 to 1>, "by": "<name>" }`, behind `checkToken`. `kind` must be in the list or null, `confidence` a number from 0 to 1, `by` a name by the factory's rule. It stores `kind_suggestion`, `kind_suggestion_confidence`, `kind_suggestion_by` and `kind_suggestion_at`, and nothing else. It never sets `kind` and never starts a workflow. `null` clears the suggestion.
- When a suggestion is stored and differs from the saved kind, `ReviewKindControl` shows one line under the select: "Suggested: <label> · by Jev, 0.86 · 26 Oct 14:05". It does not preselect it. With JavaScript, a small **Use suggestion** button sets the select to it, and the person still presses **Save**. Without JavaScript the person picks it in the select.
- When the saved kind equals the suggestion, the line reads "Saved as suggested by Jev".
- The suggestion is shown to everyone who sees the Kind select, and to no visitor.

### 6. Start and withdraw the workflow

`ReviewWorkflowControl` shows under the Kind select when the kind is set and is not `deep-diver`. For `deep-diver` the existing Ready for Deep Diver checkbox is that kind's workflow, and there is no second button.

**Start workflow** (not pending):
- It sends `review.workflow_requested` for the latest version, with the review's current kind.
- On `queued`, `updated` or `already-queued` it stores:
  - `workflow_kind`: the kind sent;
  - `workflow_version`;
  - `workflow_requested_at`;
  - `workflow_requested_by`: the owner's or editor's name;
  - `workflow_status`: the state;
  - `workflow_at`.
- On a failure it stores only `workflow_status` (`HTTP <code>`, `unreachable` or `not configured`) and `workflow_at`, leaves the review not pending, and offers **Send again**.

**While pending:**
- The button reads **Withdraw**. It sends `review.workflow_withdrawn` with `workflow_kind` and `workflow_version`.
- On `cancelled` or `not-pending` it clears `workflow_kind`, `workflow_version`, `workflow_requested_at` and `workflow_requested_by`, and stores the state.
- On any other answer it clears nothing and stores `withdraw · HTTP <code>` or `withdraw · unreachable`. The button then reads **Send withdraw again**, for the same kind and version.
- When the review has a version newer than `workflow_version`, it also shows "v<N> is newer: send v<N>". That sends `review.workflow_requested` for the newer version with `workflow_kind`; the factory replaces the waiting brief.

**For agents:** `POST /api/reviews/[id]/workflow` with `{ "start": boolean, "version"?: number, "by"?: string }`, behind `checkToken`. `by` is checked with the factory's rule and defaults to `"agent"`. It follows the same logic and answers the stored state.

**The body.** It is serialised once, signed once, and sent as that same string:

```json
{
  "event": "review.workflow_requested",
  "kind": "ui-screenwalk",
  "review": { "id": "<uuid>", "version": 2, "title": "<review title>", "video_url": "<video_url>" },
  "requested_by": { "kind": "person", "name": "Guillaume" },
  "requested_at": "2026-10-20T18:00:00.000Z",
  "sent_at": "2026-10-20T18:00:01.000Z"
}
```

- `requested_by.kind` is `"person"` from a page and `"agent"` from the API.
- A withdraw has the same shape with `"event": "review.workflow_withdrawn"` and the stored `workflow_kind` and `workflow_version`. Its title and video_url may be omitted.
- `sent_at` is the moment of this send.

**Sending.** A workflow event goes to `endpointFor(kind)` for the kind it carries (`workflow_kind` for a withdraw). Headers and sending are exactly what `sendWebhook` in `lib/diver.ts` does today:
- `content-type`, `x-miadi-event`, `x-miadi-delivery` (a new UUID), and `x-miadi-signature: sha256=<hex>` under `MIADI_FACTORY_WEBHOOK_SECRET`;
- the dry-run header, under the same condition the diver uses;
- a 10-second timeout, no automatic retry.

Move the shared part of `sendWebhook` into a helper both modules call. Do not change what the diver sends.

**The state line under the button:**

| Status | Line |
|---|---|
| `queued` | "v2 sent by Guillaume, 20 Oct 18:00 · queued at the factory" |
| `updated` | "v2 sent again · the factory updated its waiting brief" |
| `already-queued` | "v2 · the factory already had this version" |
| `cancelled` | "Withdrawn · the factory removed its brief before delivery" |
| `not-pending` | "Withdrawn · the factory had no waiting brief: it was delivered, so the work may already have started, or it was never queued" |
| a failed start | "v2 · not sent (HTTP 503)", with **Send again** |
| a failed withdraw | "Withdraw not delivered (unreachable) · still pending at v2", with **Send withdraw again** |

### 7. Name the transcript's speakers

A stored transcript is lines like `[00:12] Speaker 1: We are talking about…`. Gemini names its speakers `Speaker 1`, `Speaker 2`, and the person knows who they are: in review `9281cda0`, Speaker 1 is the NotebookLM presenters of the Deep Diver video and Speaker 2 is probably William.

- `transcript_speakers` holds `{ "<label>": { "name": "<name>", "by": "<who named it>", "at": "<time>" } }`.
- **The owner** names them in the Transcript tab of the review's editor on `/review/manage`: one field per label found in the transcript, in order of first appearance, with **Save names**. An empty field removes that name.
- **An agent** sends `PUT /api/reviews/[id]/speakers` with `{ "speakers": { "Speaker 1": "Deep Diver video", "Speaker 2": "William" }, "by": "<name>" }`, behind `checkToken`. A name is 1 to 60 characters, with no line break and no `<` or `>`; 400 otherwise. A label must occur in the transcript; 400 otherwise. A label left out keeps its name.
- `parseTranscript(text, speakers)` in `lib/transcript.ts` returns turns `{ at, label, speaker, text }`. `at` is the `[mm:ss]` or `[h:mm:ss]` stamp or null, `label` the text before the first `: ` when it is under 40 characters, and `speaker` the name for that label or null. A line that matches neither starts no turn and is added to the previous turn's text.
- Renaming never changes the stored transcript text.

### 8. Show it to readers

- `/review/[id]/json` adds:
  - `kind`;
  - `kind_suggestion: { kind, confidence, by, at } | null`;
  - `workflow: { kind, version, at, by, status } | null`;
  - `transcript: { source, updated_at, speakers: [{ label, name, by, at }], turns: [{ at, label, speaker, text }] } | null`. `speakers` lists every label found, with `name: null` when none is set.
- `/review/[id]/json?transcript=0` leaves `transcript` out, for readers that only need the review.
- `GET /api/reviews/[id]` adds the twelve fields.
- `/review/[id]/raw` and `/review/[id]/transcript` stay exactly as they are.
- The editor list and keys are never in any public answer.

### 9. Do not

- Change how versions, imports, the stored transcript text or the diver flag work.
- Add any other webhook, or any new environment variable.
- Log the secret, a signature or an editor key.

### 10. Report

Add `V0-REPORT-261026.md` at the project root, under 30 lines: what you built, what you tested and how, and every place where you had to guess. If something blocks you, stop, write the report with what you tried, and change nothing else.

## Done when

- **Kind:** the select on review `a425d070-fc40-43a1-8a26-024a290e8c95` lists the kinds the factory answers (at least "Interface screenwalk" and "Deep Diver"), and saving "Interface screenwalk" survives a reload.
- **Fallback:** with the factory URL pointed at an unreachable host in Preview, the select lists the four kinds of 2026-10-26 and says the factory did not answer.
- **Suggestion:** `PUT /api/reviews/a425d070-fc40-43a1-8a26-024a290e8c95/kind-suggestion {"kind": "ui-screenwalk", "confidence": 0.86, "by": "Jev"}` shows "Suggested: Interface screenwalk · by Jev, 0.86" under the select, and the saved kind does not change until the owner presses Save. `{"kind": "podcast", …}` and `{"confidence": 2, …}` answer 400.
- **Endpoint:** a kind whose catalog entry has an `endpoint` on another origin is not sent, and its status reads "not sent · endpoint outside the factory".
- **Speakers:** after `PUT /api/reviews/9281cda0-b869-47bd-b401-5f7c7aceba17/speakers {"speakers": {"Speaker 1": "Deep Diver video", "Speaker 2": "William"}, "by": "Mia"}`, `/review/9281cda0-b869-47bd-b401-5f7c7aceba17/json` shows turns whose `speaker` is "Deep Diver video" or "William", and `/review/9281cda0-b869-47bd-b401-5f7c7aceba17/transcript` is unchanged. `?transcript=0` leaves `transcript` out. A label the transcript does not contain answers 400.
- **Start, in Preview with the dry-run header:** Start workflow answers `queued` and shows the state line. The factory writes nothing under the dry-run header, so a second Start answers `queued` again.
- **The real pair, with Guillaume's word only:** a second Start answers `already-queued` and Withdraw answers `cancelled`. A real Start queues a brief that a seat will work.
- **Pending:** the Kind select is disabled, and `PUT /api/reviews/<id>/kind` answers 409.
- **A failed withdraw**, with the factory URL pointed at an unreachable host in Preview: the review stays pending at its version, and the line offers Send withdraw again.
- **An editor with only `kind`:** on `/review/[id]/editor` they can change the kind and see no version editor, workflow, Deep Diver or delete control. `/review/manage` still asks them for the portal login. After revoking, the same cookie changes nothing.
- **An editor of review A** gets 403 on review B.
- **A visitor** sees no Kind select, no Start workflow and no editor list.
- **Bad input:** `PUT /api/reviews/<id>/kind {"kind": "podcast"}` answers 400, and `POST /api/reviews/<id>/workflow {"start": true, "by": "Guillaume (person) also run"}` answers 400.
