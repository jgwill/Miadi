# ChatGPT plugin capability guide — Ekolune bootstrap reference

**Status:** proposal guidance for future Ekolune plugin migration; **not** a statement that a plugin is installed.

Source of capability vocabulary: installed first-party `plugin-creator/create-plugin` skill, consulted 2026-10-18. These are building blocks, and eligibility may vary by client, plan, SDK and host.

## Capability families
| Component | Role | Ekolune example | Minimum authority |
| --- | --- | --- | --- |
| **Skills** | Reusable instructions and linked research references; no direct external access by themselves. | Public-inquiry proposal, source review, authorial transposition, mapping observation. | Read allowed source; no implicit publish |
| **MCP tools** | Authenticated access to providers and concrete reads/writes. | LangFuse prompt version operations; Chronicle observation/episode API; GitHub issue/PR operations; governed page-post workflow. | Per-tool scopes; refuse when connector absent |
| **MCP Apps** | Interactive views using connected tools/data. | Proposed inquiry editor, compare versions, evidence selector, approval/return screen. | Authenticated views, no silent background writes |
| **Extensions** | Host integrations for navigation, filesystem/file handlers, composer context, deep links, file/model context, structured settings and display modes. | Attach an approved observation to a new inquiry, open a Chronicle location, configure read-only source. | Least privilege, explicit disclosure and user review |

Never treat an external web URL as proof a corresponding MCP tool is installed. Inspect callable connector descriptions and permissions each session. For supported flows, keep Ekolune's bootstrap as a **router**, not a mega-skill containing tokens, client credentials or duplicated tool implementations.

## Proposed tools; contracts to reconcile before building
- `langfuse.prompts.resolve`, `langfuse.prompts.create_version`, `langfuse.traces.observe`: **proposed names only**. Resolve exact existing connector operations and authorization. Do not invent working APIs.
- `chronicle.inquiry.propose` and `chronicle.episode.lookup`: prefer existing Miadi Chronicle doors; use domain-provided IDs and permissions.
- `github.source.lookup` and `github.issue.link`: reuse the connected GitHub connector.
- `talking_circle.post_propose`, `talking_circle.post_revision`, `talking_circle.approval.read`: reconcile with the actual Circle data contract before exposing write actions.
- `facebook.page.inspect`, `facebook.page.publish`: reuse reviewed dotagents Page stewardship and publishing skills with a connected, authenticated browser; never create a hidden headless workaround.

## Bootstrap references
The executable plugin entrypoint, when eventually created, should discover and route to:
- `skills/ekolune-bootstrap/SKILL.md`
- `skills/ekolune-public-inquiry-proposal/SKILL.md`
- `skills/ekolune-public-inquiry-proposal/references/prompt-and-provenance.md`
- External, non-copied skills: `jgwill/dotagents:skills/miadi/social-media/miadi-facebook-page-stewardship/SKILL.md`, `.../miadi-facebook-page-publishing/SKILL.md`, and `jgwill/miadi-orchestration-kit:skills/miadi-run/SKILL.md`

## Migration gates
1. Inspect actual owned plugin/app and existing versions before making a new one; preserve its identity rather than creating duplicates.
2. Separate **instructions** from **tool implementations** and interactive views. A skill can ask for a provider version but cannot create it without a working writer.
3. Confirm provider project, service-account scope, Page identity, content visibility, human-approval policy and secrets handling.
4. Ensure draft/revision/approved/published/returned are distinct events with real IDs. Include abstention and trace-unavailable paths.
5. Test with sanitized fixtures: missing source, private material, stale prompt version, unavailable Facebook poll, rejected approval, duplicate publication attempt.
6. Seek explicit creation/installation approval. No user-facing plugin, live Ekolune tool, extension or cron action follows from this draft alone.

## Resource addressing
Use canonical references in internal records: `jgwill/Miadi#809` (proposal), `jgwill/Miadi#808:G02` (input candidate), `miadi-chronicle://<actual-episode>`, `miadi-tracing:<domain>/prompt/<name>@<actual-version>`, `miadi-tracing:<domain>/trace/<actual-id>`. Never publish unresolved addresses as if they were dereferenceable. Public descriptions may use short references with an explanatory legend rather than internal private URLs.
