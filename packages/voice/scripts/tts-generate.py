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
    # Steering voices — triage must be audibly distinct from conversation.
    "mino": "en-CA-LiamNeural",
    "atlas": "en-US-ChristopherNeural",
}

DEFAULT_VOICES = {
    "fr": "fr-FR-DeniseNeural",
    "en": "en-US-AriaNeural",
}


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

    communicate = edge_tts.Communicate(args.text, voice)
    await communicate.save(out_path)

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
