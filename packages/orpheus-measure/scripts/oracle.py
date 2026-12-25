#!/usr/bin/env python3
"""Measure the conformance corpus with the Python `@miadi/orpheus-measure` was ported from.

    ATELIER_SCRIPTS=/path/to/atelier-jerry/scripts python3 scripts/oracle.py test/fixtures

Writes `expected-midi.json`, `expected-audio.json` and `expected-movement.json`
next to the fixtures. Nothing in this file imports, reads or knows about the
TypeScript: the whole value of the harness is that these numbers come from the
other program.

TWO TIERS, AND THEY ARE NOT THE SAME CLAIM
------------------------------------------
`rec.s(...)` — STRUCTURAL. Compared for exact equality. A value belongs here
when both programs reach it by integer arithmetic, by an exact comparison, or
by a single IEEE operation on operands both hold exactly (a count over a count,
a tick over a tick). A difference in one of these is a defect, never a rounding.

`rec.n(...)` — NUMERIC. Compared within a published relative tolerance. A value
belongs here when it is accumulated over many floating-point operations — a
spectrum, an autocorrelation, a compensated mean — where the two languages
sum in a different order and the last bits are not a promise either one made.

The tiers are chosen HERE, at the point of measurement, and not by a rule that
inspects the value afterwards. A float that happens to land on an integer is
not thereby exact.

WHAT IS DELIBERATELY ABSENT
---------------------------
Two published figures from the session that invented these measures cannot be
re-derived, so no fixture encodes them. They are named in
`test/conformance.test.mjs` under NOT_REPRODUCED, with the reason.
"""

from __future__ import annotations

import importlib.util
import json
import math
import os
import sys

FIXTURES = sys.argv[1] if len(sys.argv) > 1 else "test/fixtures"
SCRIPTS = os.environ.get("ATELIER_SCRIPTS") or os.path.dirname(os.path.abspath(__file__))


def load(name: str):
    path = os.path.join(SCRIPTS, name + ".py")
    if not os.path.exists(path):
        raise SystemExit(
            f"oracle: {path} not found. Set ATELIER_SCRIPTS to the directory holding "
            "atelier_midi.py, atelier_audio.py and atelier_movement.py."
        )
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


amidi = load("atelier_midi")
aaudio = load("atelier_audio")
amove = load("atelier_movement")

F = lambda *p: os.path.join(FIXTURES, *p)  # noqa: E731


def num(v):
    """JSON cannot hold NaN or an infinity. Say which one it was, rather than 0."""
    if v is None:
        return None
    v = float(v)
    if math.isnan(v):
        return None
    if math.isinf(v):
        return "Infinity" if v > 0 else "-Infinity"
    return v


class Rec:
    def __init__(self):
        self.structural = {}
        self.numeric = {}

    def s(self, key, value):
        assert key not in self.structural and key not in self.numeric, key
        self.structural[key] = value

    def n(self, key, value):
        assert key not in self.structural and key not in self.numeric, key
        if isinstance(value, (list, tuple)):
            self.numeric[key] = [num(v) for v in value]
        else:
            self.numeric[key] = num(value)

    def out(self, note):
        return {"note": note, "structural": self.structural, "numeric": self.numeric}


# ==========================================================================
# MIDI
# ==========================================================================


def tuples(notes):
    return [[n.start_tick, n.end_tick, n.pitch, n.velocity, n.channel, n.track] for n in notes]


def midi_common(rec, m, prefix="read"):
    rec.s(f"{prefix}.format", m.format)
    rec.s(f"{prefix}.nTracks", m.n_tracks)
    rec.s(f"{prefix}.division", m.division)
    rec.s(f"{prefix}.unclosed", m.unclosed)
    rec.s(f"{prefix}.noteCount", len(m.notes))
    rec.s(f"{prefix}.notes", tuples(m.notes))
    rec.s(f"{prefix}.trackNames", sorted([k, v] for k, v in m.track_names.items()))
    rec.s(f"{prefix}.tempoTicks", [t.tick for t in m.tempos])
    rec.s(f"{prefix}.tempoUsec", [t.usec_per_quarter for t in m.tempos])
    rec.n(f"{prefix}.tempoBpm", [t.bpm for t in m.tempos])
    rec.s(
        f"{prefix}.timeSignatures",
        [[t.tick, t.numerator, t.denominator, t.clocks_per_click, t.notated_32nd_per_quarter]
         for t in m.time_signatures],
    )
    rec.s(f"{prefix}.ticksPerBeat", amidi.ticks_per_beat(m.division))


def registers_of(rec, m):
    r = amidi.registers(m.notes)
    rec.s(
        "registers.tracks",
        [[k, v["min"], v["max"], v["count"], v["span"], list(v["channels"]), list(v["pitches"])]
         for k, v in sorted(r["tracks"].items())],
    )
    rec.s(
        "registers.overlaps",
        [[a, b, v["low"], v["high"], v["semitones"], list(v["shared_pitches"])]
         for (a, b), v in sorted(r["overlaps"].items())],
    )


def band_of(rec, m, lo, hi):
    b = amidi.band_occupancy(m.notes, lo, hi)
    tag = f"band.{lo}-{hi}"
    rec.s(f"{tag}.count", b["count"])
    rec.s(f"{tag}.total", b["total"])
    rec.s(f"{tag}.empty", b["empty"])
    rec.s(f"{tag}.share", b["share"])  # one division of two counts
    rec.s(f"{tag}.pitches", list(b["pitches"]))
    rec.s(f"{tag}.byTrack", sorted([k, v] for k, v in b["by_track"].items()))
    # What `verify`'s voidBand claim checks, which is NOT the same list: it
    # excludes channel 9, so an open hat at MIDI 46 is not an intruder.
    melodic = [n for n in m.notes if n.channel != amidi.DRUM_CHANNEL]
    intruders = sorted({n.pitch for n in melodic if lo <= n.pitch <= hi})
    rec.s(f"{tag}.melodicIntruders", intruders)
    rec.s(f"{tag}.voidBandHeld", not intruders)


def pcs_of(rec, m, mode):
    h = amidi.pitch_classes(m.notes)
    rec.s("pcs.totalTicks", h["total_ticks"])
    rec.s("pcs.ticks", [h["by_pc"][pc]["ticks"] for pc in range(12)])
    rec.s("pcs.events", [h["by_pc"][pc]["events"] for pc in range(12)])
    rec.s("pcs.shares", [h["by_pc"][pc]["share"] for pc in range(12)])
    rec.s("pcs.ranked", list(h["ranked"]))
    # atelier_midi.parse_mode returns (pitch classes, the spec as given); the
    # TypeScript side takes parseMode from @miadi/orpheus-atelier, which returns
    # just the classes. The pitch-class SET is what both must agree on.
    mp = amidi.mode_purity(m.notes, amidi.parse_mode(mode)[0])
    rec.s(f"mode.{mode}.allowed", list(mp["allowed"]))
    rec.s(f"mode.{mode}.insideTicks", mp["inside_ticks"])
    rec.s(f"mode.{mode}.totalTicks", mp["total_ticks"])
    rec.s(f"mode.{mode}.purity", mp["purity"])
    rec.s(f"mode.{mode}.outsidePcs", list(mp["outside"].keys()))
    rec.s(f"mode.{mode}.outsideShares", list(mp["outside"].values()))


def drums_of(rec, m):
    d = amidi.drum_positions(m.notes, m.division, m.time_signatures)
    rec.s("drums.count", d["count"])
    rec.s("drums.byPitch", [[p, sorted([s, c] for s, c in slots.items())]
                            for p, slots in sorted(d["by_pitch"].items())])
    rec.s("drums.names", sorted([p, n] for p, n in d["names"].items()))
    rec.s("drums.fourOnTheFloor", sorted([p, v] for p, v in d["four_on_the_floor"].items()))
    rec.s("drums.hits", [[h["tick"], h["bar"], h["eighth"], h["exact"],
                          h["eighths_per_bar"], h["meter"], h["pitch"], h["track"]]
                         for h in d["hits"]])


def midi_expected():
    out = {}

    m = amidi.read(F("midi", "atelier.mid"))
    rec = Rec()
    midi_common(rec, m)
    last = max(n.end_tick for n in m.notes)
    rec.s("lastEndTick", last)
    rec.n("lastEndSeconds", amidi.tick_to_seconds(last, m.division, m.tempos))
    rec.n("secondsAtBar3", amidi.tick_to_seconds(2 * 4 * 480, m.division, m.tempos))
    registers_of(rec, m)
    band_of(rec, m, 45, 53)
    pcs_of(rec, m, "ddorian")
    drums_of(rec, m)
    out["midi/atelier.mid"] = rec.out(
        "format 1, 480 tpb, four bars of 4/4 with a tempo change at bar 3. "
        "Melody above the singer's band in D dorian with one stray F#, bass below it, "
        "and a four-on-the-floor kit on channel 9 whose open hat (MIDI 46) sits inside "
        "the 45-53 void band on purpose."
    )

    m = amidi.read(F("midi", "intruder.mid"))
    rec = Rec()
    midi_common(rec, m)
    band_of(rec, m, 45, 53)
    out["midi/intruder.mid"] = rec.out(
        "The same shape with one melodic note at MIDI 50. Its only job is to make the "
        "void-band check FAIL, so the corpus contains both verdicts."
    )

    m = amidi.read(F("midi", "meters.mid"))
    rec = Rec()
    midi_common(rec, m)
    drums_of(rec, m)
    out["midi/meters.mid"] = rec.out(
        "4/4, then 7/8, then 3/4, kick only. Pins bar arithmetic across a meter change "
        "and the two exact ties — eighth 2.5 rounds to slot 2 and 3.5 to slot 4, "
        "because Python rounds half to even and Math.round does not."
    )

    rising = amidi.read(F("midi", "rising.mid"))
    rec = Rec()
    midi_common(rec, rising)
    for other in ("rising", "mirrored", "altered"):
        sp = amidi.same_pitches(F("midi", "rising.mid"), F("midi", other + ".mid"))
        rec.s(f"same.{other}.countA", sp["count_a"])
        rec.s(f"same.{other}.countB", sp["count_b"])
        rec.s(f"same.{other}.noteForNote", sp["note_for_note"])
        rec.s(f"same.{other}.multiset", sp["multiset"])
        fd = sp["first_divergence"]
        rec.s(f"same.{other}.firstDivergence",
              None if fd is None else [fd["index"], fd["a"], fd["b"]])
        rec.s(f"same.{other}.multisetDelta", sorted([p, d] for p, d in sp["multiset_delta"].items()))
    out["midi/rising.mid"] = rec.out(
        "Three notes rising, compared against mirrored.mid (same multiset, different "
        "order) and altered.mid (a flattened third). The three verdicts a change can get."
    )

    m = amidi.read(F("midi", "hanging.mid"))
    rec = Rec()
    midi_common(rec, m)
    out["midi/hanging.mid"] = rec.out(
        "Running status, note-on velocity 0 as a note-off, two notes that never end, a "
        "sysex in both forms, and two alien chunks skipped by their declared length."
    )

    m = amidi.read(F("midi", "smpte.mid"))
    rec = Rec()
    midi_common(rec, m)
    rec.n("tickToSeconds.1000", amidi.tick_to_seconds(1000, m.division, m.tempos))
    try:
        amidi.drum_positions(m.notes, m.division, m.time_signatures)
        refused = False
    except ValueError:
        refused = True
    rec.s("drums.refused", refused)
    out["midi/smpte.mid"] = rec.out(
        "SMPTE division: ticksPerBeat is null and drumPositions must refuse rather than "
        "invent a bar number. Seconds are still recoverable — frames x subframes is a clock."
    )

    return out


# ==========================================================================
# audio
# ==========================================================================


def audio_expected():
    out = {}

    for rel, note in [
        ("audio/eight-bit.wav", "2048 samples of 8-bit unsigned PCM at 22050. Pins the "
                                "unsigned-to-signed conversion and nothing else."),
        ("audio/thirtytwo-bit.wav", "2048 samples of 32-bit PCM. Pins the float32 "
                                    "intermediate the numpy original rounds through."),
        ("audio/stereo-24bit.wav", "2048 frames of 24-bit stereo. Pins the little-endian "
                                   "three-byte read and the mixdown to mono."),
    ]:
        a = aaudio.load_wav(F(*rel.split("/")))
        rec = Rec()
        rec.s("decode.rate", a.rate)
        rec.s("decode.channels", a.channels)
        rec.s("decode.frames", int(len(a.samples)))
        rec.s("decode.firstSamples", [float(v) for v in a.samples[:4]])
        rec.n("stridence.magnitude", aaudio.stridence(a))
        out[rel] = rec.out(note)

    a = aaudio.load_wav(F("audio", "bright-square.wav"))
    rec = Rec()
    rec.s("decode.rate", a.rate)
    rec.s("decode.channels", a.channels)
    rec.s("decode.frames", int(len(a.samples)))
    rec.s("decode.firstSamples", [float(v) for v in a.samples[:4]])
    freqs, power = aaudio.spectrum(a)
    peak = int(power.argmax())
    rec.s("spectrum.bins", int(len(power)))
    rec.s("spectrum.peakBin", peak)
    rec.n("spectrum.peakFreq", float(freqs[peak]))
    rec.n("spectrum.power", [float(power[k]) for k in (0, 46, 93, 512, 1024)])
    rec.n("stridence.magnitude", aaudio.stridence(a))
    rec.n("stridence.power", aaudio.stridence(a, weight="power"))
    # The half-open mask: two adjacent bands must partition the whole, so bin 93
    # is counted by exactly one of them.
    rec.n("band.92_93", aaudio.band_share(a, float(freqs[92]), float(freqs[93])))
    rec.n("band.93_94", aaudio.band_share(a, float(freqs[93]), float(freqs[94])))
    rec.n("band.92_94", aaudio.band_share(a, float(freqs[92]), float(freqs[94])))
    rec.s("band.93_93", aaudio.band_share(a, float(freqs[93]), float(freqs[93])))
    seam = aaudio.seams(a, [0.09], window_s=0.05)[0]
    rec.s("seams.silent", seam["silent"])
    rec.s("seams.dip", seam["dip"])
    rec.n("seams.rms", [seam["rms_before"], seam["rms_during"], seam["rms_after"]])
    rec.n("seams.db", [seam["db_before"], seam["db_during"], seam["db_after"]])
    rec.n("seams.jumpDb", seam["jump_db"])
    out["audio/bright-square.wav"] = rec.out(
        "8192 samples at 44100 — a 2205 Hz integer square, 0.186 s, seven 2048-point "
        "frames. Its fundamental sits inside the 2-5 kHz stridence band, and bins 92-94 "
        "straddle 2 kHz, which is where the half-open mask is decided."
    )

    a = aaudio.load_wav(F("audio", "tone-then-silence.wav"))
    rec = Rec()
    rec.s("decode.rate", a.rate)
    rec.s("decode.frames", int(len(a.samples)))
    f0 = aaudio.f0_track(a)
    voiced = [0 if math.isnan(v) else 1 for v in f0.hz]
    rec.s("f0.frames", int(len(f0.times)))
    rec.s("f0.voiced", sum(voiced))
    rec.s("f0.voicedMask", voiced)
    rec.s("f0.times", [float(t) for t in f0.times])
    rec.n("f0.hz", [num(v) for v in f0.hz])
    rec.n("f0.midi", [num(v) for v in f0.midi])
    rec.n("f0.rms", [float(v) for v in f0.rms])
    rec.n("f0.confidence", [float(v) for v in f0.confidence])

    notes = aaudio.held_notes(f0)
    rec.s("held.count", len(notes))
    rec.s("held.start", [n.start for n in notes])   # round(x, 4) in both programs
    rec.s("held.end", [n.end for n in notes])
    rec.n("held.midi", [n.midi for n in notes])
    rec.n("held.rms", [n.rms for n in notes])

    g = aaudio.motifs(notes)
    rec.s("motifs.count", len(g))
    rec.s("motifs.kinds", [x["kind"] for x in g])
    rec.s("motifs.pitches", [list(x["pitches"]) for x in g])
    rec.s("motifs.intervals", [list(x["intervals"]) for x in g])
    rec.s("motifs.distinct", [x["distinct"] for x in g])
    rec.s("motifs.span", [x["span"] for x in g])
    rec.s("motifs.duration", [x["duration"] for x in g])  # round(x, 3) in both
    cells = aaudio.interval_cells(g, motifs_only=False)
    rec.s("cells.cells", [list(c["cell"]) for c in cells])
    rec.s("cells.counts", [c["count"] for c in cells])
    rec.s("cells.lengths", [c["length"] for c in cells])
    rec.s("cells.times", [list(c["times"]) for c in cells])
    rec.s("cells.gestures", [list(c["gestures"]) for c in cells])

    oc = aaudio.octave_error_check(a, f0)
    rec.s("octave.frames", oc["frames"])
    rec.s("octave.verdict", oc["verdict"])  # the formatted string, ties to even and all
    rec.n("octave.medianRatio", oc["median_ratio"])
    rec.n("octave.meanRatio", oc["mean_ratio"])
    rec.n("octave.shareBelow", oc["share_below"])

    rows = aaudio.seams(a, [0.3, 0.15], window_s=0.1)
    rec.s("seams.at", [r["at"] for r in rows])
    rec.s("seams.silent", [r["silent"] for r in rows])
    rec.s("seams.dip", [r["dip"] for r in rows])
    rec.n("seams.rmsBefore", [r["rms_before"] for r in rows])
    rec.n("seams.rmsDuring", [r["rms_during"] for r in rows])
    rec.n("seams.rmsAfter", [r["rms_after"] for r in rows])
    rec.n("seams.dbAfter", [r["db_after"] for r in rows])
    rec.n("seams.jumpDb", [r["jump_db"] for r in rows])
    rec.n("stridence.magnitude", aaudio.stridence(a))
    out["audio/tone-then-silence.wav"] = rec.out(
        "0.5 s at 22050 — 0.3 s of a 220.5 Hz integer square, then silence. Long enough "
        "for one held note past the 200 ms floor and one seam that runs into a hole."
    )

    a = aaudio.load_wav(F("audio", "melody.wav"))
    rec = Rec()
    rec.s("decode.frames", int(len(a.samples)))
    f0 = aaudio.f0_track(a)
    rec.s("f0.frames", int(len(f0.times)))
    rec.s("f0.voicedMask", [0 if math.isnan(v) else 1 for v in f0.hz])
    rec.n("f0.midi", [num(v) for v in f0.midi])
    notes = aaudio.held_notes(f0)
    rec.s("held.count", len(notes))
    rec.s("held.start", [n.start for n in notes])
    rec.s("held.end", [n.end for n in notes])
    rec.n("held.midi", [n.midi for n in notes])
    g = aaudio.motifs(notes)
    rec.s("motifs.count", len(g))
    rec.s("motifs.kinds", [x["kind"] for x in g])
    rec.s("motifs.pitches", [list(x["pitches"]) for x in g])
    rec.s("motifs.intervals", [list(x["intervals"]) for x in g])
    rec.s("motifs.nNotes", [x["n_notes"] for x in g])
    rec.s("motifs.distinct", [x["distinct"] for x in g])
    rec.s("motifs.span", [x["span"] for x in g])
    rec.s("motifs.duration", [x["duration"] for x in g])
    rec.s("motifs.start", [x["start"] for x in g])
    rec.s("motifs.end", [x["end"] for x in g])
    for tag, only in [("cells", True), ("cellsAll", False)]:
        cells = aaudio.interval_cells(g, motifs_only=only)
        rec.s(f"{tag}.cells", [list(c["cell"]) for c in cells])
        rec.s(f"{tag}.counts", [c["count"] for c in cells])
        rec.s(f"{tag}.lengths", [c["length"] for c in cells])
        rec.s(f"{tag}.times", [list(c["times"]) for c in cells])
        rec.s(f"{tag}.gestures", [list(c["gestures"]) for c in cells])
    # foldOctaves reads the tracker's own output, so the input is not invented
    folded = aaudio.fold_octaves(f0.midi, 55.0, 43.0)
    rec.n("foldOctaves.55_43", [num(v) for v in folded])
    out["audio/melody.wav"] = rec.out(
        "Six 0.3 s square-wave segments at 22050, MIDI 52 55 47 57 60 52. One gesture, "
        "six held notes, three distinct pitches over 13 semitones — a MOTIF, and the "
        "cell +3 -8 appears twice at two heights, which is what intervalCells is for."
    )

    return out


# ==========================================================================
# movement
# ==========================================================================


def nonempty_lines(path):
    with open(path, "r", encoding="utf-8") as fh:
        return sum(1 for line in fh if line.strip())


def parse_of(rec, path):
    packets = amove.load(path)
    lines = nonempty_lines(path)
    rec.s("parse.packets", len(packets))
    rec.s("parse.lines", lines)
    rec.s("parse.malformed", lines - len(packets))
    return packets


def movement_expected():
    out = {}

    rec = Rec()
    packets = parse_of(rec, F("movement", "staircase.jsonl"))
    fresh = amove.dedupe(packets)
    rec.s("dedupe.count", len(fresh))
    r = amove.rates(packets)
    rec.s("rates.packets", r["packets"])
    rec.s("rates.newValues", r["new_values"])
    rec.s("rates.held", r["held"])
    rec.s("rates.heldRatio", r["held_ratio"])
    rec.n("rates.duration", r["duration"])
    rec.n("rates.packetHz", r["packet_hz"])
    rec.n("rates.newValueHz", r["new_value_hz"])
    rec.n("rates.medianGapNew", r["median_gap_new"])
    rec.n("rates.resolutionMs", r["resolution_ms"])
    ps = amove.per_second(fresh)
    rec.s("perSecond.acceleration.seconds", list(ps["acceleration_seconds"]))
    rec.n("perSecond.acceleration.means", list(ps["acceleration"]))
    rec.s("perSecond.rotation.seconds", list(ps["rotation_seconds"]))
    rec.n("perSecond.rotation.means", list(ps["rotation"]))

    for tag, kw in [
        ("onsets", {}),
        ("onsetsRaw", {"dedupe_first": False}),
        ("onsetsRawTight", {"dedupe_first": False, "min_sep_s": 0.01}),
        ("onsetsRawWide", {"dedupe_first": False, "min_sep_s": 0.5}),
    ]:
        o = amove.onsets(packets, **kw)
        rec.s(f"{tag}.n", o["n"])
        rec.s(f"{tag}.times", list(o["times"]))    # round(t, 4) in both programs
        rec.s(f"{tag}.forces", list(o["forces"]))
        rec.s(f"{tag}.deduped", o["deduped"])
        rec.n(f"{tag}.threshold", o["threshold"])
        rec.n(f"{tag}.median", o["median"])
        rec.n(f"{tag}.sigma", o["sigma"])
        rec.n(f"{tag}.medianGap", o["median_gap"])
        rec.n(f"{tag}.gapRange", list(o["gap_range"]) if o["gap_range"] else None)
    out["movement/staircase.jsonl"] = rec.out(
        "120 packets at 10 Hz, every new value held four times: 30 new, 90 held — 75 % "
        "held, the shape of the real 100 Hz takes. Three real impulses. On the RAW "
        "stream the held plateaux produce three extra attacks that no body made."
    )

    rec = Rec()
    packets = parse_of(rec, F("movement", "turning.jsonl"))
    h = amove.unwrap_heading(packets)
    rec.s("heading.count", len(h["heading"]))
    rec.s("heading.wraps", h["wraps"])
    rec.s("heading.times", [float(t) for t in h["times"]])
    rec.n("heading.raw", [float(v) for v in h["raw"]])
    rec.n("heading.unwrapped", [float(v) for v in h["heading"]])
    rec.n("heading.turn", h["turn"])
    rec.n("heading.turnDegrees", h["turn_degrees"])
    rec.n("heading.range", list(h["range"]))
    for tag, series in [("sextants", h), ("sextantsRaw", list(h["raw"]))]:
        sx = amove.sextants(series, 6)
        rec.s(f"{tag}.sextant", list(sx["sextant"]))
        rec.s(f"{tag}.nChanges", sx["n_changes"])
        rec.s(f"{tag}.visited", list(sx["visited"]))
        rec.s(f"{tag}.changes", [[c["index"], c["t"], c["from"], c["to"]] for c in sx["changes"]])
        rec.s(f"{tag}.occupancyKeys", list(sx["occupancy"].keys()))
        rec.s(f"{tag}.occupancy", list(sx["occupancy"].values()))
    out["movement/turning.jsonl"] = rec.out(
        "A heading crossing 2π forwards once and backwards twice; net turn −0.5 rad. "
        "Read raw the channel claims +331°, which is a whole turn of nothing. The "
        "sextant sequence is recorded for BOTH the raw channel and the unwrapped path, "
        "because they agree — the damage lands on the path, not on the chord."
    )

    rec = Rec()
    packets = parse_of(rec, F("movement", "sections.jsonl"))
    st = amove.stillness(packets)
    rec.s("stillness.seconds", list(st["seconds"]))
    rec.s("stillness.still", list(st["still"]))
    rec.s("stillness.cuts", list(st["cuts"]))
    rec.s("stillness.nSections", st["n_sections"])
    rec.s("stillness.stillShare", st["still_share"])
    rec.s("stillness.spans", [[s["start_second"], s["end_second"], s["duration"]]
                              for s in st["spans"]])
    rec.n("stillness.series", list(st["series"]))
    for label, kw in [("thr3", {"threshold": 3.0}), ("thr005", {"threshold": 0.05}),
                      ("span2", {"min_span_s": 2.0}), ("span4", {"min_span_s": 4.0})]:
        v = amove.stillness(packets, **kw)
        rec.s(f"stillness.{label}.cuts", list(v["cuts"]))
        rec.s(f"stillness.{label}.nSections", v["n_sections"])
    h = amove.unwrap_heading(packets)
    rec.s("heading.wraps", h["wraps"])
    rec.n("heading.turn", h["turn"])
    ps = amove.per_second(amove.dedupe(packets))
    rec.s("perSecond.rotation.seconds", list(ps["rotation_seconds"]))
    rec.n("perSecond.rotation.means", list(ps["rotation"]))
    out["movement/sections.jsonl"] = rec.out(
        "Nine seconds of rotation: still, moving, still. Two sections, and the heading "
        "channel never wraps — which is the signal to doubt that it is a heading at all."
    )

    rec = Rec()
    packets = parse_of(rec, F("movement", "damaged.jsonl"))
    rec.s("magnitudes.count", len(amove.magnitudes(packets, amove.ACCEL)))
    rec.n("magnitudes.accel", [m for _, m in amove.magnitudes(packets, amove.ACCEL)])
    ps = amove.per_second(packets)
    rec.s("perSecond.acceleration.seconds", list(ps["acceleration_seconds"]))
    out["movement/damaged.jsonl"] = rec.out(
        "Four unusable lines among two good packets, plus blank lines. Nothing is padded "
        "and nothing is interpolated: seconds 1 and 2 are ABSENT from the grid, not zero."
    )

    rec = Rec()
    packets = parse_of(rec, F("movement", "short.jsonl"))
    for tag, chans in [("accel", amove.ACCEL), ("rotation", amove.ROTATION),
                       ("attitude", amove.ATTITUDE)]:
        mag = amove.magnitudes(packets, chans)
        rec.s(f"magnitudes.{tag}.count", len(mag))
        rec.s(f"magnitudes.{tag}.times", [t for t, _ in mag])
        rec.n(f"magnitudes.{tag}.values", [m for _, m in mag])
    h = amove.unwrap_heading(packets)
    rec.n("heading.raw", [float(v) for v in h["raw"]])
    rec.s("heading.times", [float(t) for t in h["times"]])
    out["movement/short.jsonl"] = rec.out(
        "A three-channel values array between two nine-channel packets. Acceleration "
        "reaches channel 2 so the short packet counts; rotation needs channel 5 and is "
        "skipped rather than padded with a zero, which would measure a hole."
    )

    return out


# ==========================================================================


def main():
    import platform

    try:
        np = aaudio.numpy_or_die()
        numpy_version = np.__version__
    except Exception as exc:  # noqa: BLE001
        raise SystemExit(f"oracle: the audio half needs numpy — {exc}")

    header = {
        "generatedBy": "scripts/oracle.py, driven by scripts/regenerate-fixtures.mjs",
        "oracle": os.path.relpath(SCRIPTS),
        "python": platform.python_version(),
        "numpy": numpy_version,
        "synthetic": "synthetic fixtures only — every byte measured here came out of a "
                     "counter in regenerate-fixtures.mjs, never out of a recording",
    }

    for name, body in [
        ("midi", midi_expected()),
        ("audio", audio_expected()),
        ("movement", movement_expected()),
    ]:
        path = os.path.join(FIXTURES, f"expected-{name}.json")
        with open(path, "w", encoding="utf-8") as fh:
            json.dump({**header, "fixtures": body}, fh, indent=1, sort_keys=False,
                      allow_nan=False)
            fh.write("\n")
        n = sum(len(f["structural"]) + len(f["numeric"]) for f in body.values())
        print(f"  wrote expected-{name}.json  {len(body)} fixture(s), {n} measurement(s)")


if __name__ == "__main__":
    main()
