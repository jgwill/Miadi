---
name: chronicle-reference
description: "Use when a Miadi Chronicle episode or artifact must be named, resolved, opened, linked, or made clickable consistently across terminal, browser, wheel, and local filesystem using miadi-chronicle: references."
license: MIT
metadata:
  author: Guillaume D. Isabelle
  package: "@miadi/inquiry-weave"
  role: reference-resolver
  compatibility: Requires @miadi/inquiry-weave with the resolve command; clickable references on a client come from the miadi-terminal apt package.
  kin:
    - inquiry-weave
    - inquiry-weave-audit
allowed-tools: Bash(inquiry-weave:*)
---

# chronicle-reference — one name, many doors

Use this skill when the work has a Chronicle identity and needs a **portable address**, not a machine-local path.

Canonical references are host-free:

```text
miadi-chronicle:311
miadi-chronicle:311/services-inventory
miadi-chronicle:103/state-machine#state=<durable-state-name>
```

The reference is identity. Local paths, tailnet URLs, public URLs, wheel nodes, and artifact files are destinations chosen at resolution time.

## One episode, four responsibilities

Keep the Chronicle skill family small by routing work by responsibility:

- Use `chronicle-episode` to create, adopt, register, verify, commit, or publish a vessel on the current host.
- Use this skill to name, resolve, open, or link that vessel and its registered artifacts.
- Use `inquiry-weave` to create relations, inquiry entries, lineage, and catalogs.
- Use the Attention contract below when an episode is waiting for a human decision.

Do not mint an episode with the resolver, infer an identity from a local path, or make a second Attention store. Creation produces the vessel; `miadi-chronicle:` gives it a portable name; `attention.json` remains the decision record.

## Resolve before opening

```bash
inquiry-weave resolve "miadi-chronicle:311/services-inventory"
```

For machine-readable work:

```bash
inquiry-weave resolve "miadi-chronicle:311/services-inventory" --json
```

Use preferences only to reorder doors:

```bash
inquiry-weave resolve "miadi-chronicle:311" --base local
inquiry-weave resolve "miadi-chronicle:311" --base internal
inquiry-weave resolve "miadi-chronicle:311" --base public
inquiry-weave resolve "miadi-chronicle:311" --local
```

A preference must never change the identity or silently erase alternative destinations.

## Verify existence, not route friendliness

When the claim is “this episode is really on the wheel”, use:

```bash
inquiry-weave resolve "miadi-chronicle:<ref>" --verify --json
```

Do not use a generic page HTTP 200 as existence proof. Client-routed pages may return 200 for names they cannot actually resolve. Verification must discriminate the specific episode node.

## Artifact segments

Artifact segments are registry entries, not arbitrary filesystem paths. Use only segments the resolver advertises/implements. Current examples include:

- `services-inventory`
- `state-machine`

If a requested artifact is not registered, do not synthesize a pseudo-URI by appending a filename. Either extend the registry in code or report that the durable address does not yet exist.

## Fragment durability law

A fragment may name a thing only when that thing has durable identity.

Good candidates:

- state names;
- event names.

Do not invent positional fragments such as a transition index when inserting a sibling would change what the reference means. A reference that rots under ordinary editing is not a reference contract.

## Hand an episode story to Story Architect

Open the episode’s Stories card and use **Download JSON**. Its attachment comes from
`GET /api/chronicle/episodes/<ref>/stories?id=<story-id>&download=1`. Confirm the
download has a top-level `version` and `structure` and import that download in
Story Architect before giving the author its link. The episode file viewer wraps
text files, including JSON, in a response with `content` and a revision for editing.

## Attention access

Address Attention through the episode reference and stable item ID, never through an absolute path:

```bash
passages attention list --episode 'miadi-chronicle:334'
passages attention add --episode 'miadi-chronicle:334' --id '<stable-id>' --question '<one decision>' --unlocks '<what the answer releases>' --depth '<episode-local context ref>'
passages attention answer --episode 'miadi-chronicle:334' --id '<stable-id>' --answer '<the human word>'
passages attention sync --episode 'miadi-chronicle:334'
```

`chronicle_attention_list`, `chronicle_attention_get`, and `chronicle_attention_answer` expose the same transaction through `inquiry-weave-mcp`. `GET /api/chronicle/attention` is the public read door; `POST` requires loopback, an allowlisted Tailscale identity, or writer authority.

In the episode room, open decisions remain prominent. Answered decisions move under **History**; when 0 remain open, the panel becomes a compact **Attention complete** disclosure. A public visitor may inspect questions, context, answers, and history but receives no answer form.

Reading and answering are different authorities. Never probe write access by submitting a real answer; use the API capability response or the host’s rendered access state.

## Terminal surface

A bare `miadi-chronicle:` reference is made clickable by the `miadi-terminal` apt package (jgwill/miadi-orchestration-kit `packages/miadi/deb/miadi-terminal`), not by this package. `inquiry-weave terminal show` prints the pointer; `terminal install` now fails on stderr.

```bash
sudo apt install miadi-terminal
miadi-terminal enable        # per user: desktop, terminator, tmux
miadi-terminal status        # what a click opens here
```

The click resolves nothing on the client. It builds `<front>/api/chronicle/open?uri=<reference>` and the Miadi server redirects to the room (rispecs/miadi-chronicle-dsl/SPEC.md §4.1). Two doors, two jobs:

- OSC 8, emitted by `inquiry-weave resolve`, lets a display label differ from its target and travels across supporting terminals;
- the `terminator` and `tmux` integrations catch bare references printed by unaware tools such as grep, git logs, or raw agent output, and the `desktop` integration opens an OSC 8 link whose target is a `miadi-chronicle:` reference.

`inquiry-weave resolve` answers from the catalog on this disk; the open door answers from the server's. When they disagree about where a reference leads, the page the server opens is the one a reader sees.

## Output law

When presenting a Chronicle destination to another agent or human, preserve the canonical reference visibly even when an OSC 8 link is emitted. The link is a door; the `miadi-chronicle:` text is the durable name.

## Hand-off

After resolution, use `inquiry-weave-audit` if the task requires proof that the episode, wheel projection, local artifact, and installed CLI all agree.
