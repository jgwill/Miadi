# HANDOFF — tide pane titles (`claude/session-title-display-iy8jus`)

Delete this file on merge. Ref: jgwill/Miadi#381.

Cockpit cards showed `%22` and never the pane's name. Now they lead with
`session:window` and trail the id, plus a `find` box to filter by name.

Already green in the container, no need to redo: tide-runtime 277, tide-contract
9 (drift gate), @miadi/tide 117, `node tests/tide-pane-identity.test.mjs` 18.

## Check locally

**1. Reinstall ironsilk, or the runtime half does nothing.** The cockpit shells
out to an *installed* `tide` binary, not this checkout.

```bash
cd runtime/tide-runtime && pip install -e .   # then restart the tide daemon
```

Titles should appear *before* this (that's the join in `lib/tide-pane-identity.ts`)
and *after* (that's the runtime). Check both.

**2. Build and look.** Read `skills/miadi-service-ops/` first — port 3335 is
shared by dev and prod, and Next builds from the filesystem, so `git status
--short` before rebuilding.

- [ ] Cards read `ironsilk:cockpit  %22`
- [ ] A pane with no session name still shows `%22`, never blank
- [ ] `find` filters, shows a match count, and says so when nothing matches

**3. On the phone** (`miadi.tail3b11eb.ts.net/tide`, ~390px) — where the report
came from:

- [ ] A long title ellipsizes instead of pushing `ACTIVE` off the edge
- [ ] Find field is full-width and doesn't trigger Safari zoom
- [ ] No sideways scroll

**4. At real scale.** I had 3 panes here; you have ~212. Check titles actually
tell apart the 13 panes in the same checkout, and that `find` stays responsive.
If it drags, debounce it in `app/tide/page.tsx` — don't narrow what's searched.

Vercel and `pages-build-deployment` red checks are pre-existing account
artifacts, not this branch.
