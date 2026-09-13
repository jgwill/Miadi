# HANDOFF — tide pane titles (branch `claude/session-title-display-iy8jus`)

**Delete this file when the branch is merged.** It exists only to hand off what
a container could not check.

Issue: jgwill/Miadi#381 (epic #377).

## What the branch does

The tide cockpit identified every pane by its address (`%22`) and never by its
name. tmux knew `session:window` all along; three layers were dropping it. Now
cards and the inspector lead with the name and trail the address, and a `find`
box filters both inventories by name, path, pane id, domain or last command.

## Already verified in the container — do not redo

Ran against a real tmux 3.4 server started inside the container:

- `runtime/tide-runtime`: **277 passed**, both with a tmux server running and
  with it killed. (7 new cases.)
- `packages/tide-contract`: **9/9**, drift gate green, schema ↔ types in lockstep.
- `packages/tide`: **117/117**.
- `tests/tide-pane-identity.test.mjs`: **18/18**.
- `tsc` clean over the touched `.tsx`/`.ts` files.
- Cards server-rendered and asserted: titled, session-only, untitled, a window
  name containing `|`, a long title, and both herdr shapes.
- End-to-end with a real `ContextEngine.take_snapshot()` off live tmux: titles
  arrive from the snapshot; with the names stripped they are recovered by the
  join; with neither they degrade to the pane id and never render blank.

## What MUST be checked locally

### 1. The runtime change is not live until `ironsilk` is reinstalled

This is the important one. `packages/tide/src/client.ts` shells out to an
**installed** binary — `TIDE_BIN` → `which tide` → `/home/jgi/anaconda3/bin/tide`
— not to `runtime/tide-runtime/` in this checkout. So `/api/tide/context` keeps
returning title-less panes until you do:

```bash
cd runtime/tide-runtime && pip install -e .     # or cut a release
# then restart the tide daemon so the collector is reloaded
```

Until then the cockpit still shows titles, via the live-inventory join in
`lib/tide-pane-identity.ts` → `withPaneTitles()`. That is by design, not a
fallback to tolerate. **Confirm titles appear BEFORE reinstalling** (proves the
join) **and again after** (proves the runtime path).

### 2. Build and look at it

Read `skills/miadi-service-ops/` first — port `3335` is the single public
surface and dev/prod contend for it. Next builds from the filesystem, not git,
so run `git status --short` and say what is shipping before any rebuild.

```bash
pnpm install
pnpm dev          # or the prod path in scripts/ops/
```

Then open `/tide` and check:

- [ ] Cards read `ironsilk:cockpit  %22`, not `%22` alone.
- [ ] A pane whose session has no name still shows `%22` — never a blank slot.
- [ ] `find` narrows the list; the match count shows; clearing restores.
- [ ] A search matching nothing shows the "No pane matches" notice, not an
      empty column.
- [ ] The inspector header leads with the title too.
- [ ] herdr rows lead with their durable label.

### 3. On the phone — this is where the report came from

`miadi.tail3b11eb.ts.net/tide`, at ~390px:

- [ ] A long `session:window` ellipsizes and does NOT push `ACTIVE` or the
      confidence bar off the right edge.
- [ ] The find field is full-width on its own line, 44px tall, and focusing it
      does not make Safari zoom the page.
- [ ] Nothing scrolls sideways.

### 4. At real scale

The container had 3 panes; the screenshot that prompted this showed **212**.

- [ ] Titles are actually distinguishable across ~13 panes in the same checkout
      (that was the original complaint — `/a/src/Miadi-18` four times over).
- [ ] Typing into `find` stays responsive at 212 panes. It is not debounced,
      deliberately — if it drags, debounce in `app/tide/page.tsx`, do not
      narrow what is searched.

## Known non-blockers

`main` and every PR show two red checks that are account-access artifacts, not
code defects: the external **Vercel** deploy check and the **`build`** job of
`pages-build-deployment`. Judge correctness from the package tests above.

## Files

| Path | What |
|---|---|
| `lib/tide-pane-identity.ts` | `paneTitle`, `paneSearchText`, `herdrPaneSearchText`, `withPaneTitles` — React-free so it is testable |
| `tests/tide-pane-identity.test.mjs` | 18 cases; `node tests/tide-pane-identity.test.mjs` |
| `components/tide/pane-card.tsx` | name leads, address trails; both tmux and herdr cards |
| `components/tide/pane-inspector.tsx` | same ordering in the panel header |
| `app/tide/page.tsx` | the `find` box, the join wiring, `terminalToPane` passthrough |
| `packages/tide-contract/{schema,src}` | `terminalContext.session_name` / `window_name`, optional, in lockstep |
| `runtime/tide-runtime/tide_runtime/{models,context_engine}.py` | collection (no extra tmux round-trip) + the zero-pane guard |
