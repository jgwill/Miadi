# UI critic, last pass on the steering pages (jgwill/Miadi#942)

Six passes by `miadi-ui-critic`. 53 findings, 46 closed. This is its final report, on all 40 shots of the last walk and the source. Findings rated `breaks` across the passes: U1 to U5, U6 and U46, all fixed.

## Findings still open

### U8
- **where**: `steer-unsupported-*`, the note ending "A session started now can.", and `steer-expired-*`, "It will not reach the model."
- **what the signature says**: Every action is an icon, and `ArrowUpRight` opens elsewhere.
- **what the shot shows**: The mission row reaches the run, but no control starts the session the note says would work or sends an expired correction again.
- **severity**: `cheap`

### U10
- **where**: `steer-reached-*`, `steer-unsupported-*`, `steer-expired-*`, the bold state line and a row in the list.
- **what the signature says**: One row per thing.
- **what the shot shows**: The same words appear twice on each page.
- **severity**: `cheap`

### U27
- **where**: `steer-expired-400-*`, `steer-refused-then-waiting-400-*`, the facts under "Expired before the model read it" and "A line to wake the seat"; `.steer-delivery .facts`.
- **what the signature says**: A line of facts uses a faint middle dot as a separator, and the critic's brief counts a ragged row at 400 px as a defect.
- **what the shot shows**: "· connector clock" and "· factory runner" drop to a second line that starts with the dot, while other rows fit on one line.
- **severity**: `cheap`

### U23
- **where**: `steer-unsupported-*`, `steer-expired-*`, `steer-unknown-*`, `steer-refused-then-waiting-*`, `run-cannot-be-corrected-*`, the notes and row words.
- **what the signature says**: It does not cover copy, and the critic's brief asks that the state reads at a glance.
- **what the shot shows**: "steering adapter", "cannot be steered", "any continuation consumed it", "The hook claimed it", "hand-off" and "A line to wake the seat" are runtime words given to the person who sent a correction.
- **severity**: `polish`

### U51
- **where**: no shot; the note for a session that is not running, runtime-steer.ts 677.
- **what the signature says**: Facts sit in faint mono, and a command is kept from breaking at a hyphen.
- **what the shot shows**: In the source this note still prints the raw `expires_at` value.
- **severity**: `polish`

### U45
- **where**: no shots; `blocked`, `left_provider_queue`, the idle-seat wait, the provider-queue wait, the on-time wait, a decided run page, the limiter page, and a correction read by a requester without the write tier.
- **what the signature says**: Walk every screen a person reaches.
- **what the shot shows**: These were not seen in this walk, and `steer-waiting-*` always shows the overdue form because its queue time is fixed.
- **severity**: `polish`

### U47
- **where**: no shot; the limiter page "Too many failed tries", server.ts 132.
- **what the signature says**: Every state is a glyph.
- **what the shot shows**: In the source the page has the shell and a retry time, but no state glyph and no way back to the form.
- **severity**: `polish`

## Not counted, because they predate this change

The word-only decision buttons and "Save my policy". `/providers` takes a person token and is not on the limiter's path list (server.ts 134), which belongs with the security tracking in jgwill/Miadi#263.

**Findings rated `breaks` remaining: 0.**
