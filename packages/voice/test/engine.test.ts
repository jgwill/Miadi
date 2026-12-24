// Which voice speaks (jgwill/Miadi#1410). The real tts-generate.py runs, with stand-ins for
// edge_tts, piper and ffmpeg that write down what they were asked. No network and no model.
// Run: cd packages/voice && npm test
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = mkdtempSync(join(tmpdir(), "miadi-voice-engine."));
after(() => rmSync(base, { recursive: true, force: true }));

const modules = join(base, "modules");
const bin = join(base, "bin");
mkdirSync(modules);
mkdirSync(bin);
writeFileSync(join(modules, "edge_tts.py"), `import os
class Communicate:
    def __init__(self, text, voice): self.voice = voice
    async def save(self, path):
        open(os.environ["CALLS"], "a").write("edge " + self.voice + "\\n")
        if os.environ.get("EDGE_REFUSES"): raise RuntimeError("403")
        open(path, "w").write("edge")
`);
writeFileSync(join(modules, "piper.py"), `import os
class PiperVoice:
    @classmethod
    def load(cls, path):
        name = os.path.basename(path)[:-len(".onnx")]
        open(os.environ["CALLS"], "a").write("piper " + name + "\\n")
        if os.environ.get("PIPER_ABSENT"): raise RuntimeError("no model")
        return cls()
    def synthesize_wav(self, text, wav):
        wav.setnchannels(1); wav.setsampwidth(2); wav.setframerate(22050); wav.writeframes(b"\\0\\0")
`);
writeFileSync(join(bin, "ffmpeg"), '#!/bin/sh\nfor out; do :; done\necho piper > "$out"\n');
chmodSync(join(bin, "ffmpeg"), 0o755);

let runs = 0;
function speak(args: string[], env: Record<string, string> = {}) {
  const root = join(base, `run${++runs}`);
  mkdirSync(root);
  const calls = join(root, "calls");
  const run = spawnSync("python3", [join(process.cwd(), "scripts/tts-generate.py"), "--text", "hello", ...args], {
    cwd: root,
    encoding: "utf8",
    env: {
      ...process.env, PYTHONPATH: modules, PATH: `${bin}:${process.env.PATH}`, CALLS: calls,
      ASSEMBLY_VOICE_ROOT: root, ASSEMBLY_VOICE_AUDIO_DIR: "audio", ASSEMBLY_VOICE_MESSAGES_FILE: "messages.json", ...env,
    },
  });
  const entry = run.status === 0 ? JSON.parse(readFileSync(join(root, "messages.json"), "utf8")).messages.at(-1) : null;
  return {
    status: run.status,
    stderr: run.stderr,
    voice: entry?.voice,
    sound: entry ? readFileSync(join(root, entry.audio_file), "utf8").trim() : null,
    calls: existsSync(calls) ? readFileSync(calls, "utf8").trim().split("\n") : [],
  };
}

test("Mia speaks on the host with her own voice, and Edge-TTS is not asked", () => {
  const en = speak(["--persona", "mia"]);
  assert.equal(en.voice, "piper:en_US-amy-medium", en.stderr);
  assert.equal(en.sound, "piper");
  assert.deepEqual(en.calls, ["piper en_US-amy-medium"]);
  const fr = speak(["--persona", "mia", "--lang", "fr"]);
  assert.deepEqual([fr.voice, fr.calls], ["piper:fr_FR-siwis-medium", ["piper fr_FR-siwis-medium"]]);
});

test("Orpheus speaks with the voice the map gives it", () => {
  const orpheus = speak(["--persona", "orpheus"]);
  assert.deepEqual([orpheus.voice, orpheus.sound, orpheus.calls], ["en-US-BrianNeural", "edge", ["edge en-US-BrianNeural"]], orpheus.stderr);
});

test("a refusal by Edge-TTS is spoken by Piper, and the entry names the voice that spoke", () => {
  const orpheus = speak(["--persona", "orpheus"], { EDGE_REFUSES: "1" });
  assert.deepEqual([orpheus.voice, orpheus.sound], ["piper:en_US-amy-medium", "piper"], orpheus.stderr);
  assert.deepEqual(orpheus.calls, ["edge en-US-BrianNeural", "piper en_US-amy-medium"]);
});

test("a host with no local voice speaks for Mia through Edge-TTS", () => {
  const mia = speak(["--persona", "mia"], { PIPER_ABSENT: "1" });
  assert.deepEqual([mia.voice, mia.sound, mia.calls], ["en-US-EmmaNeural", "edge", ["piper en_US-amy-medium", "edge en-US-EmmaNeural"]], mia.stderr);
});

test("with neither engine the run fails, and no entry is written", () => {
  const none = speak(["--persona", "orpheus"], { EDGE_REFUSES: "1", PIPER_ABSENT: "1" });
  assert.notEqual(none.status, 0);
  assert.match(none.stderr, /piper fallback failed/);
});
