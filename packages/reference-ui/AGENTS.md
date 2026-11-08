# package `@miadi/reference-ui`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- jgwill/Miadi#713: foundations get an address, and reference rendering leaves the app.
- jgwill/Miadi#595, jgwill/Miadi#680: the chronicle and wheel reference grammar this renders.
- jgwill/Miadi#769: `miadi-notebook:`, `miadi-prototype:`, `miadi-tracing:` and `rise://` chips
  (0.2.0). The terminal opens the same addresses through miadi-terminal 0.4.0
  (jgwill/miadi-orchestration-kit#86).
- Grammar: `rispecs/miadi-chronicle-dsl/SPEC.md` (§10 for foundations). Grounding:
  `foundations/resource-addressing-and-terminal-hypermedia/` (Dexter's split of address and
  presentation is the reason this package exists apart from `@miadi/inquiry-weave`).
- Consumers: the Miadi web app (`app/chronicle/lib/references.tsx`, articles and episode
  rooms) and the Miadi Review service (`packages/review-service/app`).
- Parity: a test holds the React markup to `renderReferenceHtml`. A second test holds every
  ink in `src/reference-ui.css` at 4.5:1 on every surface.
- Boundary: no URL, token, cookie or chronicle root in this package. The app keeps its
  reader-aware resolution (ceremonies and circles read as the viewer) and passes views in.
