#!/usr/bin/env python3
"""Generate an Assembly Voice TTS message and append it to messages.json."""

import argparse
import asyncio
import json
import os
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parents[2]
APP_ROOT = Path(os.environ.get("ASSEMBLY_VOICE_ROOT", os.getcwd()))
AUDIO_DIR = APP_ROOT / os.environ.get("ASSEMBLY_VOICE_AUDIO_DIR", "audio")
MESSAGES_FILE = APP_ROOT / os.environ.get("ASSEMBLY_VOICE_MESSAGES_FILE", "messages.json")

PERSONA_TO_LANG = {
    "aureon": "fr",
    "salix": "fr",
    "nyro": "en",
    "jamai": "en",
    "synth": "en",
    "jerry": "en",
    # Miadi-native extensions (keep in sync with src/voice-map.ts)
    "ava": "en",
    "tushell": "en",
    "mia": "en",
    "miette": "en",
    "orpheus": "en",
    # Steering voices — triage must be audibly distinct from conversation.
    "mino": "en",
    "atlas": "en",
}

PERSONA_TO_VOICE = {
    "aureon": "fr-FR-DeniseNeural",
    "salix": "fr-FR-HenriNeural",
    "nyro": "en-US-AriaNeural",
    "jamai": "en-US-AndrewNeural",
    "synth": "en-US-GuyNeural",
    "jerry": "en-US-GuyNeural",
    # Miadi-native extensions (keep in sync with src/voice-map.ts)
    "ava": "en-US-AvaNeural",
    "tushell": "en-GB-RyanNeural",
    "mia": "en-US-EmmaNeural",
    "miette": "en-US-JennyNeural",
    "orpheus": "en-US-BrianNeural",
    # Steering voices — triage must be audibly distinct from conversation.
    "mino": "en-CA-LiamNeural",
    "atlas": "en-US-ChristopherNeural",
}

DEFAULT_VOICES = {
    "fr": "fr-FR-DeniseNeural",
    "en": "en-US-AriaNeural",
}


# Local fallback engine: Piper (piper-tts), one voice per language. The models live
# in MIADI_PIPER_VOICES_DIR, fetched with `python3 -m piper.download_voices <name>`.
PIPER_VOICES_DIR = Path(os.environ.get("MIADI_PIPER_VOICES_DIR", str(Path.home() / ".local/share/piper-voices")))
PIPER_VOICE_BY_LANG = {
    "en": "en_US-amy-medium",
    "fr": "fr_FR-siwis-medium",
}


def render_with_piper(text: str, lang: str, out_path: Path) -> str:
    """Render text to out_path (mp3) with Piper and ffmpeg. Returns the voice used."""
    import shutil
    import subprocess
    import tempfile
    import wave

    from piper import PiperVoice

    name = PIPER_VOICE_BY_LANG.get(lang, PIPER_VOICE_BY_LANG["en"])
    model = PiperVoice.load(str(PIPER_VOICES_DIR / f"{name}.onnx"))
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg not found")
    with tempfile.TemporaryDirectory() as tmp:
        wav_path = Path(tmp) / "speech.wav"
        with wave.open(str(wav_path), "wb") as wav_file:
            model.synthesize_wav(text, wav_file)
        subprocess.run(
            [ffmpeg, "-loglevel", "error", "-y", "-i", str(wav_path), "-codec:a", "libmp3lame", "-q:a", "4", str(out_path)],
            check=True,
        )
    return f"piper:{name}"


def parse_args():
    parser = argparse.ArgumentParser(description="Generate Assembly Voice TTS via Edge-TTS.")
    parser.add_argument("--text", required=True, help="Text to speak")
    parser.add_argument("--lang", choices=["fr", "en"], help="Language")
    parser.add_argument("--persona", choices=sorted(PERSONA_TO_LANG), help="Persona tag")
    parser.add_argument("--source", default="tts", help="Message source")
    parser.add_argument("--project-path", help="Project path related to this message")
    return parser.parse_args()


def read_manifest():
    if not MESSAGES_FILE.exists():
        return {"messages": []}
    try:
        return json.loads(MESSAGES_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {"messages": []}


def write_manifest(manifest):
    MESSAGES_FILE.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


async def amain() -> int:
    args = parse_args()
    lang = args.lang or (PERSONA_TO_LANG[args.persona] if args.persona else "fr")
    persona = args.persona or ("aureon" if lang == "fr" else "nyro")
    voice = PERSONA_TO_VOICE.get(persona) or DEFAULT_VOICES.get(lang)

    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    now = datetime.now(timezone.utc)
    filename = f"{now.strftime('%Y%m%d_%H%M%S')}_{lang}.mp3"
    out_path = AUDIO_DIR / filename

    try:
        communicate = edge_tts.Communicate(args.text, voice)
        await communicate.save(out_path)
    except Exception as edge_error:
        # Edge-TTS is refused at times by the speech service itself (HTTP 403 since
        # 2026-10-10, rany2/edge-tts#490). Render locally with Piper instead, still
        # free and keyless. The original error is raised when Piper cannot run.
        try:
            voice = render_with_piper(args.text, lang, out_path)
        except Exception as piper_error:
            print(f"piper fallback failed: {type(piper_error).__name__}: {piper_error}", file=sys.stderr)
            raise edge_error
        print(f"WARN edge-tts failed ({type(edge_error).__name__}); rendered locally with {voice}", file=sys.stderr)

    manifest = read_manifest()
    entry = {
        "id": str(uuid.uuid4()),
        "timestamp": now.isoformat().replace("+00:00", "Z"),
        "text": args.text,
        "lang": lang,
        "persona": persona,
        "audio_file": f"{AUDIO_DIR.name}/{filename}",
        "pwd": os.getcwd(),
        "listened": False,
        "source": args.source,
    }
    if args.project_path:
        entry["project_path"] = args.project_path

    manifest.setdefault("messages", []).append(entry)
    write_manifest(manifest)

    print(f"OK  id={entry['id']}")
    print(f"    persona={persona}  lang={lang}  voice={voice}")
    print(f"    audio={out_path}  bytes={out_path.stat().st_size}")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(amain()))
