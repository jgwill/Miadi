# `@miadi/media-generation-elevenlabs`

ElevenLabs as a Miadi media generation provider. It answers the `@miadi/media-generation`
provider contract for three kinds of media: video and image through ElevenLabs' Image & Video API,
and music through its Music API.

In the Miadi stack, the app hands this provider to `@miadi/media-generation` once, at startup.
Nothing else imports it. The references an episode keeps (`miadi-media:job/<id>`, a take's
`miadi-chronicle:<episode>/captures/<tlid>`) never name ElevenLabs; the provider's name and its
own generation id stay in the job's fields.

## Configuration

| name | what it is | needed for |
|---|---|---|
| `MIADI_ELEVENLABS_API_KEY` | an ElevenLabs API key, sent only in the `xi-api-key` header | every request |
| `MIADI_ELEVENLABS_WEBHOOK_SECRET` | the signing secret ElevenLabs returns when a webhook is created | receiving webhooks |

Keep both in the host's secret store, never in a file in a repository. Neither value is logged or
written into a job. `provider.configured()` is true when the key is set, and `provider.keyNames()`
lists both names so a host can say what is missing without showing values.

## Install

```bash
npm i @miadi/media-generation @miadi/media-generation-elevenlabs
```

## Usage

```ts
import { createMediaGenerationService } from "@miadi/media-generation"
import { ElevenLabsMediaProvider, ELEVENLABS_SERVERS } from "@miadi/media-generation-elevenlabs"

const provider = new ElevenLabsMediaProvider({
  // env: process.env by default
  // baseUrl: ELEVENLABS_SERVERS.eu, for a data-residency server
  // webhookTarget: { type: "ids", ids: ["…"] }, instead of every subscribed webhook
})
const media = createMediaGenerationService(provider)
```

## What it implements

Each row was read in ElevenLabs' API reference on 2026-11-16. The pages are in `ELEVENLABS_DOCS`.

| kind | endpoint | models | completion |
|---|---|---|---|
| video | `POST /v1/flows/video`, `GET /v1/flows/video/{id}` | `bytedance-seedance-v2`, `-v2-fast`, `-v2-mini`, `-v2.5`, `creatify-aurora`, `veo-3.1-generate-001`, `veo-3.1-fast-generate-001` | webhook or polling |
| image | `POST /v1/flows/image`, `GET /v1/flows/image/{id}` | `bytedance-seedream-5-lite`, `-5-pro`, `gemini-2.5-flash-image`, `gemini-3-pro-image`, `gemini-3.1-flash-image`, `gemini-3.1-flash-lite-image`, `gpt-image-1`, `-1.5`, `-2`, `-2.5-flare`, `-2.5-sunburst` | webhook or polling |
| music | `POST /v1/music` | `music_v1`, `music_v2`, `music_v2_5` | in the response: the body is the audio |

- **Parameters** are sent under ElevenLabs' own field names, and only the fields the model
  documents. Any other field is refused before a call is made. The model tables are exported
  (`ELEVENLABS_VIDEO_MODELS`, `ELEVENLABS_IMAGE_MODELS`, `ELEVENLABS_MUSIC_PARAMETERS`).
- **The prompt** is sent as `prompt`. `creatify-aurora` animates a character image with speech audio
  and takes no prompt, so none is sent and the job records `prompt_sent: false`. A music request with
  a `composition_plan` sends the plan instead of the prompt. Music refuses the combinations its
  reference forbids (`seed` with a prompt, `music_length_ms` or `force_instrumental` with a plan).
- **States.** `pending` reads as `queued`, `generating` as `running`, `completed` as `succeeded`,
  `failed` as `failed` with ElevenLabs' `failure_reason` and `error_message`. A music refusal such as
  `bad_prompt` keeps ElevenLabs' prompt suggestion in the job's `provider_metadata.detail`.
- **Results.** A video or image result is the signed `content_url`, which expires about an hour
  after it is returned: download it when it arrives (`materializeResult`). The URL goes into the
  result only, never into the job's metadata. A music result is the audio bytes.
- **Webhooks.** With `completion: "webhook"`, the request carries `webhook: { type: "all" }` (or the
  ids given). ElevenLabs then sends one `flows_generation` event. `verifyWebhook` checks the
  `ElevenLabs-Signature` header (`t=<unix seconds>,v0=<hex>`): the HMAC-SHA256 of `<t>.<raw body>`
  keyed by the webhook secret, no older than thirty minutes. ElevenLabs' documentation says to verify
  with its SDK; this is the check the SDK's `constructEvent` makes (`@elevenlabs/elevenlabs-js`
  2.79.0), done with `node:crypto` and a constant-time comparison. The webhook must be subscribed to
  the Image & Video generation event in the ElevenLabs workspace, or ElevenLabs rejects the request.
- **Polling.** ElevenLabs asks for no more than one poll every 10 seconds for video and every
  2 seconds for an image. The host sets the pace.

## What it declares unavailable

- **Avatar video.** ElevenLabs' Avatars page reads "API access: Not available at launch; planned for
  future release" (<https://elevenlabs.io/docs/overview/capabilities/image-video/avatars>, read
  2026-11-16). A request with `feature: "avatar-video"` is refused with that source and never reaches
  ElevenLabs.

## What it does not read

The music response carries the song's id in a header whose name the reference does not give, so
it is not read, and a music job has no provider job id. Cost is not reported by these endpoints and
is not recorded. A network error during submit throws: whether ElevenLabs created the generation is
then unknown, and the list endpoints are the way to reconcile.

## License

MIT.
