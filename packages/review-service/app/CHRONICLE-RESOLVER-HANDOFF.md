# Factory handoff: episode 564 is recognized but not resolved

<!-- {% raw %} -->

Live check, 2026-11-28, from the review service with `@miadi/reference-ui@0.3.0` and `@miadi/hooks-core@0.6.2`. The first screenshot shows authored Markdown; the second shows the reader recognizing the address and displaying the package’s unresolved chip. The raw/editor source should remain unchanged.

## Reproduce without a token

[Resolve episode 564](https://miadi.sanctuaireagentique.com/api/chronicle/resolve?uri=miadi-chronicle%3A%2F%2F564). HTTP 200 is not a successful lookup by itself. Both `miadi-chronicle://564` and `miadi-chronicle:564` returned `parsed.episodePath: "564"`, `resolution.resolved: false`, `resolution.target.resolved: false`, and empty waypoints. Episode 550 gave the same result. Explicit `show=card` changed the requested layout but not the resolution.

Control: [resolve the review mentioned in the screenshot](https://miadi.sanctuaireagentique.com/api/chronicle/resolve?uri=miadi-review%3A80f50d5b-d5f3-4c82-a6b5-5302db559f5a). The same public endpoint returned `artefact.exists: true`, a review title, `holder_count: 2` and `holders: []`. This proves connectivity, **not** that 564 holds that review or that those holders are public. A reference in prose is not a confirmed holder relation.

## Factory action and acceptance check

1. Inspect episode 564 in the deployed catalogue and compare the public resolver result with an authorized reader’s result. Distinguish a missing index entry/number alias from deliberate access filtering. Keep private episode titles, links and relations private. The review reader does not forward portal credentials, webhook secrets or the review API token.
2. For a confirmed, visible episode–review relation, verify both directions: the episode links to the correct review/version, and resolving that review returns the visible episode in `holders` with its relation and version. Establish authorship/approval in the factory rather than inferring a relation from these screenshots.
3. If 564 is intended to be public, the two address spellings must resolve to the same real episode and safe reader URL. If it is private, retain the public fallback and repeat the success case with a known public episode. If access requires a different authenticated resolver contract, document the audience and allowed response fields before changing the public service.
4. In the review reader, check `> miadi-chronicle://564` for a linked chip and `{{ miadi-chronicle:564 | show=card }}` for a titled, linked card. The review service uses `prepareReferenceViews` and `createReferenceLink` in `app/review/[id]/page.tsx`; allow for its 300-second resolver cache after a factory fix. Confirm that unknown and private references still degrade safely.

<!-- {% endraw %} -->
