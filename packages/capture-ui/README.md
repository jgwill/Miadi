# @miadi/capture-ui

The record button, recorder panel, take list and inbox for React, written once so every
surface uses the same ones and restyles them.

In the Miadi stack, this is the part of evidence capture a person touches. It is headless-first
over `@miadi/capture-client`: one lifecycle hook owns the state, and minimally styled
components render over it with `capture-*` class names and `data-*` attributes to style.

A **capture** produces **takes**. A take carries 0, 1 or 2 **belongings** (`episode_path`,
and `composition`, a musical-composition slug). A take with neither lives in the **inbox**,
whole and complete, until a person chooses where it belongs.

## The two rules every component keeps

1. **No component fetches episode lists.** Episodes arrive as props,
   assembled by the host from whatever it already knows.
2. **No component holds a service URL.** The host constructs its own
   `CaptureApiClient` (base URL and dialect are the host's choices) and passes
   the instance in; results come back out through callbacks.

Client instance in, callbacks out — that is the whole contract.

## What exists

| Export | What it is |
|---|---|
| `useCaptureLifecycle` | The lifecycle as a hook: `idle → recording ⇄ paused → idle`, elapsed time, error surface, belonging frozen at start or declared at stop |
| `RecordButton` | One `<button>`: Record when idle, Stop when rolling |
| `RecorderPanel` | Minimal panel: state, elapsed, take in flight, pause/resume/stop, error alert |
| `TakeList` | Renders takes: filename, kind badge (audio/video/midi/other), origin, duration, belonging or INBOX marker, transcription marker |
| `usePairedCapture` | `@miadi/capture/pair` as a hook: one take from two devices (sound, movement), its state, and start/stop that never throw |
| `InboxView` | `TakeList` filtered to takes with no declared belonging, each row offering assignment |
| `AssignToEpisodePicker` | Assigns one take to a host-provided episode via `client.register()` — always carrying the take's ORIGINAL id |
| `isInbox`, `mergeBelonging`, `isInboxTake`, `defaultRegistrationOf`, `formatSeconds` | The belonging algebra and small helpers, exported for hosts |
| `TakeBelonging`, `TakeView`, `EpisodeChoice`, `StoppedTake`, … | The prop types |

## Usage

```tsx
import { CaptureApiClient } from "@miadi/capture-client"
import {
  AssignToEpisodePicker,
  InboxView,
  RecorderPanel,
  TakeList,
  useCaptureLifecycle,
} from "@miadi/capture-ui"

// The HOST owns the URL and the dialect. No component ever does.
const client = new CaptureApiClient({
  baseUrl: process.env.NEXT_PUBLIC_CAPTURE_URL!,
  dialect: "pixel",
})

function Recorder({ episodePath }: { episodePath?: string }) {
  const lifecycle = useCaptureLifecycle({
    client,
    onStop: (take) => {
      // take.belonging is the effective declaration; take.inbox says whether
      // the human deferred. Registering it — or not — is the host's move.
    },
  })

  // Belonging is optional at every point: omit it and the take goes to
  // the inbox; pass it and it freezes at start / declares at stop.
  return (
    <RecorderPanel
      lifecycle={lifecycle}
      belonging={episodePath ? { episode_path: episodePath } : undefined}
    />
  )
}

function Inbox({ takes, episodes }: { takes: TakeView[]; episodes: EpisodeChoice[] }) {
  // takes and episodes are assembled BY THE HOST — a device listing, a
  // registry answer, a chronicle walk. This package only renders and assigns.
  return (
    <InboxView
      takes={takes}
      episodes={episodes}
      client={client}
      onAssigned={(take, result) => {
        /* refresh the host's lists */
      }}
    />
  )
}
```

## What each component owes its host — and what it demands

### `useCaptureLifecycle({ client, tickMs?, now?, onStop? })`

Demands a client with the lifecycle methods (`status/start/pause/resume/stop`
— `CaptureApiClient` fits; any mock with the same shape fits too). Owes:

- `state` mirroring the core lifecycle, `filename`/`startedAt` for the take
  in flight, `elapsedSeconds` (pauses excluded; holds after stop),
  `pending`, and `error` in the service's own words;
- `start(belonging?)` — the belonging (if any) is **frozen before the first
  await**, so a selection changed mid-take never attaches to the wrong take;
- `stop(belonging?)` — declared fields win over frozen ones, field-wise;
  nothing anywhere yields an **inbox take**. Returns a `StoppedTake`
  (also on `lastTake` and via `onStop`) carrying the effective belonging;
- `refresh()` — adopts `client.status()`; the hook never fetches on mount.

The hook does **not** register the stopped take — it cannot know `uri`,
`device`, or `origin` better than the host does. It hands the host the
finished take; registering is the host's move.

### `RecordButton { lifecycle, belonging?, labels?, className?, disabled? }`

Owes one accessible `<button>` (`aria-pressed`, `data-capture-state`,
disabled while pending). Demands the host's `lifecycle` — sharing one
lifecycle between button and panel is the point.

### `RecorderPanel { lifecycle, belonging?, labels?, className? }`

Owes state copy, a running clock, the take's filename, pause/resume buttons
that only appear when meaningful, and a `role="alert"` error surface. All
copy overridable via `labels`.

### `TakeList { takes, emptyLabel?, renderActions?, onSelect?, className? }`

Owes one row per `TakeView`: filename, kind badge (including `video`),
origin when known (never invented), duration as a clock, belonging spans
(`data-belonging="episode" | "musical-composition"`), the **INBOX** marker
when neither is declared, and the `transcribed` marker. `renderActions` is
the per-row slot `InboxView` builds on. Demands nothing but the array.

### `InboxView { takes, episodes, client, onAssigned?, onError?, renderAssign?, … }`

Owes the filter (only takes with no declared belonging) and an assign
affordance per row. Demands host-assembled `takes` and `episodes`, and a
client with `register()`.

### `AssignToEpisodePicker { take, episodes, client, onAssigned?, onError?, toRegistration?, … }`

Owes a `<select>` of exactly the episodes passed in, an Assign button inert
until a choice exists, and **the id law**: the upsert always carries the
take's ORIGINAL `id` when one exists — assignment never mints a second name
for the same take. Wire-required fields the view lacks are filled honestly
by `defaultRegistrationOf` (uri ← filename, device ← `"unknown"`); hosts
holding fuller records override via `toRegistration`.

### `usePairedCapture({ sound, movement, mode?, onSettled?, now?, createId? })`

Owes one `CapturePairController` for the component's life, and the latest
adapters on every call: an adapter passed on a later render is the one
started or stopped. `start(metadata)` and `stop(metadata)` answer the pair's
snapshot, or null when the controller refuses (already recording, nothing
to stop); the refusal is in `error`. `onSettled` hears `complete`, `partial`
or `failed` once per take. Demands adapters with `start` and `stop`;
`isComplete` and `members` decide what the settled take names.

### `useSpeech({ synth?, utterance? })` and `HearButton { speech, text, lang?, labels?, className? }`

Reads one text aloud with the browser's own voice (`speechSynthesis`), in the
language the text is written in (`guessLanguage`, French or English). Markdown
is read as words (`speakable`): links by their text, a table cell after cell,
a heading as a sentence of its own. Nothing leaves the browser. The button
renders nothing where the browser has no voice.

### `useReadAloud(parts, { lang?, max?, synth?, utterance? })`

Reads a document aloud, part after part, one sentence at a time
(`sentencesOf`, at most `max` characters, 220 by default, because browsers
stop a long utterance short). Each part is `{ id, text, alone? }`. A part
marked `alone`, such as an answer under a part, is read only when asked for by
its id and is passed over on the way from one part to the next. Answers
`{ state, current, supported, start(id?), pause(), resume(), next(),
previous(), stop() }`: `state` is `idle`, `reading` or `paused`, and `current`
is the id of the part the voice is in, so a host can mark it on the page.
`pause` stops at the sentence and `resume` reads that sentence again. One
reader holds the page's one voice. A `useSpeech` on the same page would
interrupt it.

## Styling

Nothing ships beyond structure. Every element carries a stable classname
(`capture-record-button`, `capture-recorder-panel`, `capture-take-list`,
`capture-take`, `capture-inbox`, `capture-assign-picker`, …) and state rides
on `data-capture-state`, `data-take-kind`, `data-inbox`, `data-belonging` —
style them, or replace the classnames via `className` props.
