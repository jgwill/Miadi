#!/usr/bin/env python3
"""
Replay helper for narrative clustering simulation.

Usage examples:
  python scripts/narrative_clustering_replay.py --sample-glob "samples/issues/*.json"
  python scripts/narrative_clustering_replay.py --sample-glob "samples/issues/*.json" --endpoint "http://localhost:8000/api/narrative-bridge/clustering/simulate"
"""

from __future__ import annotations

import argparse
import glob
import json
import os
from pathlib import Path
import sys
from typing import Any, Dict, List, Tuple
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

REPO_ROOT = Path(__file__).resolve().parents[1]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from miadi_py.narrative_clustering import build_bucket, detect_gpu_capabilities, normalize_event


def load_sample_events(sample_glob: str, limit: int) -> List[Tuple[str, Dict[str, Any]]]:
    """Load sample files and return `(filename, event_dict)` tuples."""
    files = sorted(glob.glob(sample_glob, recursive=True))
    if limit > 0:
        files = files[:limit]
    events: List[Tuple[str, Dict[str, Any]]] = []
    for filename in files:
        try:
            with open(filename, "r", encoding="utf-8") as file:
                events.append((filename, json.load(file)))
        except json.JSONDecodeError as error:
            raise RuntimeError(
                f"Invalid JSON in sample file '{filename}' at line {error.lineno}, "
                f"column {error.colno}: {error.msg}. Check JSON syntax or validate with a JSON linter."
            ) from error
    return events


def resolve_profile_glob(profile: str) -> str:
    """
    Resolve built-in replay profiles to a glob pattern.
    """
    normalized = (profile or "sample-issues").strip().lower()
    if normalized == "github-webhook":
        return str(REPO_ROOT / "**" / "webhook-replay-fixtures" / "*.json")
    if normalized == "sample-issues":
        return str(REPO_ROOT / "samples" / "*.json")
    return str(REPO_ROOT / "samples" / "*.json")


def run_local(events: List[Tuple[str, Dict[str, Any]]], use_gpu: bool, preferred_device: str | None) -> Dict[str, Any]:
    results = []
    for archive_path, event in events:
        normalized = normalize_event(event, archive_path=archive_path)
        bucket = build_bucket(normalized, use_gpu=use_gpu, preferred_device=preferred_device)
        results.append({"normalized_event": normalized, "bucket": bucket})
    return {
        "mode": "local",
        "processed": len(results),
        "gpu_runtime": detect_gpu_capabilities(preferred_device),
        "results": results,
    }


def post_endpoint(endpoint: str, token: str, events: List[Tuple[str, Dict[str, Any]]], use_gpu: bool, preferred_device: str | None) -> Dict[str, Any]:
    body = {
        "events": [event for _, event in events],
        "use_gpu": use_gpu,
        "preferred_device": preferred_device,
        "persist": False,
    }
    payload = json.dumps(body).encode("utf-8")
    request = Request(
        endpoint,
        data=payload,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
        },
    )
    try:
        with urlopen(request) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        raise RuntimeError(f"Endpoint returned HTTP {error.code}: {error.read().decode('utf-8')}") from error
    except URLError as error:
        raise RuntimeError(f"Failed to reach endpoint: {error}") from error


def main() -> None:
    parser = argparse.ArgumentParser(description="Replay webhook samples through narrative clustering simulation.")
    parser.add_argument(
        "--profile",
        choices=["github-webhook", "sample-issues"],
        default="github-webhook",
        help="Replay profile to choose default fixture source.",
    )
    parser.add_argument("--sample-glob", default="", help="Optional explicit glob for sample event files.")
    parser.add_argument("--limit", type=int, default=5, help="Max number of samples to replay.")
    parser.add_argument("--use-gpu", action="store_true", help="Request GPU semantic simulation path.")
    parser.add_argument(
        "--preferred-device",
        choices=["cpu", "cuda", "mps"],
        default=None,
        help="Preferred simulation device: cpu (always available), cuda (NVIDIA), mps (Apple Metal).",
    )
    parser.add_argument("--endpoint", default="", help="Optional API endpoint for remote simulation.")
    parser.add_argument("--token", default=os.getenv("ITERAX_TOKEN_WRITER", ""), help="Bearer token for endpoint mode.")
    parser.add_argument("--output", default="", help="Optional output JSON file path.")
    args = parser.parse_args()

    selected_glob = args.sample_glob or resolve_profile_glob(args.profile)
    events = load_sample_events(selected_glob, args.limit)
    if not events:
        raise SystemExit(f"No events found for glob: {selected_glob}")

    if args.endpoint:
        if not args.token:
            raise SystemExit(
                "--token argument or ITERAX_TOKEN_WRITER environment variable is required "
                "when --endpoint is provided."
            )
        result = post_endpoint(args.endpoint, args.token, events, args.use_gpu, args.preferred_device)
    else:
        result = run_local(events, args.use_gpu, args.preferred_device)

    print(f"Mode: {result.get('mode', 'endpoint')}")
    print(f"Processed: {result.get('processed', 0)}")
    gpu_runtime = result.get("gpu_runtime", {})
    print(f"GPU selected device: {gpu_runtime.get('selected_device', 'unknown')}")

    results = result.get("results", [])
    for idx, entry in enumerate(results[:5], start=1):
        bucket = entry.get("bucket", {})
        normalized = entry.get("normalized_event", {})
        print(
            f"{idx}. event_id={normalized.get('event_id')} bucket_id={bucket.get('bucket_id')} "
            f"review={bucket.get('review_authority', {}).get('review_state')}"
        )

    if args.output:
        output_path = Path(args.output)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(json.dumps(result, indent=2), encoding="utf-8")
        print(f"Wrote output: {output_path}")


if __name__ == "__main__":
    main()
