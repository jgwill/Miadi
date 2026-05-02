# Whispering Inquiry Artifacts

Issue: jgwill/Miadi#288

These files preserve the initial QMD contrast for the Miadi wiki upgrade around Hermes Navigator, `miadi-agent`, and workstation context discovery.

## Baseline query

```bash
scripts/whispering_inquiry.sh query "Hermes Navigator daemon fused workstation state desktop observer context"
```

Saved output:

- `260502-initial-hermes-navigator-daemon-fused-workstation-state.query.md`

Initial result pattern: QMD found general Hermes/OpenClaw/runtime material and an empty Hermes-agent wiki home, but did not surface focused Hermes Navigator, `hnavig`, desktop observer, Environment Context Fabric, or `UniverseContextState` guidance.

## Semantic variants

The first attempt to run three `query` variants in parallel failed on the remote QMD host because the local llama context could not allocate VRAM for simultaneous query expansion. To keep the contrast reproducible without overloading the model, the variants were rerun as lighter `search` or `vsearch` calls.

```bash
QMD_LIMIT=6 scripts/whispering_inquiry.sh search "miadi-agent runtime Hermes Navigator workstation context daemon desktop observer"
QMD_LIMIT=6 scripts/whispering_inquiry.sh search "UniverseContextState operational universe terminal focus approval observer mode"
QMD_LIMIT=6 scripts/whispering_inquiry.sh search "hnavig Environment Context Fabric desktop observer scene resume daemon"
QMD_LIMIT=6 scripts/whispering_inquiry.sh vsearch "Hermes Navigator desktop observer daemon workstation state hnavig Environment Context Fabric"
```

Saved outputs:

- `260502-initial-miadi-agent-runtime-hermes-navigator.search.md`
- `260502-initial-universe-context-state-observer-mode.search.md`
- `260502-initial-hnavig-ecf-scene-resume.search.md`
- `260502-initial-hermes-navigator-ecf-desktop-observer.vsearch.md`

The three lexical searches returned no results. The vector search found nearby A2A and Hermes runtime material, but still missed the direct Navigator/desktop observer surface.

## After wiki rebuild

After pushing the Miadi wiki upgrade and rebuilding `wikis-md` on `mia@eury`, the original query shifted from weak adjacent material to the intended wiki pages:

```bash
scripts/whispering_inquiry.sh query "Hermes Navigator daemon fused workstation state desktop observer context"
```

Saved output:

- `260502-after-wiki-hermes-navigator-daemon-fused-workstation-state.query.md`

The top hit became `qmd://wikis-md/miadi/hermes-navigator.md` with a 93% score. Related hits included `Universe Context State`, `Miadi Rispecs and Context Layer`, `Operational and Interpretive Universes`, `Multiverse Context Layer`, and `Miadi-Agent Runtime`.

The semantic variant outputs after rebuild are:

- `260502-after-wiki-miadi-agent-runtime-hermes-navigator.search.md`
- `260502-after-wiki-universe-context-state-observer-mode.search.md`
- `260502-after-wiki-hnavig-ecf-scene-resume.search.md`

Those searches now resolve to the new wiki pages instead of returning no results.

## After wiki link correction

The wiki was corrected again to use GitHub wiki internal links in the form:

```markdown
[[Page-Slug|Display Text]]
```

That replaced broken repository-style links such as `[A2A and IA2A Runtime Handoff](A2A-and-IA2A-Runtime-Handoff.md)`.

After pushing wiki commit `99ce392` and rebuilding `wikis-md` on `mia@eury`, the baseline query still resolves to the intended Hermes Navigator orientation page:

- `260502-after-wiki-link-fix-hermes-navigator-daemon-fused-workstation-state.query.md`

`qmd get` also confirms the refreshed indexed pages contain corrected wiki links, for example `[[A2A-and-IA2A-Runtime-Handoff|A2A and IA2A Runtime Handoff]]`.

## Source material distilled

- `/usr/local/src/mightyeagle/rispecs/hermes-navigator/deep-dive-review/`
- `/usr/local/src/mightyeagle/rispecs/miadi-code/miadi-agent/`
- `/usr/local/src/ironsilk/rispecs/hermes-navigator/`
- `/usr/local/src/ironsilk/runtime/hermes-navigator/README.md`
- `/usr/local/src/ironsilk/docs/architecture/kubuntu-environment-context-orchestrator-prototype.md`
- `/workspace/repos/miadisabelle/mia-qmd/rispecs/`

The wiki upgrade intentionally promotes compact orientation, not raw spec dumps.
