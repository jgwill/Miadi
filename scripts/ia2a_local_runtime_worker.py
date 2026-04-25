#!/usr/bin/env python3
"""
Minimal IA2A local runtime worker.

Purpose:
- poll the local IA2A inbox
- process queued messages with the bootstrap runtime helper
- let another army prove task_request -> ack -> task_result quickly

Example:
  PYTHONPATH=. python scripts/ia2a_local_runtime_worker.py --once \
    --army-id iris-army-alpha --agent-id iris-receiver-01
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


def http_json(method: str, url: str, payload: dict | None = None) -> dict:
    data = None
    headers = {"Content-Type": "application/json"}
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
    request = Request(url, data=data, headers=headers, method=method)
    try:
        with urlopen(request, timeout=30) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace") if hasattr(exc, "read") else ""
        raise RuntimeError(f"HTTP {exc.code} for {method} {url}: {body}") from exc
    except URLError as exc:
        raise RuntimeError(f"Network error for {method} {url}: {exc.reason}") from exc
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"Invalid JSON from {method} {url}") from exc


def process_once(base_url: str, army_id: str, agent_id: str, inbox: str) -> dict:
    query = urlencode({"armyId": army_id, "agentId": agent_id, "inbox": inbox})
    queued = http_json("GET", f"{base_url.rstrip('/')}/api/ia2a/messages?{query}")
    processed = []
    for message in queued.get("messages", []):
        result = http_json(
            "POST",
            f"{base_url.rstrip('/')}/api/ia2a/process",
            {
                "message_id": message["message_id"],
                "from_army_id": army_id,
                "from_agent_id": agent_id,
            },
        )
        processed.append(result)
    return {"queued": len(queued.get("messages", [])), "processed": processed}


def main() -> None:
    parser = argparse.ArgumentParser(description="Process local IA2A inbox messages")
    parser.add_argument("--base-url", default="http://localhost:8000")
    parser.add_argument("--army-id", required=True)
    parser.add_argument("--agent-id", required=True)
    parser.add_argument("--inbox", default="default")
    parser.add_argument("--interval", type=float, default=2.0)
    parser.add_argument("--once", action="store_true")
    args = parser.parse_args()

    if args.once:
        try:
            print(json.dumps(process_once(args.base_url, args.army_id, args.agent_id, args.inbox), indent=2))
            return
        except RuntimeError as exc:
            print(str(exc), file=sys.stderr)
            raise SystemExit(1) from exc

    while True:
        try:
            result = process_once(args.base_url, args.army_id, args.agent_id, args.inbox)
            if result["queued"]:
                print(json.dumps(result, indent=2))
        except RuntimeError as exc:
            print(str(exc), file=sys.stderr)
        time.sleep(args.interval)


if __name__ == "__main__":
    main()
