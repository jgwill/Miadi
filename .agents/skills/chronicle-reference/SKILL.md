---
name: chronicle-reference
description: Use when a Miadi Chronicle episode or artifact must be named, resolved, opened, linked, or made clickable consistently across terminal, browser, wheel, and local filesystem using miadi-chronicle: references.
license: MIT
compatibility: Requires @miadi/inquiry-weave with the resolve command; terminal installation additionally targets Terminator.
metadata:
  author: Guillaume D. Isabelle
  package: "@miadi/inquiry-weave"
  role: reference-resolver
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

## Terminal surface

Show what the package would install:

```bash
inquiry-weave terminal show
```

Preview installation:

```bash
inquiry-weave terminal install --dry-run
```

Install the Terminator handler when bare `miadi-chronicle:` text must be Ctrl-clickable even in output that did not emit OSC 8:

```bash
inquiry-weave terminal install --enable
```

The regex handler and OSC 8 are complementary:

- OSC 8 lets a display label differ from its target and travels across supporting terminals;
- the Terminator regex handler catches bare references printed by unaware tools such as grep, git logs, or raw agent output.

Both must resolve through the same `inquiry-weave resolve` contract.

## Output law

When presenting a Chronicle destination to another agent or human, preserve the canonical reference visibly even when an OSC 8 link is emitted. The link is a door; the `miadi-chronicle:` text is the durable name.

## Hand-off

After resolution, use `inquiry-weave-audit` if the task requires proof that the episode, wheel projection, local artifact, and installed CLI all agree.
