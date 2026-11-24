# A prototype walked by another person or agent, without touching production

A session that builds a change can let a person, or that person's agent, try it as a user before anything reaches :3335 or the chronicle. Guillaume, 2026-11-20, factory mail uid 160:

> they are actually capable of actually testing and accessing the new prototype without breaking obviously we don't wanna break production we want to do testing and and also to do this interaction we need access through the production systems

This page records how it was done on 2026-11-20. The work walked was the first version of the screenwalk registry: branch `feat/screenwalk-registration-261120`, session `t8-screenwalk-registration-2611200830`, jgwill/Miadi#1016. The walker was Iggy, Guillaume's agent, from outside gaia. That session's working notes are in Episode 257 (miadi-chronicle://257), `scratch/t8-screenwalk-registration-2611200830/notes.md`.

## What it is

The session serves its branch on a side server: a Next dev server, run from the branch's own worktree, on a port other than 3335, reading a temporary copy of the chronicle. The walker signs in as a person and uses the pages. Everything the walk writes lands in the copy, under the signed-in person's name. Nothing reaches the chronicle, :3335 or miadi.sanctuaireagentique.com.

## The pieces, as on 2026-11-20

1. **The worktree.** The branch's own worktree (`/a/ws/jgwill/Miadi/1016-screenwalk-registration`), never the shared checkout `/a/src/Miadi-18`, which other sessions build from.
2. **The server.** `next dev` on port 3362.
3. **The data.** `MIADI_CHRONICLE_ROOT` points to a fresh copy of the chronicle in the session's scratchpad. The feature's own side effects are off: here `MIADI_SCREENWALK_LANDING=off`.
4. **The way in from outside.** An outside agent's browser reached neither the tailnet name nor loopback. A Cloudflare quick tunnel, `cloudflared tunnel --no-autoupdate --url http://127.0.0.1:3362`, gave it an address under `trycloudflare.com`. It needs no account and changes neither the `gaia` tunnel nor any DNS record. It lives only as long as its process, and its address changes when it is restarted.
5. **The allowed origin.** This version of Next refuses the page's scripts from an origin that `allowedDevOrigins` in `next.config.mjs` does not list. Without it, the page shows but its buttons do nothing. The session added the tunnel's host there, as a temporary change it does not commit.
6. **The sign-in.** The walker opens `/me` on the tunnel's address and enters a Miadi person token. A sign-in on miadi.sanctuaireagentique.com does not carry over to another address. The pages show what that person may do. An admin sees the decision buttons and the recorder. A person without the feature's permissions gets 404.

## The token

- **Use a token made for the walk.** Sign in at https://miadi.sanctuaireagentique.com/me, create a token named for the walk, and copy it: the secret is shown once. Give it to the walker. Delete it at `/me` when the walk ends.
- **The long-lived token stays on gaia.** Guillaume's own token on gaia is `MIADI_PERSON_TOKEN` in `/home/mia/.env` (account mia), loaded into every agent that account starts. A copy given to a walker outlives the walk, so give it the walk's token instead.
- **A walker may keep what it is given.** Iggy's credential card offers "Save to secure credentials store". A token made for the walk and deleted afterwards is harmless there.

## While it runs

- Anyone with the address reaches the dev server. Every page and door still asks for a token, but a dev server can show error overlays that contain source code.
- What the walk writes carries the signed-in person's name, in the copy.

## Closing a walk

1. Stop the tunnel process and the side server.
2. Revert the temporary files in the worktree (`next.config.mjs`, and here `tsconfig.json`).
3. Delete the walk's token at `/me`.
4. Remove the chronicle copy and any link that was shared.

## Not settled

- A tester person holding only the rights a walk needs, instead of an admin's token.
- A named, longer-lived address. Since 2026-11-24, `https://preview.sanctuaireagentique.com` is a route on the `gaia` tunnel to `http://127.0.0.1:3363` (tunnel configuration version 9). A walk that serves its side server on port 3363 needs no quick tunnel, but it still adds the host to `allowedDevOrigins`. The address answers 502 when no walk runs. One walk holds the port at a time. Port 3362 stayed with the walk of 2026-11-20, which was kept open for Iggy.
- Whether a walk by a person or their agent becomes a step before a merge, as part of the release process.

## Issues it stands on

- jgwill/Miadi#1016: the screenwalk registry, walked here.
