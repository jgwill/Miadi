# `@miadi/media-generation`

The media generation layer of the Miadi Factory: what an episode workspace imports when it asks
for a clip, an image or a piece of music from a prompt, follows the job, and keeps the result as a
take, without knowing which provider made it.

In the Miadi stack, an episode holds script segments and the prompts that shoot them. This package
is the contract between that workspace and a generator: a prompt version, a job and its states, how
the job ends, the result, and the take record. `@miadi/media-generation-elevenlabs` is the first
provider. The package has no vendor SDK, holds no credentials and stores nothing: the host keeps
jobs and takes beside the episode, and the media bytes outside git.

## What it holds

| concept | what it is |
|---|---|
| prompt version | One fixed text of a clip prompt (`does`, `why`, `says_as_prompted`, and the exact `text` sent), frozen with its sha256. A change is a new version that names the one it revises. |
| job | One request to a generator: the prompt version, the provider and model kept in fields, the parameters, who asked, its state. `origin` is `api`, or `manual` for a clip made by hand in a provider's own app, whose unreadable fields say `unknown`. |
| state | `queued`, `running`, then one of `succeeded`, `failed`, `cancelled`, `expired`. Only `succeeded` carries a result. |
| observation | One look at a job: a polled status, a webhook, or the submit response itself (`via`). |
| result | The media (bytes, or a download URL), its mime type and, once downloaded, its sha256. |
| take | The episode's record of one result: TLID, address, `origin: generated`, IPTC `digital_source_type`, the job that made it, the shot and prompt version, its take number within the shot, the digest. |

References never name the provider:

```text
miadi-media:job/<job_id>                      a job
miadi-chronicle:<episode>/captures/<tlid>     a generated take, addressed as any capture
```

## Install

```bash
npm i @miadi/media-generation @miadi/media-generation-elevenlabs
```

## Usage

```ts
import { createMediaGenerationService, generatedTake, materializeResult, promptVersion } from "@miadi/media-generation"
import { ElevenLabsMediaProvider } from "@miadi/media-generation-elevenlabs"

const media = createMediaGenerationService(new ElevenLabsMediaProvider())   // reads its key from process.env

const prompt = promptVersion({
  prompt_id: "seg3-A", version: 1, segment_id: "3", shot: "A",
  does: "…what is seen…", why: "…the intent…", says_as_prompted: "…the words to be spoken…",
  text: "…the exact text sent…", written_by: "Guillaume", written_at: new Date().toISOString(),
})

const submitted = await media.submit({
  media_kind: "video", prompt, model: "veo-3.1-generate-001",
  parameters: { duration_secs: 8 }, completion: "webhook", submitted_by: "Guillaume",
})
if (!submitted.ok) console.log(submitted.problem)   // never left the host: unavailable, unsupported, not configured
// store submitted.job beside the episode

// later, from the host's webhook route (raw body, as received):
const answer = await media.receiveWebhook({ rawBody, headers }, (providerJobId) => findJob(providerJobId))
if (answer.verified && "outcome" in answer && answer.outcome.take_due) {
  const result = await materializeResult(answer.outcome.result!)            // download once, digest
  const take = generatedTake({ job: answer.outcome.job, result, episode: 44, received_at: new Date(), existing: takes })
}

// or, without a webhook route:
const polled = await media.poll(job)
```

`media.capabilities()` says what the provider makes, how each kind completes (`webhook`,
`polling`, `synchronous`), and what it cannot do, each claim with the page it was read on and the
date. `media.check(request)` answers the same question before a submit.

## Rules the functions keep

- A request the provider cannot meet never leaves the host. A request the provider refuses becomes
  a `failed` job, so the attempt stays on record.
- `applyObservation` is pure and idempotent. A repeated completion is reported as `duplicate`; a
  completion that disagrees with the recorded end is reported as `conflict` and the first end
  stands. `take_due` is true only on the observation that first ends a job in `succeeded`.
- `generatedTake` returns the take already kept when one job's same bytes arrive twice.
- A take's TLID is the provider's completion time when it reports one, otherwise the time the host
  received the result, and `tlid_source` says which. Take numbers count within a shot across its
  prompt versions.
- A download URL never appears in an error, since a signed URL grants access while it lives.

## Writing a provider

Implement `MediaGenerationProvider`: `name`, `keyNames()`, `configured()`, `capabilities()`,
`submit(submission)`, and `status(job)` for a kind that declares `polling`, or `verifyWebhook(input)`
and `observationFromWebhook(event)` for a kind that declares `webhook`. Declare what you cannot do
in `capabilities().unavailable`, with its source. Write no call you have not read in the provider's
own reference.

## License

MIT.
