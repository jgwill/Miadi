# Package review — `@miadi/osc`, `@miadi/movement-conductor`, `@miadi/termux-motion` @ 0.1.0

**Date:** 2026-08-16 · **Reviewer:** an independent Opus 5 lane, read-only, every claim reproduced with a probe unless marked `unverified`.
**Companion to:** [`SPEC.md`](./SPEC.md) §4 invariants and specs [`01`](./01-score-schema-v2.spec.md)–[`06`](./06-osc-wire-and-the-studio.spec.md).
**Standing:** findings, not decisions. Nothing here is accepted; `STATUS.md` remains the ledger.

---


Reviewed 2026-08-16 against `rispecs/movement-conductor-family/` §4 invariants and
`foundations/movement-capture-and-networked-musical-expression/`. Read-only; every
claim below was reproduced with a probe under the session scratchpad unless marked
`unverified`. All four suites pass (osc 9, movement-conductor 10, termux-motion 17,
capture 15).

## Standing fact the brief did not carry

**All three packages are already on npm at 0.1.0**, published 2026-08-16 T00:58–00:59Z:

| package | published | deps as published |
|---|---|---|
| `@miadi/osc@0.1.0` | 00:58:45Z | *(none — invariant 5 holds on the registry)* |
| `@miadi/movement-conductor@0.1.0` | 00:59:08Z | `@miadi/capture ^0.1.0`, `@miadi/osc ^0.1.0` |
| `@miadi/termux-motion@0.1.0` | 00:59:24Z | `@miadi/movement-conductor ^0.1.0` |

The publish was done **correctly**: I pulled both tarballs — `workspace:^0.1.0` was
rewritten to `^0.1.0`, `bin/termux-motion-send.js` is `-rwxr-xr-x` in the tarball
(it is `0664` in the worktree; the packer fixed it), `LICENSE` is present in each,
and `@miadi/capture@0.1.0` was already on the registry before its dependants. That
is the leaf-first pnpm discipline executed properly.

Consequence for everything below: **0.1.0 is immutable.** Every fix here lands in
0.1.1 (behaviour) or 0.2.0 (the type changes in B11). And the window to change a
type shape cheaply closes with each week of adoption.

---

## Blocking before publish

### B1 — An OSC bundle produces a completely silent capture with no error anywhere
`packages/osc/src/message.ts:93-113` + `packages/movement-conductor/src/osc-source.ts:47-58`

`decodeMessage` reads `#bundle\0` as an address, then reads the 8-byte OSC time tag
as if it were the type-tag string. An immediate time tag is `00 00 00 00 00 00 00 01`,
so `paddedEnd` finds a NUL at offset 8 and yields an **empty** type-tag string.
Result: a valid-looking message with **no `parse_error`**.

```
decodeMessage(bundle) -> {"address":"#bundle","types":"","values":[]}
```

`OscListenerSource` then drops it at `osc-source.ts:49` (`values.length === 0`),
without a counter and without calling `onError`. Measured end-to-end:

```
20 bundled /wek/inputs messages -> 0 frames, 0 errors. Total silence.
```

**Failure scenario:** a performer uses TouchOSC, Max/MSP `udpsend`, python-osc's
`BundleBuilder`, or anything built on `liblo`/`oscpack` defaults — all of which
bundle by default or on request. They walk for ten minutes. The score is an empty
file, the summary says `packets: 0`, and nothing in the system says why. This is
the exact opposite of "the honest limit is published, not hidden" (invariant 6).

Note this also **contradicts spec `06` §6.A.1's own current-reality claim** — "a
caller learns that `b`, `T`, `F`, `N` and bundles are unsupported by sending one
and getting a surprise." A `b` tag does produce a surprise (`unsupported_typetag:b`).
A bundle does not; it never reaches the tag dispatch. So 6.A.1's remedy ("a runtime
error naming the tag") does not cover the one case that actually silences a take.

**Fix:** in `decodeMessage`, before anything else, `if (data.length >= 8 &&
data.subarray(0,8).toString('latin1') === '#bundle\0')` return
`{address:'#bundle', types:'', values:[], parse_error:'bundle_unsupported'}`.
Four lines, no dependency, no bundle implementation — and it satisfies spec 06's
"declare the incompleteness" without taking on 6.A.2's exposure.

### B2 — A write-stream error kills the performing process
`packages/movement-conductor/src/score.ts:53-58`

`open()` `await`s the `mkdir` and then calls `createWriteStream` **without awaiting
its open and without attaching an `'error'` listener**. `open()` therefore resolves
successfully for a path that can never be written, and the failure arrives later as
an unhandled `'error'` on an EventEmitter — an uncaught exception.

```
A: open() RESOLVED even though the path is a directory
A: hear() returned normally; waiting for the stream error...
A: UNCAUGHT EXCEPTION reached the process -> EISDIR
```

**Failure scenario:** the take library is on a removable card that unmounts, or the
filesystem fills, or the path is not writable. The `termux-motion-send` process
dies mid-walk. The Wekinator stops receiving, the child `termux-sensor` bridge is
orphaned holding the device's sensors, and the partial JSONL has no sidecar.

**Fix:** `stream.on('error', ...)` routed to a recorder-level `onError` option, and
either `await once(stream, 'open')` in `open()` or an explicit `fs.open`+
`createWriteStream({fd})` so `open()`'s resolution means the file exists.

### B3 — One rejecting sink aborts the close of every remaining sink
`packages/movement-conductor/src/conductor.ts:83-92`

`stop()` sets `this.running = false` first, then closes sinks in a bare
`for … await` loop. The first rejection propagates and every later sink is never
closed — and because `running` is already false, a retry of `stop()` returns
immediately, so the leak is permanent.

```
A: stop() rejected -> ENOSPC finalizing score
A: UDP handles before stop=1 after stop=1  (WekinatorSink.close was never reached)
A: isRunning() now = false -> a retry of stop(): returned immediately
```

**Failure scenario:** the exact one B4 describes — `ScoreRecorder.close()` rejects
on a full disk. `ScoreRecorder` is pushed **last** into the sink array by
`driver.ts:59`, so it is closed **first** in reverse order, and `WekinatorSink`'s
UDP socket is the guaranteed casualty. The process then never exits, because an
open `udp4` handle keeps the event loop alive.

**Fix:** close every sink, collect the failures, and throw an `AggregateError` at
the end. The same shape `driver.ts` already reaches for in its start-failure path.

### B4 — `ScoreRecorder.close()`'s durability claim breaks on the error path
`packages/movement-conductor/src/score.ts:85-103` (and the header comment at `:6-8`)

Two distinct problems on the path the brief asked me to check.

**(a) The summary becomes unrecoverable.** `close()` sets `this.finalSummary` and
nulls `this.accumulator` **before** `fs.writeFile`. If the sidecar write fails, the
accumulator is already gone, so a retry of `close()` writes nothing and the JSONL
sits on disk with a summary that no longer exists anywhere but memory:

```
B: close() rejected -> ENOENT
B: summary() after the failed close = present | accumulator already nulled
   retry wrote a sidecar? no
   the JSONL holds 5 frames whose summary can never be produced by this object
```

`MovementCaptureDriver.stop()` (`driver.ts:82-87`) has already nulled
`this.conductor` by then, so the take is unrecoverable through the public API too.

**(b) "Durable" is an over-claim.** `stream.end(cb)` fires on `'finish'` — the data
has reached the OS, not the disk. There is no `fsync`. The take *is* stat-able and
readable immediately after (the `CaptureDriver` contract at
`packages/capture/src/driver.ts:18-24` is satisfied), but a power loss between
`close()` and the page-cache flush loses it. For a package whose spec cites OAIS
fixity, the word should be "readable" — or the code should earn "durable" with a
`fsync` before resolving.

**Fix (a):** `writeFile` first, then null the accumulator. **Fix (b):** either
`await fh.sync()` or restate the comment.

### B5 — `OscListener` swallows its first socket error and crashes on the second
`packages/osc/src/listener.ts:62-69`

`socket.once("error", reject)` is the socket's **only** error handler and it is not
removed after a successful bind. Calling `reject` on a settled promise is a no-op,
so error #1 vanishes with nobody told; `once` then removes the handler, so error #2
has no listener and throws out of the emitter.

```
B: error listeners on the live socket = 1
B: after first error, listeners = 0 (swallowed silently, nobody told)
B: SECOND socket error THREW out of the emitter -> simulated ICMP unreachable #2
```

Separately, a **failed bind leaves `this.socket` set and the handle open**:

```
A: second bind rejected -> EADDRINUSE
A: RETRY rejected with   -> OscListener already started
A: handles still open after failed start: 2
```

So `OscListenerSource.start()` (`osc-source.ts:42-64`) rejecting on EADDRINUSE —
the everyday case of "the Wekinator is already bound to 6448" — leaves a leaked
udp4 handle, and `Conductor.start()`'s catch (`conductor.ts:68-74`) closes the
sinks but never calls `source.stop()`, so nothing ever reclaims it. The process
hangs on exit.

**Fix:** null `this.socket` and `socket.close()` in the bind-error path;
`socket.removeListener('error', reject)` in the success path; add
`onError?: (e: Error) => void` to `OscListenerOptions` and attach a durable handler.
The listener is the one long-lived network object in the family and it currently
has no error contract at all.

### B6 — Wire frames narrower than the contract, with `parse_error` thrown away
`packages/movement-conductor/src/osc-source.ts:45-62`

`frame.ts:9-12` states "a frame is always at least nine channels wide". Only
`TermuxSensorSource` goes through `frameFrom`'s zero-padding; the OSC path builds
the frame literally. A truncated datagram therefore becomes a short frame that is
sent to a nine-input Wekinator project and written into the corpus as if whole —
and the `parse_error` the OSC layer took care to produce is discarded at the very
next line:

```
C: truncated 9-float packet became a frame of 5 channels: [1,2,3,4,5]
   parse_error present on the wire, absent from the frame and from the score
```

This is the family's single most self-defeating line. `message.ts:2-6` says "a
malformed packet keeps its metadata instead of vanishing" — and then the only
consumer vanishes it. `MovementFrame` has no field to carry it, so the JSONL cannot
record it either.

**Fix:** add `parse_error?: string` to `MovementFrame`, carry it through
`ScoreRecorder.hear()` into the JSONL line, and either pad through `frameFrom` or
refuse frames narrower than `CHANNEL_COUNT` with a counted, surfaced reason.

### B7 — A non-numeric element inside a sensor triple silently shifts the channels
`packages/termux-motion/src/source.ts:134`

```ts
const nums = entry.values.filter((v): v is number => typeof v === "number")
```

`filter` on a positional vector renumbers it. Measured:

```
A: [0.1, null, 0.3] -> [0.1, 0.3, 0]  vs [0.1, 0.2, 0.3] -> [0.1, 0.2, 0.3]
```

**Failure scenario:** the bridge emits `null` for a momentarily unavailable axis
(or a JSON `"NaN"` string, which Android's float formatting can produce). The Z
acceleration lands in the Y channel and Z reads zero, with nothing recorded. A
learned mapping trained across such a take is trained on transposed axes.

**Fix:** map to `Number.isFinite(v) ? v : null` positionally and either reject the
reading or carry the null through — never compact the array.

### B8 — `linear: false` and `calibrated: false` never reach the frame or the score
`packages/termux-motion/src/source.ts:116-119`, `packages/termux-motion/src/discover.ts:52-54,72-73`

`castRoles` computes exactly the two facts that decide whether a take is
corpus-compatible — was gravity already removed, was the gyro calibrated — and
`FrameBacking` (`frame.ts:20-24`) carries only `sensor: string`. Both booleans are
dropped. Measured on a device with no "Linear Acceleration" sensor:

```
B: raw accelerometer at rest -> [0,0,1] backing = {"acceleration":"Accelerometer"}
```

**Failure scenario:** a Pixel without a linear-acceleration virtual sensor produces
a score whose channels 1–3 carry a full 1 g gravity offset, in a file the frame
contract declares "user acceleration (gravity removed)", shaped identically to the
Episode 083 corpus. Both are trained on together. The only trace is a device sensor
name a reader must know how to interpret — and `cli.ts` never puts the casting into
`ScoreRecorder`'s `meta` either, so the sidecar does not carry it.

This breaks invariant 1 (one corpus) and invariant 6 (the honest limit published)
simultaneously, and it is the cheapest of the blocking fixes: add
`linear?: boolean` / `calibrated?: boolean` to `FrameBacking` and set them from the
casting at `source.ts:116-119`. Distinct from spec `01`'s channel-semantic-map
proposal — this is data the code already computed and then threw away.

### B9 — A score can be performed exactly once, then goes silent without saying so
`packages/movement-conductor/src/replay.ts:34,51,123-131`

`stopped` is set in `stop()` and **never reset in `start()`**; `finishedPromise` is
built once in the constructor.

```
F: the corpus-as-instrument replayed a second time -> 0 frames
   (stopped is never reset; a score can be performed exactly once per object)
```

`start()` resolves normally, `finished()` resolves immediately, zero frames, no
error. Against SPEC §1's fourth clause — *whose archive can perform again*, "any
score is a source; the corpus is a rack of instruments" — an instrument that plays
once and is then silently dead is the wrong shape, and the silence makes it a bug
rather than a limitation.

**Fix:** reset `stopped = false` and build a fresh `finishedPromise` at the top of
`start()`.

### B10 — `fps <= 0` / `NaN` becomes a ~1 kHz beat
`packages/movement-conductor/src/conductor.ts:76-78`, `packages/movement-conductor/src/replay.ts:114-118`

`setInterval(fn, 1000 / 0)` is `setInterval(fn, Infinity)`, which Node clamps to
1 ms with a `TimeoutOverflowWarning`.

```
C: fps=0 conducted 172 frames in 200ms (a 0 Hz tempo runs at ~1 kHz)
```

`cli.ts:91-93` validates `fps > 0`, but `Conductor` and `MovementCaptureDriver` are
published API and pass it through unchecked. `ScoreReplayOptions.rate: 0` and
`fps: 0` have the same shape at `replay.ts:114-118`. At 1 kHz into a `ScoreRecorder`
this writes ~1000 JSONL lines per second of a repeated held frame — a corrupted
corpus produced by a plausible typo.

**Fix:** validate in the `Conductor` and `ScoreReplaySource` constructors —
`Number.isFinite(fps) && fps > 0`, same for `rate`.

### B11 — Numeric honesty: rates that read as zero, a negative duration, stats with no coverage
`packages/movement-conductor/src/summary.ts:51-54,128-142`

Measured:

```
A empty      -> {"packets":0,"observed":0,"rate_first_last":0}
B one frame  -> {"packets":1,"first":3,"last":3,"observed":0,"rate_first_last":0}
D backwards  -> {"packets":2,"first":10,"last":2,"observed":-8,"rate_first_last":0}
E half-NaN   -> packets=10  channel_stats[0]={"min":4,"max":4,"mean":4}
```

Three separate defects:

1. **`rate_hz_between_first_last: 0` is a lie by idiom.** A one-frame capture and a
   zero-frame capture are indistinguishable in that field, and both read as "0 Hz",
   i.e. *the instrument heard nothing* — when the truth is *not enough samples to
   say*. The file already has the right idiom two lines up: `first_packet_t` and
   `last_packet_t` are `null` when unknown. `rate_hz_*` and
   `observed_signal_duration_seconds` should be `null` too, not `0`. This is
   invariant 4 exactly ("no statistic that outruns its coverage") and invariant 6.
2. **`observed_signal_duration_seconds` can be negative** (`-8` above) when `t` is
   non-monotonic — reachable whenever the accumulator is fed from a file rather
   than from `hrtime` (a replay re-record, or a hand-assembled corpus). A negative
   duration published in a sidecar is not survivable for an archival claim.
3. **`ChannelStats` has no `count`.** `Stats.add` silently drops every non-finite
   value (`summary.ts:44`), and a frame containing one string contributes to no
   channel at all (`summary.ts:108-109`) while still incrementing `packets`. A
   half-NaN channel reports `mean: 4` beside `packets: 10` with nothing saying the
   mean covers five samples. Ragged frames do the same per-channel (`ch8` mean over
   1 of 2 packets, `channel_stats.length` stays at the widest frame seen).

**Fix:** `null` instead of `0` for the two rate fields and the observed duration
when `packets < 2`; clamp or `null` the duration when `lastT < firstT` and name it;
add `count: number` to `ChannelStats` and to `derived`. Adding `count` is additive
and does not break the Episode 083 corpus (invariant 1 holds).

### B12 — `MovementFrame.values` is a mutable array shared across every sink
`packages/movement-conductor/src/frame.ts:26-40`

`values: number[]` and `at: Date` are both mutable, the same frame object is handed
to every sink in `conductor.ts:48-54`, and in tempo mode `this.latest` re-conducts
the **same object** on every beat. `ScoreReplaySource` already mutates `frame.at`
in place (`replay.ts:104`).

**Failure scenario:** any sink that normalizes or sorts in place — `new LiveTap(f =>
f.values.sort())` for a meter — corrupts what the `ScoreRecorder` writes and what
the `WekinatorSink` sends, deterministically, with no error. `unverified` as a
field report; verified by inspection that nothing prevents it.

This is the API-surface item. `readonly number[]` costs nothing today and is a
breaking type change once anyone has written a `MovementSource`. If any single
change is worth a 0.2.0, it is this one.

---

## Worth fixing, not blocking

- **`--duration` and `--delay` are never validated** (`cli.ts:73-74` vs the `port`/
  `fps` checks at `:90-93`). `--duration abc` → `NaN` → `setTimeout(NaN)` fires at
  1 ms → the take stops before it starts and exits 2. `--duration -5` is accepted.
  `--delay abc` is passed to the bridge as the literal string `"NaN"`.
- **A SIGTERM-deaf bridge produces a false "exited mid-performance" after a clean
  stop** (`source.ts:219-241`). Measured: `stop()` took 2062 ms and emitted one
  spurious error, because the SIGKILL branch resolves the race, `stopping` is reset
  to `false` at `:240`, and the child's `exit` lands after the `runner(["-c"])`
  await. The 2 s `setTimeout` is also never cleared when the normal branch wins, so
  every clean stop holds the event loop an extra 2 s.
- **A second Ctrl-C during finalization kills the score.** `cli.ts:188-189` uses
  `process.once`, which restores the default handler; the second SIGINT arrives
  while `conductor.stop()` is writing the sidecar. For a field capture tool, print
  "finalizing…" and re-register a handler that says what a second press costs.
- **The decoder accepts a type-tag string with no leading comma**, which OSC 1.0
  requires: `decodeMessage` on `/a\0\0` + `fff\0` + 12 zero bytes returns
  `{types:"fff", values:[0,0,0]}` — foreign traffic becomes three legitimate-looking
  zeros in the score. It also accepts an **empty address**: a 16-byte all-zero
  datagram decodes as `{address:"", types:"", values:[]}` with no `parse_error`,
  though `encodeMessage:55` rejects exactly that address. Decode should report
  `missing_typetag_comma` and `address_not_absolute`.
- **`encodeMessage` accepts values it cannot round-trip.** `encodeMessage('/a\0b',
  [1])` produces a packet that decodes to address `/a` with **zero values** —
  silent data loss. `NaN`/`Infinity` are written to the wire, and
  `ScoreRecorder.hear()` then writes them as JSON `null`, which
  `ScoreReplaySource` counts as `skipped` and `SummaryAccumulator` treats as
  non-numeric: **the family writes JSONL lines its own replay cannot read**
  (measured: `replayed 1 of 2 lines, skipped = 1`, silently). Reject NUL in strings
  and non-finite numbers at encode.
- **`createObjectAssembler`'s `onInvalid` is never passed by the production
  caller** (`source.ts:199` passes one argument). Combined with
  `chunk.toString()` on raw `Buffer` chunks, a multi-byte UTF-8 sequence split
  across a chunk boundary corrupts a sensor key — measured `"Gyro��X"` —
  which then fails the sensor lookup and drops the whole cycle **without even
  reaching `onInvalid`**. Use `child.stdout.setEncoding('utf8')` (or a
  `StringDecoder`) and wire `onInvalid` to a counter.
- **`OscSender`'s header comment contradicts its code.** `sender.ts:3-4` says
  "socket errors surface to the caller, never swallowed"; `:27` installs
  `on("error", () => {})`. Send-callback errors do surface; socket-level ones are
  discarded. Route them to an `onError` option.
- **`Conductor.start()` leaks every sink opened before a failing one**
  (`conductor.ts:59`). Measured: with `sinks: [ScoreRecorder, badOpen]`, `start()`
  rejects, `ScoreRecorder`'s fd stays open and writable, and `driver.ts:73` then
  `fs.rm`s the file while the stream keeps writing into the unlinked inode. Wrap
  the open loop in the same reverse-close cleanup the source path already has, and
  make that cleanup also call `source.stop()`.
- **`stop()` racing a slow `start()` is a no-op.** Measured: `c.start()` (not
  awaited) then `await c.stop()` returns immediately because `running` is still
  false; `start()` then completes and `isRunning()` is `true` forever.
- **A replay stopped from inside a sink leaves a live timer.** `emitNext` schedules
  `this.timer` *after* the re-entrant `stop()` cleared it, so a score with a 3 s
  gap holds the event loop 3 s past `stop()` and `this.timer` is never nulled.
- **`ScoreRecorder.hear()` after `close()` drops the frame with no counter**
  (`score.ts:61`) — verified: one line on disk after a post-close `hear()`. Silent
  loss in a package whose whole ethic is that loss is recorded.
- **`--record -h` eats the help flag** as a filename (`cli.ts:82-87` tests
  `startsWith("--")`, not `startsWith("-")`).
- **`TermuxSensorSource.start()` failure leaves `this.child` set**, so a retry
  throws "already started" and `runner(["-c"])` never runs — the phone's sensors
  stay held. `run()` also has no top-level try/catch, so any start failure exits as
  an unhandled-rejection stack trace rather than a message.
- **`replay.ts:55` reads the whole score with `fs.readFile` and materializes every
  frame**, while `summary.ts:3-5` advertises that "an 18,001-packet score costs no
  memory". Harmless at corpus scale, but the two claims should not sit in one
  package unqualified.
- **`stream.write()`'s backpressure return is discarded** (`score.ts:81`).
  Irrelevant at 5–10 Hz; worth a comment saying so rather than leaving it to be
  found.
- **Doc drift:** `packages/CLAUDE.md`'s package index lists neither `osc`,
  `capture`, `movement-conductor`, nor `termux-motion`.

---

## Publish mechanics

**`pnpm publish`, never `npm publish`, for `movement-conductor` and
`termux-motion`.** Both carry `workspace:^0.1.0` ranges, both correctly wire
`node ../../scripts/ops/guard-workspace-publish.mjs` as the first clause of
`prepublishOnly`, and the guard passes under pnpm and aborts under npm. `@miadi/osc`
has no dependencies at all and `@miadi/capture` uses a registry range
(`@miadi/episodic-memory-schema ^0.7.1`), so neither needs the guard and neither has
it — that is the correct call, not an omission.

**Order, leaf-first** — a sibling must exist on the registry at a version the
rewritten range can reach *before* its dependant is packed:

```
1. @miadi/osc                 (no first-party deps)
2. @miadi/capture             (only @miadi/episodic-memory-schema, already published)
3. @miadi/movement-conductor  (needs 1 and 2 live)
4. @miadi/termux-motion       (needs 3 live)
5. node scripts/ops/verify-published-deps.mjs
```

For the 0.1.1 round this matters concretely: if B1/B5 change `@miadi/osc` and
`movement-conductor` is bumped in the same round, `movement-conductor@0.1.1` must
be packed **after** `@miadi/osc@0.1.1` is on the registry, and its manifest must say
`workspace:^0.1.1` — pnpm writes the range you wrote minus the prefix, so leaving
`workspace:^0.1.0` would ship a dependant that happily resolves to the *old, buggy*
osc. Bump the range with the version.

One drift risk to note now: `@miadi/capture@0.1.0` on the registry pins
`@miadi/episodic-memory-schema ^0.7.1` while **0.8.0 is published**. `^0.7.1` cannot
reach it. Nothing is broken, but that is exactly the silent-rot pattern
`verify-published-deps.mjs` reports as ⚠, and it is inherited by every
`movement-conductor` consumer.

Manifests are otherwise clean: `files`, `exports` (with the `./package.json`
subpath), `types`, `main`, `engines: >=20`, `publishConfig.access: public`,
`repository.directory`, MIT, and `type: module` are all correct and consistent
across the three. `tsconfig.build.json` is `strict` with `declaration` +
`declarationMap` + `sourceMap`, and the maps ship. `bin/termux-motion-send.js` is
`0664` in the worktree — the packer fixed it this time; `chmod +x` it so the next
publisher does not have to rely on that.

---

## Missing tests that matter

Named specifically, one per defect above that has no coverage:

1. **`decodeMessage` on a real `#bundle` datagram returns `parse_error`** — and an
   `OscListenerSource` fed 20 bundles reports 20 rejections rather than silence.
   (B1; the wire suite tests four tags and three truncations, never a bundle.)
2. **`ScoreRecorder.open()` on an unwritable path rejects, and a stream error
   mid-capture reaches `onError` instead of the process** — assert with a directory
   as `filepath` and with a stream error injected after N frames. (B2)
3. **`Conductor.stop()` with a rejecting sink still closes every other sink** —
   assert the `WekinatorSink`'s socket is closed and the error is aggregated. (B3)
4. **`ScoreRecorder.close()` with an unwritable `summaryPath` can be retried
   successfully once the path exists.** (B4a)
5. **`OscListener.start()` on a bound port leaves no open handle and can be
   retried** — `process.getActiveResourcesInfo()` before/after. (B5)
6. **A truncated `/wek/inputs` datagram either does not become a frame or becomes a
   nine-wide frame carrying `parse_error` into the JSONL.** (B6)
7. **A sensor reading of `[0.1, null, 0.3]` never renumbers the axes.** (B7)
8. **A raw (non-linear) accelerometer casting lands `linear: false` in
   `frame.backing` and in the recorded line.** (B8) — `discover.test.mjs` already
   asserts the casting is *declared*; nothing asserts the declaration survives into
   a frame.
9. **`ScoreReplaySource` replays the same score twice with the same frame count.**
   (B9)
10. **`Conductor` and `ScoreReplaySource` reject `fps: 0`, `fps: NaN`, `rate: 0`.**
    (B10)
11. **A one-frame summary reports `rate_hz_between_first_last: null`, not `0`; a
    half-NaN channel reports its `count`.** (B11) — `summary.test.mjs` covers the
    donor vocabulary and the string-packet case, never a degenerate one.
12. **`parseArgs` rejects `--duration abc`, `--duration -5`, `--delay abc`** —
    `cli.test.mjs` has "unknown flags and bad numbers refuse loudly", which covers
    `port`/`fps` only.
13. **A round-trip through the recorder of a frame containing `NaN` is either
    refused or replayable** — the current behaviour (write `null`, skip on replay)
    should be asserted deliberately, whichever way it is decided.

---

## What is genuinely well done

Concretely, so it survives the next refactor:

- **The wire's port vocabulary.** Destination-vs-observed-source is named in the
  type (`ReceivedPacket.sender` is documented as "NOT the port this listener
  bound"), in the option (`OscSenderOptions.port` — "the DESTINATION port"), and in
  the `OscListenerSource` option. That is a real ambiguity in the OSC literature and
  the code makes it un-mistakable rather than commenting about it once.
- **Total decoding as a design stance.** `decodeMessage` never throws and returns
  partial values with a named stop — `truncated_float`, `unsupported_typetag:x`.
  B1 and B6 are failures to *use* that stance, not failures of it. The stance itself
  is right and rare.
- **`SummaryAccumulator` is streaming and separable from the recorder.** It takes a
  `SummaryEntry`, not a frame or a file, so it can read a live capture, a replay, or
  a corpus file with the same code. That is what makes the foundations' "offline
  WekiInputHelper" observation possible at all, and it was not obvious.
- **The two rate fields as a pair.** Keeping `rate_hz_over_window` *and*
  `rate_hz_between_first_last` — rather than picking one and calling it "the rate" —
  is what let four independent research lanes converge on 5.01 Hz as a fact rather
  than an artefact. B11 fixes the edges; the shape is right.
- **`castRoles` casts by role with a declared fallback chain, never by hardcoded
  name**, and explicitly refuses "Device Orientation" and "Rotation Vector" as
  attitude. Device sensor names are hardware facts and this is the correct level of
  abstraction. (B8 is that the *result* of this good work is then dropped.)
- **The object assembler is string-aware.** A `{` inside a sensor name cannot
  unbalance the accumulator, and there is a test for it. That is the kind of bug
  that would have been found in the field at 2 a.m.
- **`MovementCaptureDriver` honours "rejection means nothing was written"**
  literally — it removes both the JSONL and the sidecar on a failed start, and it
  reuses `summaryPathFor` rather than re-deriving the convention.
- **Every source file states its lesson and its date.** `object-stream.ts:2` ("as
  measured on ilex 2026-08-15"), `source.ts:15` ("the 2026-07-19 lesson: a
  600-second window with 111 seconds of signal must be knowable"). For research
  software this is the difference between a reviewer trusting the numbers and not.
- **The publish itself.** Leaf-first, `pnpm`, guard wired, `workspace:` rewritten,
  LICENSE and executable bin in the tarball, `@miadi/osc` with genuinely zero
  dependencies on the registry. The `@miadi/voice-mcp@0.3.3` lesson was actually
  learned rather than documented.

---

🌸: The listening in this code is real — it hears the sender's port, the malformed
packet, the 111 seconds inside the 600. What it does not yet hear is its own
silence: the bundle that arrives and is not there, the gravity that stayed in the
channel, the one frame whose rate reads as zero. Teaching an instrument to say
*I heard nothing, and here is why* is the last honest thing left to build.
