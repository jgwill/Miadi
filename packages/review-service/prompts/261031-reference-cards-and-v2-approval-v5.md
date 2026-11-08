# Keep typed reference cards permission-safe and a review V2 explicitly approved (v5)

Ref: jgwill/Miadi#889 · 2026-10-31 · companion to `261031-research-inquiry-kind-v4.md`.

This extends the existing reference renderer introduced by `261002-support-for-resource-addressing-and-web-hypermedia.md`; do not rebuild or fork it. The current imported `app/review/[id]/page.tsx` already calls `prepareReferenceViews` and `createReferenceLink`, and public review pages already show resolved references and holder lists. The task is regression coverage and preserving the consent boundary while using those features for an enriched review. This is a prompt for the v0 owner, not permission to deploy from the Miadi repository.

## Contract

### 1. One existing parser and renderer

Continue using `@miadi/reference-ui` (the current first-party manifest is 0.2.4), its `./react` binding and styles, and `@miadi/inquiry-weave/references` where parsing is needed. No duplicate regex parser, copied component, bespoke HTML card, or provider URL embedded in a card.

Input forms include `miadi-chronicle:067` and `miadi-chronicle://067`, `miadi-review:<uuid>`, `miadi-foundation:<slug>`, `miadi-circle:<id>`, `miadi-ceremony:<id>`, `miadi-notebook:<uuid>`, `miadi-prototype:<slug>` and supported `miadi-tracing:<domain>/<resource>/<id>`. Follow what the package actually supports; invent no new scheme.

Render this authored directive as a card:

```text
{{ miadi-chronicle:067 | show=card, label="Renaud Meeting" }}
```

Keep code spans and fenced examples as code. Continue passing `referenceUrlTransform(defaultUrlTransform)` to ReactMarkdown. `/raw`, `/json`, Copy Markdown and the version editor preserve authored Markdown, not the prepared render string.

### 2. The reader's visibility is the boundary

Resolve on the server through the configured Miadi front's `/api/chronicle/resolve?uri=…`, with a bounded timeout. Open a typed resource through the target supplied by the shared renderer and the front's `/api/chronicle/open?uri=…` where applicable. Do not substitute an unvalidated location from arbitrary resolver data.

The current anonymous public resolver must remain anonymous: never attach a system reader/writer credential or copy a visitor's personal token into public HTML, serialized view data, logs, client JavaScript or a globally cached answer. An unresolved, private, unavailable or malformed result stays unresolved; do not recover its title from a privileged store or expose a private holder's name. If personalized resolution is ever added, it needs an explicit request-scoped authorization contract and must not reuse the anonymous cross-request cache.

`referenceHolders(answer)` is the source of the holder list. A named episode or a rendered card is not a new holding. Show only holder relationships the resolver actually returned, including the used version versus the version currently shown. Nothing in rendering creates a wheel node or edge.

### 3. Existing version and workflow consent stays intact

Saving a review kind or editing Markdown does not start a factory agent or Deep Diver. Starting `research-inquiry` is a separate explicit workflow action. Its output is a proposed enriched version, not a published version.

For review `ed5faa36-98e0-43b7-a2a0-8646c1c20e43`, read-back on 2026-10-31 showed V1 only, `kind: null`, no workflow, no Deep Diver state and no stored transcript. Do not silently choose a kind, regenerate the review, fetch a new paid transcript or overwrite V1 merely to exercise a card.

An agent stages candidate Markdown, its base version and SHA-256. The human approves the exact candidate before one manual import. A prior `approved_with_changes` instruction establishes that enrichment is owed; it does not approve any later agent-authored candidate. Immediately before import, re-read latest version; if the base moved, reconcile the candidate and the approval explicitly. After one import, verify the returned version and exact public read-back. Never auto-publish V2 as a side effect of displaying a completion receipt.

### 4. Regression tests

Use a local draft/fixture, not a live review mutation:

- All supported canonical forms and the accepted `//` aliases resolve through the shared package. The directive above becomes a card; normal links remain normal links; code remains code.
- Missing configuration, timeout, not-found, private and malformed answers keep the page readable with unresolved references. Private fixture answers must expose neither a private resource title nor holder metadata.
- A resolver-provided script URL or other-origin target is refused by the package. Arbitrary HTML in labels/titles is escaped.
- An anonymous render sends no authorization header and serializes no credential. Any request-scoped authorized fixture cannot populate an anonymous/shared cache.
- A holder list displays only the entries returned by `referenceHolders`, with correct version text. Mentioning another episode in Markdown creates no holder.
- `/raw`, `/json`, Copy Markdown and the editor contain the authored directive and canonical addresses unchanged.
- The card remains a readable anchor without JavaScript, and is navigable by keyboard at phone (390px) and desktop widths in light/dark themes. Keep the e-reader fallback and 4.5:1 text contrast.
- Saving `research-inquiry` sends no workflow request. A V2 candidate is never imported by kind-save, rendering or an ordinary connector completion refresh; exact approval remains required.

Run `tsc --noEmit` and `vitest run` for the changed review-service code. Report baseline/new test counts and any case that could not be checked. Do not claim a deployment or a V2 publication from a passing build.

## Delivery boundary

Return the implementation/test report through the normal v0 owner workflow. Do not deploy this app from `jgwill/Miadi`, call a Vercel CLI, write production review state for a test, publish a candidate V2, or start Deep Diver. Existing functioning reference support should remain functioning throughout.
