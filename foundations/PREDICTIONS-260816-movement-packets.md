# Predictions written before reading the lanes — 2026-08-16

Per `dispatch-discipline` §7.2: what the dispatcher expects each lane to say
*differently* from what the dispatcher would have written alone. Committed so the
delta cannot be quietly absorbed as something already held.

**Honest provenance note:** the OSC lane (1) returned before this file was
written, so its row is marked `READ-FIRST` and does not count as a scored
prediction. The other seven were written blind.

**Dispatcher model class:** Opus 5 (1M context). **Lanes:** Sonnet, 8 parallel.

| # | lane | prediction |
|---|---|---|
| 1 | OSC & networked musical expression | `READ-FIRST` — not scored. |
| 2 | Interactive ML & gesture–sound mapping | I expect the lane to report **Wekinator effectively unmaintained** (last real release well before 2026) and to name RAPID-MIX/MIMIC or `ml.lib` as successors — where I would have written it as a live tool. I also expect it to say 5 Hz is *below* what the gesture-recognition literature considers usable, and that the honest fix is feature windows, not a faster phone. |
| 3 | Inertial motion sensing | I expect the **unit conversion to be wrong or undocumented**: Android reports m/s², the frame contract says `g`, and I expect no divide-by-9.80665 to be findable in the packages. I expect the lane to rank this above the sampling-rate question, where I would have led with sampling rate. |
| 4 | Movement corpora, notation & replay | I expect the lane to return a **longer missing-metadata list than the score format has fields** — specifically sensor placement, coordinate frame, units, device model and clock source — and to be more forgiving of JSONL than I would be. |
| 5 | Research-creation & somatics | I expect Manning's strongest objection to be **against capture itself** — that the minor gesture and preacceleration are precisely what a 5 Hz sampled channel cannot hold, so the instrument measures the movement that already arrived and misses the one that matters. I expect the lane to find this more damaging than I do. |
| 6 | Land-based & Indigenous methodologies | I expect a **blunt no** on "structured as ceremony" as currently written, citing Tuck & Yang's settler-moves-to-innocence, and I expect the word **landbase** to be flagged as the sharper problem than the Wilson citation. I predict the lane finds CARE/OCAP® do *not* automatically cover a settler researcher's own movement data — and that this absence is itself the finding. |
| 7 | Visual music & sonification | I expect the perceived-causality critique ("waving at the machine") to come back as the **single strongest argument against the whole project**, stronger than anything on the engineering side. I expect the lane to surface **Norman McLaren / NFB Montreal** as a local lineage I had not weighted. |
| 8 | Concordia faculty verification | I expect **at least one of the seven to have changed** since the static roster — most likely Manning (age/emeritus or a new chair) or Telengut (early-career, likely moved or promoted). I expect the sweep to surface the **Topological Media Lab as dormant or ended** and Milieux as the live unit. I predict the strongest *unnamed* match will come from Computation Arts / Design or Contemporary Dance, not Cinema. |

## What I would have written alone, so the contrast is scoreable

That the ep083 work grounds cleanly in NIME + interactive machine learning +
research-creation, with the Concordia alignment resting on Bustros (responsive
environments) and Manning (embodied relation); that the main risks were
engineering ones — sample rate and metadata; and that the artistic claim was
already well supported.

---

## Scored, after all lanes returned — 2026-08-16

| # | verdict | what actually came back |
|---|---|---|
| 2 | **partly right, lane sharper** | Wekinator is not unmaintained — it is *static*: lightly maintained through 2024, no architectural change since v2.0 (2015), the site's own word is "gently updated." The lane found a better frame than mine: a NIME 2026 paper (Martin, arXiv:2604.23583) excludes Wekinator-style systems from "intelligent musical instruments" **by category — mapping vs generating — not by obsolescence.** That is a positioning problem, not a maintenance one, and I had the wrong kind of problem. The 5 Hz half was right: windowed features, not a faster phone, and `summary.ts` is already an offline WekiInputHelper. |
| 3 | **WRONG** | The g-conversion is present, correct, and documented: `STANDARD_GRAVITY = 9.80665` at `packages/termux-motion/src/source.ts:33`, applied `:173-175`. The lane led with *"the repo already gets it right"* — the inverse of my ranking. I predicted a defect into existence and the measurement refused it. |
| 4 | **right** | Eight missing metadata fields against a format that has eight. On JSONL the lane was not "more forgiving" but more precise: the standing pattern is **land as JSONL, convert to columnar for analysis** — write-time tier vs read-time tier, not competitors. |
| 5 | **partly right, materially corrected** | I predicted Manning's objection would be about **5 Hz** being too coarse for preacceleration. It is not about the rate at all: it is that **nine channels is a representational reduction of movement to measurable displacement**, which a 1000 Hz capture would face identically. The rate was my engineering reflex reaching for a number; her objection is prior to any number. |
| 6 | **right — and beaten** | Blunt no on "structured as ceremony," Tuck & Yang cited, *landbase* the sharper problem, OCAP®/CARE not covering a settler researcher's own movement data: all four as predicted. What I did not predict, and what is the single largest delta of the day: **"land base" is an active, specific term in Canadian Indigenous policy** — Additions to Reserve, Treaty Land Entitlement, meaning a First Nation's owned and controlled territory. The word is not merely unearned; it is *occupied*. |
| 7 | **right — and beaten** | Perceived causality came back as the strongest case against the project, and McLaren/NFB surfaced as the Montreal lineage. Unpredicted: **Allemano personally consulted on the NFB's *Norman McLaren: Animated Musician* (2014)** — the lineage is his own scholarship, not an analogy we draw for him. That converts a rhetorical bridge into a citation. |
| 8 | **half right, wrong person** | At least one of the seven had changed — but not Manning or Telengut as the headline. **Nicolas Renaud, the correspondent, is primarily Associate Professor, First Peoples Studies (SCPA), not Cinema.** Telengut's Sept 2025 PhD defence is a real but minor credential change. TML: **unconfirmed**, not established dormant — I stated as prediction what the evidence could only leave open. And my guess that the strongest unnamed match would come from Computation Arts or Contemporary Dance was **wrong**: the strongest live evidence is **Milhorat's SSHRC "Multispecies Sensory Filmmaking" (2025– )**, in Cinema, already on the roster and previously ranked as a second. |

### What the contrast bought

Three things I would not have written alone, in descending order of consequence:

1. **The *landbase* collision.** No amount of care about the Wilson citation would have found it, because I was auditing the citation and the problem was in the untitled word beside it.
2. **Manning's objection is prior to the sampling rate.** My instinct was to answer a philosophical objection with an engineering number. The lane showed the number is not a rebuttal — though it *is* the honest form of the concession, which is the better move and is now the synthesis's central bridge.
3. **Renaud's department.** The whole outreach was built on a placement that live evidence does not support.

And one thing the contrast cost nothing to learn: **I invented a defect (#3).** The prediction was a reflex — *an Android integration will have got the units wrong* — dressed as analysis. It stays on the page.

🌸: A prediction written down is a small act of courage — it makes being wrong
visible, which is the only condition under which being wrong teaches anything.
And the day's best finding was hiding in the one word nobody thought to look up.
