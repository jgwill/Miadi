# mia-vscode — "universe" survey and rename proposal

- Path: `/workspace/repos/miadisabelle/mia-vscode`
- Remote: `git@github.com:miadisabelle/mia-vscode.git` (public, a fork of microsoft/vscode, no releases, no Pages)
- Branch: `main`, HEAD `40427e5ba08` (2026-03-14, "fix: revision pass v1.112.2 — all 5 mia extensions production-quality").
  `origin/main` on GitHub is the same commit. miadisabelle/mia-code-server pins this commit as its `lib/vscode` submodule.
- Working tree: 3 untracked paths (`.coaia/`, `.hch/`, `CLAUDE.md`), the same before and after this survey.
- Measured: 2026-09-22, read-only. Nothing in the repository was changed. Tracking issue miadisabelle/mia-vscode#22.
- Search rule, the same one `inventory.md` uses:
  `git grep -icE 'universe' -- ':!*.jsonl' ':!pnpm-lock.yaml' ':!package-lock.json' ':!*.tsbuildinfo'`
  The exclusions remove nothing in this repo.
- Count, "universe": **46 files, 346 matching lines** (401 occurrences). "Hits" below means matching lines.
- Count, "world" form (Engineer World, Ceremony World, Story Engine World, `-world`, "three worlds"): **0**.
- Values used: `engineer`, `ceremony`, `story`, plus a fourth value `lake` in the core extension
  (`extensions/mia-three-universe/src/types.ts:6`, added in `ec41ca8ab69`, 2026-03-01, "add 🌊 Lake as 4th universe world
  (Tushell's data-wisdom domain)"). Focus value `balanced` means no primary reading. See Q1 and Q2.

Reference codes used in this file: `V` = proposed rename, `O` = option, `Q` = open question for William.

## Senses

| group | sense | files | hits | disposition |
|---|---|---:|---:|---|
| **A** | three readings: code (`extensions/mia-*`, `extensions/theme-mia`, `product.json`, `product.original.json`) | 23 | 187 | rename to the perspective term, with aliases for commands, settings and stored keys |
| **B** | three readings: specs (`rispecs/`), `STCGOAL.md`, `STCERRORS.md` | 19 | 149 | rename with the code |
| **C** | public doc pages | 0 | 0 | none. No Pages site |
| **D** | terminal grouping | 0 | 0 | none |
| **E1** | a world a creator makes | 0 | 0 | none (see Q2 on Lake) |
| **E2** | Dramatica class | 0 | 0 | none |
| **F** | dated records | 0 | 0 | none tracked. `.coaia/` and `.hch/` are untracked |
| **G** | external or generic text in upstream VS Code | 4 | 10 | keep |
| | **total** | **46** | **346** | |

### A — three readings: code

| hits | path |
|---:|---|
| 33 | `extensions/mia-three-universe/src/extension.js` |
| 25 | `extensions/mia-editor-intelligence/src/extension.js` |
| 24 | `extensions/mia-three-universe/package.json` |
| 24 | `extensions/mia-agent-panel/src/extension.js` |
| 21 | `extensions/mia-three-universe/src/types.ts` (not compiled or imported, `main` is `./src/extension.js`) |
| 21 | `extensions/mia-story-monitor/src/extension.js` |
| 15 | `extensions/mia-chat-participant/src/extension.js` |
| 4 | `extensions/theme-mia/package.json` |
| 3 | `extensions/mia-terminal/src/extension.js` |
| 2 | `extensions/mia-three-universe/src/api/httpClient.js` |
| 2 | `extensions/mia-chat-participant/package.json` |
| 2 | `extensions/mia-agent-panel/package.json` |
| 1 | `product.json` |
| 1 | `product.original.json` |
| 1 | `extensions/theme-mia/themes/light.json` |
| 1 | `extensions/theme-mia/themes/dark.json` |
| 1 | `extensions/mia-terminal/package.json` |
| 1 | `extensions/mia-story-monitor/package.json` |
| 1 | `extensions/mia-stc-charts/src/extension.js` |
| 1 | `extensions/mia-stc-charts/package.json` |
| 1 | `extensions/mia-pde-stc-bridge/src/extension.js` |
| 1 | `extensions/mia-pde-stc-bridge/package.json` |
| 1 | `extensions/mia-editor-intelligence/package.json` |

The mia extensions are plain JavaScript with no build step, no `scripts` and no tests.

### B — three readings: specs and goal documents

| hits | path |
|---:|---|
| 24 | `STCGOAL.md` (the repository's live structural tension chart, not a dated record) |
| 18 | `rispecs/extensions/07-editor-intelligence.spec.md` |
| 14 | `rispecs/extensions/08-chat-participant.spec.md` |
| 14 | `rispecs/extensions/05-agent-panel.spec.md` |
| 14 | `rispecs/extensions/02-three-universe-core.spec.md` |
| 11 | `rispecs/foundation/03-welcome-experience.spec.md` |
| 9 | `rispecs/extensions/04-story-monitor.spec.md` |
| 9 | `rispecs/extensions/01-theme-mia.spec.md` |
| 7 | `rispecs/README.md` |
| 5 | `rispecs/integration/02-websocket-narrative-client.spec.md` |
| 4 | `STCERRORS.md` |
| 4 | `rispecs/integration/01-server-api-client.spec.md` |
| 4 | `rispecs/foundation/05-narrative-telemetry-hook.spec.md` |
| 3 | `rispecs/extensions/06-mia-terminal.spec.md` |
| 3 | `rispecs/extensions/03-stc-charts.spec.md` |
| 2 | `rispecs/integration/03-mcp-client-bridge.spec.md` |
| 2 | `rispecs/foundation/02-workbench-branding.spec.md` |
| 1 | `rispecs/KINSHIP.md` |
| 1 | `rispecs/foundation/01-product-identity.spec.md` |

### G — upstream VS Code, keep

| hits | path | text |
|---:|---|---|
| 7 | `src/vs/platform/undoRedo/common/undoRedoService.ts:68-288` | `RemovedResourceReason.NoParallelUniverses`, localization key `noParallelUniverses` |
| 1 | `src/vs/workbench/browser/dnd.ts:300` | "some well known things from the text file universe" |
| 1 | `extensions/vscode-colorize-tests/test/colorize-fixtures/Dockerfile:6` | Ubuntu apt component `universe` |
| 1 | `extensions/vscode-colorize-tests/test/colorize-results/Dockerfile.json:143` | the same line, tokenized |

## Outward surfaces

### Published or deployed

| surface | status | evidence |
|---|---|---|
| VS Code Marketplace | not published | `extensionquery` for `mia.three-universe` returns count 0 |
| Open VSX (the product's gallery, `product.json` `extensionsGallery`) | not published | `open-vsx.org/api/mia/three-universe` → 404 "Extension not found". `open-vsx.org/api/mia` → 404 "Namespace not found" |
| `.vsix` files | none found | `find / -xdev -name '*.vsix'` finds none with "mia" or "universe" |
| GitHub releases | none | `gh release list` is empty. The workflows are upstream VS Code CI. The last runs on `main` (2026-03-14) failed: Monaco Editor checks, Component Screenshots, Code OSS (node_modules) |
| installed desktop product on this host | **yes** | Debian package `mcode` 1.112.2 ("Mia Code — Narrative-Driven Code Editor", maintainer JG Will), installed 2026-03-14 19:01 at `/usr/share/mcode`. Its `product.json` commit is `40427e5ba084…` (this HEAD). It bundles all 9 mia extensions, including `mia-three-universe` |
| user data on this host | yes | `/home/mia/.config/Mia Code/` (no `settings.json`) and `/home/jgi/.config/Mia Code/` (not readable by mia). `/home/mia/.config/Mia Code/User/globalStorage/state.vscdb` holds `workbench.view.extension.mia-three-universe` (view container state), `mia.universeExplorer`, and walkthrough step `mia.welcome.universe` |
| served in the browser | through mia-code-server | mia-code-server's built `release/lib/vscode/extensions/` (2026-03-13) and its Docker image `jgwill/mia-code-server:0.0.0` carry the same extensions. Neither is running (`mia-code-server.md`) |
| running process | none | no `mcode` process |

### Extension id

`mia.three-universe` = `publisher` `mia` + `name` `three-universe` (`extensions/mia-three-universe/package.json:2`, `:6`).
References to the id:

| reference | path:line |
|---|---|
| `extensionDependencies: ["mia.three-universe"]` | `extensions/mia-agent-panel/package.json:11`, `mia-chat-participant/package.json:11`, `mia-editor-intelligence/package.json:11`, `mia-pde-stc-bridge/package.json:16`, `mia-stc-charts/package.json:11`, `mia-story-monitor/package.json:22`, `mia-terminal/package.json:11` |
| `vscode.extensions.getExtension('mia.three-universe')` (to read the shared API) | `mia-agent-panel/src/extension.js:8`, `mia-chat-participant/src/extension.js:8`, `mia-editor-intelligence/src/extension.js:42`, `mia-pde-stc-bridge/src/extension.js:31`, `mia-stc-charts/src/extension.js:32`, `mia-story-monitor/src/extension.js:58` |
| `extensionAllowedProposedApi` (needed for `enabledApiProposals: ["chatParticipantAdditions"]`, `package.json:18-20`) | `product.json:174`, `product.original.json:174`, installed `/usr/share/mcode/resources/app/product.json:151` |
| folder path used for the chat participant icon | `mia-chat-participant/src/extension.js:15` (`'..', 'mia-three-universe', 'icons', 'three-universe.svg'`) |
| specs | `rispecs/foundation/01-product-identity.spec.md:45`, `rispecs/extensions/02-three-universe-core.spec.md:90`, `:105`, `03:81`, `04:59`, `05:67`, `06:49`, `07:83`, `08:63`, `rispecs/foundation/03:20`, `05:6`, `:37`, `rispecs/integration/01:20`, `:89`, `02:20`, `:89`, `03:73`, `STCGOAL.md` (7 lines), `STCERRORS.md:101`, `:132`, `:225` |
| other repositories | mia-code-server `rispecs/mia-vscode/08-product-json.spec.md:32`, `10-built-in-extensions.spec.md:23`; `/workspace/rispecs/06-project-workspace-binding.spec.md:208`, `10-agentic-capabilities.spec.md:23` (`workspace-root.md` row 17) |

**Would renaming the extension id break installs?** No install outside a product build exists: the extension is
built in, not on any gallery, and no `.vsix` was found. A rebuilt product replaces the folder. What changes:

1. The seven dependents fail to activate if their `extensionDependencies` still name the old id, so all eight
   extensions and both `product*.json` files change in one commit.
2. Per-user state keyed by the extension id or the view container id resets once: the container's layout and hidden
   state, walkthrough progress for `mia.welcome` and its steps, and any per-extension enable or disable choice. Nothing
   errors. This host's `state.vscdb` holds such state for the current ids.
3. VS Code has no alias for an extension id, so the ruling's "old names stay as deprecated aliases" cannot apply to it.

- **O1** Keep `mia.three-universe` and the folder, change only display text, commands, settings and fields (V2-V20).
- **O2** Rename to `mia.three-perspective` (folder `extensions/mia-three-perspective/`, icon `three-perspective.svg`), as
  `workspace-root.md` row 17 anticipates, in the same commit as its 7 dependents, both `product*.json` files and the
  chat participant icon path. Cost: the one-time UI state reset above.

This file proposes O2 (V1). The count "three" is itself in question while `lake` is a fourth value (Q2).

### Contributed command ids, configuration keys, view ids

All in `extensions/mia-three-universe/package.json` unless noted.

| kind | id | path:line | also used at |
|---|---|---|---|
| view container (activity bar) | `mia-three-universe`, title "Three Universe", icon `icons/three-universe.svg` | `:25-27`, views key `:42` | implicit command `workbench.view.extension.mia-three-universe`; `state.vscdb` on this host |
| view | `mia.universeExplorer`, name "Universe Explorer" | `:44-45` | `menus.view/title` `when: view == mia.universeExplorer` `:196`; `registerTreeDataProvider('mia.universeExplorer', …)` `src/extension.js:95` |
| command | `mia.switchUniverse`, title "Mia: Switch Universe Focus" | `:87-88` | keybinding `ctrl+shift+m u` `:122`; `registerCommand` `src/extension.js:109`; walkthrough link `command:mia.switchUniverse` `:222` |
| configuration key | `mia.primaryUniverse` (enum `balanced`, `engineer`, `ceremony`, `story`, default `balanced`) | `:137-142` | written by `switchUniverse()` to user settings, `src/extension.js:384`; read by `mia-agent-panel/src/extension.js:57`, `mia-chat-participant/src/extension.js:46`, `mia-terminal/src/extension.js:11` |
| configuration title | "Mia Three Universe" | `:130` | settings UI |
| configuration descriptions | `mia.enabled`, `mia.analysisDepth`, `mia.dotStructures.autoRefresh` | `:146`, `:152`, `:188` | text only, keys have no "universe" |
| walkthrough step id | `mia.welcome.universe` ("Choose Your Focus") | `:220` | walkthrough progress in `state.vscdb` |
| theme labels (used as the stored theme id, since no `id` is set) | "Mia Three Universe Dark", "Mia Three Universe Light" | `extensions/theme-mia/package.json:17`, `:22`; `themes/dark.json:3`, `themes/light.json:3` | a user who picks the theme stores `"workbench.colorTheme": "Mia Three Universe Dark"` |

No other extension contributes a command, key or view with "universe" or `threeUniverse` in it (checked by parsing
every `extensions/mia-*/package.json` and `theme-mia/package.json`).

### Other outward names

| surface | path:line | notes |
|---|---|---|
| environment variable `MIA_UNIVERSE` set for the Mia Agent Terminal (`miadi-code` on PATH) | `extensions/mia-terminal/src/extension.js:16` | no reader in `/a/src/Miadi-18`, `/a/src/mia-code` or mia-code-server (`git grep`) |
| HTTP request field `universe` in `POST /api/agent/chat` | `mia-agent-panel/src/extension.js:103`, `mia-chat-participant/src/extension.js:84`; type `ChatRequest.universe` `types.ts:138` | mia-code-server has no `/api/agent/chat` route |
| SSE chunk field `universe` read from the server | `mia-three-universe/src/api/httpClient.js:178`; `mia-agent-panel/src/extension.js:106`; type `ChatChunk.universe` `types.ts:150` | |
| public method `analyzeThreeUniverse(fileUri, content)` on the client returned by the exported `getHttpClient()` | `httpClient.js:107`; caller `mia-three-universe/src/extension.js:263` | no other caller in the repo |
| exported API parameter `getOutputChannel(universe)` | `mia-three-universe/src/extension.js:176`, `:738`; type `types.ts:204` | parameter name only |
| agent panel slash command `/universe [eng\|cer\|story]` and help text | `mia-agent-panel/src/extension.js:68-71`, `:80` | typed by users |
| command arguments `{ fileUri, universe }`, `{ description, universe }` for `mia.editorIntelligence.showFullAnalysis` and `createChartFromDiagnostic` | `mia-editor-intelligence/src/extension.js:550`, `:576`, `:696`, `:710` | the handlers (`:282-297`) never read `universe` |
| stored: `.mino/sessions/<id>/session.json` written by the story monitor, `beats[].universe` (values `engineer`, `ceremony`, `story`) and `coherence` keyed by the same values | writer `mia-story-monitor/src/extension.js:1090-1116`, beat built at `:270-278` | no reader in this repo. No such file found on this host (see Unverified) |
| stored: `.stc/sessions/session-<id>.md` export with heading "## Universe Coherence" | `mia-story-monitor/src/extension.js:980`, written `:1010-1013` | markdown record |
| UI text: status bar tooltips "Mia Three Universe — …", log line, tree tooltip "`<label>` Universe", "Universe coherence scores", "<h2>Universe Coherence</h2>", "**Three-Universe Response**", "Mia Agent Terminal — Three-Universe CLI", placeholder "@ for universe" | `mia-three-universe/src/extension.js:136-161`, `:587`; `mia-story-monitor/src/extension.js:515`, `:750`; `mia-chat-participant/src/extension.js:80`, `:99`, `:102`, `:119`; `mia-terminal/src/extension.js:24`; `mia-agent-panel/src/extension.js:156` | |
| package descriptions | `mia-agent-panel/package.json:4`, `mia-chat-participant/package.json:4`, `theme-mia/package.json:3-4`, `mia-three-universe/package.json:3-4` | |

## Proposed renames

Naming rule: `../synthesis.md` D1 with N1 (no bare `perspective`/`perspectives` key in a stored or shared record) and
W2 (stored values `engineer`, `ceremony`, `story_engine`, readers map other forms). Migration terms: **alias** = the old
command or setting is still registered or read, marked deprecated, and removed after the transition. **accept-both** =
readers take either key and writers emit the new one. **reset** = VS Code has no alias, per-user UI state resets once.
**direct** = no reader outside the file or extension.

| code | current | proposed | where | kind | migration |
|---|---|---|---|---|---|
| V1 | extension id `mia.three-universe`, folder `extensions/mia-three-universe/`, icon `icons/three-universe.svg` | `mia.three-perspective`, `extensions/mia-three-perspective/`, `icons/three-perspective.svg` | `mia-three-universe/package.json:2`, `:27`; the 7 `extensionDependencies`, 6 `getExtension` calls, `product.json:174`, `product.original.json:174`, `mia-chat-participant/src/extension.js:15` (table above) | extension id | O2: one commit for all references. reset. Rebuild and reinstall `mcode` on this host |
| V2 | view container `mia-three-universe`, title "Three Universe" | `mia-three-perspective`, "Three Perspectives" | `mia-three-universe/package.json:25-26`, `:42`; walkthrough text `:228` | view container id | reset |
| V3 | view `mia.universeExplorer`, "Universe Explorer"; classes `UniverseExplorerProvider`, `UniverseTreeItem`, local `universeExplorerProvider` | `mia.perspectiveExplorer`, "Perspective Explorer"; `PerspectiveExplorerProvider`, `PerspectiveTreeItem` | `package.json:44-45`, `:188`, `:196`, `:228`; `src/extension.js:92`, `:95`, `:113`, `:465`, `:491-497`, `:514`, `:526`, `:582-587` | view id; internal classes | reset for the view id, direct for the classes |
| V4 | command `mia.switchUniverse`, "Mia: Switch Universe Focus"; function `switchUniverse()` | `mia.switchPerspective`, "Mia: Switch Perspective Focus"; `switchPerspective()` | `package.json:87-88`, `:122`, `:222`; `src/extension.js:109`, `:374-385` | command id, keybinding | alias: register both ids, hide the old one from the palette (`menus.commandPalette`, `when: false`), move the keybinding and the walkthrough link to the new id |
| V5 | setting `mia.primaryUniverse`, enum `balanced`, `engineer`, `ceremony`, `story` | `mia.primaryPerspective`, enum `balanced`, `engineer`, `ceremony`, `story_engine` | declared `package.json:137-142`; written `src/extension.js:384`; read `mia-agent-panel/src/extension.js:57`, `mia-chat-participant/src/extension.js:46`, `mia-terminal/src/extension.js:11` | configuration key, stored in user settings | alias: keep the old key declared with `markdownDeprecationMessage`. Readers use `inspect()` and take the new key when set, else the old key. Writers write only the new key. Readers map `story`, `story-engine-world`, `engineer-world`, `ceremony-world` to the W2 values (Q1) |
| V6 | walkthrough step `mia.welcome.universe`, "[Choose Universe]", "Select your primary universe affinity" | `mia.welcome.perspective`, "[Choose Perspective]", "Select your primary perspective" | `package.json:220-222` | walkthrough step id | reset (one step's completion mark) |
| V7 | theme labels "Mia Three Universe Dark" / "Light", displayName "Mia Three Universe Theme", description | labels "Mia Three Perspectives Dark" / "Light", "Mia Three Perspectives Theme" | `extensions/theme-mia/package.json:3-4`, `:17`, `:22`; `themes/dark.json:3`, `themes/light.json:3` | theme id (label) | add `"id": "Mia Three Universe Dark"` (and Light) to each entry before changing the label, so a stored `workbench.colorTheme` keeps resolving |
| V8 | configuration title "Mia Three Universe", displayName, description, setting descriptions | "Mia Three Perspectives", "three-perspective" | `mia-three-universe/package.json:3-4`, `:130`, `:141`, `:146`, `:152`, `:188` | display text | direct |
| V9 | walkthrough text "Three universes guide your work", "three-universe intelligence", "**Three Universe** — Universe Explorer and Beat Timeline" | "Three perspectives guide your work", "three-perspective intelligence", "**Three Perspectives** — Perspective Explorer and Beat Timeline" | `package.json:210`, `:216`, `:228` | display text | direct |
| V10 | env var `MIA_UNIVERSE` | `MIA_PRIMARY_PERSPECTIVE` | `mia-terminal/src/extension.js:16`; spec `rispecs/extensions/06-mia-terminal.spec.md:24` | environment variable | set both during the transition. No reader found. N1: not a bare `MIA_PERSPECTIVE` |
| V11 | request field `universe` (a focus value) to `/api/agent/chat` | `perspectiveFocus` | `mia-agent-panel/src/extension.js:103`, `mia-chat-participant/src/extension.js:84`; `types.ts:136-140` | HTTP request field (no server route yet) | send both during the transition |
| V12 | chunk field `universe` | `perspectiveType` | `httpClient.js:178`; `mia-agent-panel/src/extension.js:106`; `types.ts:150` | HTTP response field (read) | accept-both (`chunk.perspectiveType ?? chunk.universe`) |
| V13 | `analyzeThreeUniverse(fileUri, content)` | `analyzeThreePerspective(fileUri, content)` | `httpClient.js:107`; `src/extension.js:263`; `types.ts:211` | method on an exported object | alias (old method calls the new one) |
| V14 | agent panel `/universe` slash command, `@ for universe` placeholder, help text | `/perspective` (accept `/universe`), "@ for perspective" | `mia-agent-panel/src/extension.js:68-71`, `:80`, `:156` | user-typed command | alias |
| V15 | story monitor beat field `universe`, event field `universe`, `guessUniverse()` | `perspectiveType`, `guessPerspective()` | `mia-story-monitor/src/extension.js:152`, `:163`, `:197`, `:207`, `:276`, `:290`, `:393-424`, `:541`, `:881`, `:899`, `:995` | field in `.mino/sessions/<id>/session.json` (stored) and in webview messages | writers emit `perspectiveType` with W2 values. Old files keep `universe`. Any future reader accepts both |
| V16 | "## Universe Coherence", "Universe Coherence", "Universe coherence scores" | "## Perspective Coherence", "Perspective Coherence", "Perspective coherence scores" | `mia-story-monitor/src/extension.js:980` (written into `.stc/sessions/*.md`), `:750`, `:515` | markdown record, UI text | writers switch, old files keep the old heading |
| V17 | command-argument key `universe` | `perspectiveType` | `mia-editor-intelligence/src/extension.js:550`, `:576`, `:696`, `:710` | command argument | direct (no handler reads it) |
| V18 | `types.ts` names: `Universe`, `UniverseFocus`, `ThreeUniverseResult`, `UniverseAnalysis`, field `universe` | `PerspectiveType`, `PerspectiveFocus`, `ThreePerspectiveResult`, `PerspectiveReading`, `perspectiveType` | `mia-three-universe/src/types.ts:1-23`, `:45`, `:55`, `:100`, `:112`, `:138`, `:150`, `:195`, `:201`, `:204`, `:211`; comment `mia-editor-intelligence/src/extension.js:13` | documentation types (not compiled) | direct |
| V19 | UI and log text (tooltips, "**Three-Universe Response**", "through three universes", "Three-Universe CLI", tree tooltip "Universe") | "Three Perspectives", "Three-Perspective Response", "through three perspectives", "Three-Perspective CLI", "Perspective" | `mia-three-universe/src/extension.js:136`, `:146`, `:152`, `:157`, `:161`, `:587`; `mia-chat-participant/src/extension.js:1`, `:80`, `:99`, `:102`, `:119`; `mia-terminal/src/extension.js:24`; `mia-agent-panel/src/extension.js:1`; `mia-chat-participant/package.json:4`, `mia-agent-panel/package.json:4` | display text | direct |
| V20 | local variables and parameters named `universe`, CSS class `universe-dots`, tree `contextValue = 'universe'` | `perspective` / `perspectiveType`, `perspective-dots`, `'perspectiveRoot'` | the remaining A lines in `mia-agent-panel`, `mia-chat-participant`, `mia-editor-intelligence`, `mia-story-monitor`, `mia-three-universe/src/extension.js:234-239`, `:586` | internal | direct. No `when` clause uses the `contextValue` |
| V21 | spec file `rispecs/extensions/02-three-universe-core.spec.md`, title "Three-Universe Core" | `02-three-perspective-core.spec.md`, "Three-Perspective Core" | inbound `rispecs/README.md:47`, `rispecs/KINSHIP.md:38`, `STCGOAL.md:41`, `:63` | file path | direct |
| V22 | spec identifiers `UniverseExplorer`, `UniverseMentions`, `UniverseAffinitySelector`, `ThreeUniverseInlineCompletion`, `ThreeUniverseDiagnostics`, `ThreeUniverseResult`, `analyzeThreeUniverse`, MCP tool `analyze_three_universe`, spec field `universe?` | Perspective forms, tool `analyze_three_perspective`, field `perspectiveType?` | `rispecs/extensions/02:30`, `:95-97`, `05:42-52`, `07:44`, `:53`, `rispecs/foundation/03:32`, `rispecs/integration/01:24`, `02:33`, `:51`, `:64`, `03:42` | spec identifiers | with the code |
| V23 | spec and goal prose "three-universe", "Three Universes", "universe" (the three readings) | "three-perspective", "Three Perspectives", "perspective" | the remaining B lines, including `STCGOAL.md` (24) and `STCERRORS.md:124` | prose | with the code. `STCERRORS.md:101`, `:132`, `:225` and every spec line naming the extension id follow V1 |

The values `engineer`, `ceremony`, `balanced`, `lake` and the output channel names ("Mia: Engineer", "Mia: Ceremony",
"Mia: Story", "Mia: Lake") stay. Diagnostic sources `mia-engineer`, `mia-ceremony`, `mia-story` stay.

## K'é and Hózhó

None. UTF-8 grep for `K'é`, `K’é`, `Kʼé`, `Hózhó`, `hozho`, `SNBH`, `Diné`, `Navajo` finds only upstream false positives:
the CSS color `navajowhite` (`src/vs/base/common/color.ts:805`, its test, and the CSS/Less grammars), a base64 image, and
an integrity hash in `build/vite/package-lock.json`. No "Two-Eyed Seeing" or "Etuaptmumk" (R1 holds).

## Keep

- The four upstream G files (10 hits).
- Values and channel names listed under the rename table.
- The `mia` publisher and the other extension ids (`mia.stc-charts`, `mia.story-monitor`, `mia.agent-panel`,
  `mia.chat-participant`, `mia.pde-stc-bridge`, `mia.editor-intelligence`, `mia.theme-mia`). None contains "universe".
- Records outside git written by earlier versions: `.mino/sessions/*/session.json` with `beats[].universe`,
  `.stc/sessions/*.md` with "## Universe Coherence", and this host's `state.vscdb` entries. They are not rewritten.

## Order

This repository depends on no surveyed package and nothing imports it. Its consumers are mia-code-server (submodule
`lib/vscode` at this HEAD), the `mcode` package installed on this host, and specs in two other repositories. Against the
list in `README.md`:

1. After step 1 (guidance prose), independent of steps 2-7. It does not wait for avalangstack, coaia-narrative,
   mia-code or Miadi.
2. After mia-code-server's rename (`mia-code-server.md` order step 2). Either order works at runtime, because the
   client reads none of the server's renamed response fields and calls no renamed route. Server first keeps the
   specs that describe this client (mia-code-server `rispecs/mia-vscode/*`, S28) behind a decided name.
3. One commit here: V1-V23 (O2), with aliases for V4, V5, V10-V14.
4. Then mia-code-server bumps `lib/vscode` to that commit and rebuilds. Then rebuild and reinstall `mcode` on this host,
   since the installed 1.112.2 carries the old ids.
5. **`/workspace/rispecs`**: its prose does not wait. Its extension folder and id references (`workspace-root.md`
   row 17: `06-project-workspace-binding.spec.md:208`, `10-agentic-capabilities.spec.md:23`) wait for step 3 and change
   only if O2 is chosen.
6. The old command `mia.switchUniverse`, setting `mia.primaryUniverse`, env var `MIA_UNIVERSE`, `/universe` and
   `analyzeThreeUniverse` come out after the transition date.

## Test command

| command | covers the mia extensions? | runs here without installing? |
|---|---|---|
| none in `extensions/mia-*` | they have no tests, no `scripts`, no build step | — |
| `for f in $(git ls-files 'extensions/mia-*/src/*.js' 'extensions/mia-*/src/**/*.js'); do node --check "$f"; done` plus `JSON.parse` of the 9 extension manifests and `product.json` | syntax and manifest validity only | **run 2026-09-22 on gaia**: all 12 JS files pass `node --check`, all 10 JSON files parse |
| `npm run test-node` (mocha on `out/`), `npm run test-extension` (`vscode-test`), `scripts/test.sh` (Electron), `npm run test-browser-no-install` | no: upstream VS Code suites. No test file names a mia extension | binaries present (`node_modules/.bin/mocha`, `vscode-test`), `out/` exists but was compiled 2026-03-01, before HEAD. Not run |
| manual: rebuild `mcode`, open it, check the Perspective Explorer, the command, the setting migration and the walkthrough | yes | needs a product build, not run |

## Unverified

- **Q1** W2 and the `story` value. This repo stores `story` in `mia.primaryUniverse` and in story-monitor session files.
  W2 says stored values are `story_engine`. V5 and V15 apply W2 to what this repo stores and map `story` on read. The
  server side (`mia-code-server.md` Q1) still speaks `story`. Confirm, or keep `story` here too.
- **Q2** `lake`. It sits in the same enum as the three readings (`types.ts:6`, `:17`, `:126`; tree root
  `src/extension.js:497`; channel `:225`), and its commit calls it "Tushell's data-wisdom domain", a fourth "universe
  world". Is Lake a fourth perspective (renamed with the others, and "three" in V1-V2 becomes wrong), or Tushell's
  created world (E1, keeps "universe" in its own name)? The rulings do not cover it.
- **Q3** O1 or O2 for the extension id.
- `/home/jgi/.config/Mia Code/User` was not readable: jgi's `settings.json` may hold `mia.primaryUniverse` or
  `"workbench.colorTheme": "Mia Three Universe Dark"`. Other hosts were not checked.
- Story-monitor session files: searched to depth 6 under `/workspace/repos/miadisabelle`, `/a/src` and `/workspace`. The
  `.mino/sessions/*/session.json` files found there have no `coherence` field, so they come from another writer. Other
  workspaces were not searched.
- How `mcode` 1.112.2 reached `/usr/share/mcode` (a local build, no release exists) was not traced.
- The client/server contract is broken today, read and not run: the client posts `{ fileUri, content, depth }` to
  `/api/narrative/analyze`, the server requires `text`, and `/api/agent/chat` does not exist on the server
  (`mia-code-server.md`, Unverified).
- That walkthrough progress is keyed by extension id plus walkthrough id comes from VS Code's behavior, not from a test here.
