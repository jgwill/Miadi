#!/usr/bin/env python3
from __future__ import annotations

from datetime import datetime, timezone
import json
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

BASE = "http://127.0.0.1:8040"
ROOT_ID = "chronicle:miadi-chronicle"
RUN_ID = "ep040-consensus-20260723"
RECEIPT = Path("/srv/miadi/episodes/miadi-chronicle/2026-06-08-episode-040-portal-knowledge-branch-map/branches/040--conduction-orchestration-compression/medicine-wheel-registration.json")

NODES = [
    {
        "episode": 1,
        "path": "2026-05-04-episode-001-the-portal-and-the-tree",
        "title": "The Portal and the Tree",
        "status": "local-audio-generated",
        "direction": "east",
        "role": "foundational naming",
        "strength": 0.95,
        "relation": "Names the House of Orchestration's founding question: how many agents, sessions, contexts, and decisions move together without becoming a storm.",
    },
    {
        "episode": 11,
        "path": "2026-05-11-episode-011-tushell-portal-of-knowledge-miadi-house-of-orchestration",
        "title": "Tushell — The Portal of Knowledge / Miadi — The House of Orchestration",
        "status": "context-space-only",
        "direction": "east",
        "role": "reciprocal hinge",
        "strength": 0.9,
        "relation": "Names the East-facing reciprocal hinge and orchestration as arranging lanes, ledgers, plugins, and return paths.",
    },
    {
        "episode": 16,
        "path": "2026-05-28-episode-016-hawk-a2a-council-table-part-1",
        "title": "HAWK A2A: The Council Table Opens, Part One",
        "status": "draft-audio",
        "direction": "south",
        "role": "coordination-substrate ancestor",
        "strength": 0.8,
        "relation": "Names the movement from transcript-based steering toward addressable coordination that Episode 296's open A2A wire continues.",
    },
    {
        "episode": 17,
        "path": "2026-05-25-episode-017-miadi-agent-session-witness-prelude",
        "title": "Miadi Agent Session Witness — Prelude",
        "status": "local-audio-generated",
        "direction": "west",
        "role": "witnessing precursor and boundary teaching",
        "strength": 0.82,
        "relation": "Teaches that a witness holds context with responsibility and that observing is not steering.",
    },
    {
        "episode": 30,
        "path": "2026-06-01-episode-030-adequate-observability-agent-event-runtime",
        "title": "Episode 30 Prelude — Adequate Observability and the Agent Event Runtime",
        "status": "preproduction-with-audio",
        "direction": "west",
        "role": "hearing surface",
        "strength": 0.78,
        "relation": "Seeds the normalized event language through which a conductor can hear many lanes; it remains a prelude, not a delivered runtime.",
    },
    {
        "episode": 40,
        "path": "2026-06-08-episode-040-portal-knowledge-branch-map",
        "title": "Portal of Knowledge Branch Map",
        "status": "growing-preproduction",
        "direction": None,
        "role": "current vessel and Medicine Wheel center",
        "strength": 1.0,
        "relation": "Holds the chapter, consensus record, source lineage, and future playable narrative as the sole center.",
    },
    {
        "episode": 59,
        "path": "2026-06-16-episode-059-miadi-gastownhall-gastown-with-hermes",
        "title": "Miadi Gastownhall — Gas Town with Hermes",
        "status": "documented-experiment",
        "direction": "east",
        "role": "visible-controller ancestor and trust boundary",
        "strength": 0.96,
        "relation": "Supplies the visible-controller ancestor and the consent, diff, and rollback trust boundary through Episode 296.",
    },
    {
        "episode": 151,
        "path": "2026-07-18-episode-151-herdr-msf-pipeline",
        "title": "herdr-msf-pipeline",
        "status": "vessel",
        "direction": "south",
        "role": "operational sibling",
        "strength": 0.92,
        "relation": "Supplies the working three-specialist-plus-coordinator practice, ownership briefs, handoffs, and evidence-led synthesis through Episode 296.",
    },
    {
        "episode": 296,
        "path": "2026-07-23-episode-296-the-conductor-learns-to-hear-the-whole-orchestra",
        "title": "The Conductor Learns to Hear the Whole Orchestra",
        "status": "vessel",
        "direction": "north",
        "role": "current conductor movement",
        "strength": 1.0,
        "relation": "Holds the verified Board practice, self-evolved teaching, A2A one-wire decision, and explicit unfinished gates.",
    },
]

# Preserve the live node that already represents the Herdr episode, while repairing
# its stale Episode 141 metadata to the only Chronicle source that exists: Episode 151.
EXISTING_IDS = {151: "0cdb9158-b4bc-4f86-8733-1c5255995af5"}


def api(method: str, endpoint: str, payload=None):
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    request = Request(
        f"{BASE}{endpoint}",
        data=data,
        method=method,
        headers={"Content-Type": "application/json"},
    )
    try:
        with urlopen(request, timeout=15) as response:
            return response.status, json.load(response)
    except HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"{method} {endpoint} failed with HTTP {exc.code}: {body}") from exc


def node_id(node):
    return EXISTING_IDS.get(node["episode"], f"chronicle:{node['path']}")


_, before_nodes_payload = api("GET", "/api/nodes")
_, before_edges = api("GET", "/api/edges")
before_nodes = before_nodes_payload["nodes"]
by_id = {node["id"]: node for node in before_nodes}

receipt = {
    "contract": "miadi.medicine-wheel-registration.v1",
    "consensus_run": RUN_ID,
    "endpoint": BASE,
    "host_relation": "SSH tunnel to the Chronicle Medicine Wheel service on Guillaume's Android device Iles",
    "registered_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
    "before": {"nodes": len(before_nodes), "edges": len(before_edges)},
    "created_nodes": [],
    "patched_nodes": [],
    "reused_nodes": [],
    "created_edges": [],
    "patched_edges": [],
    "reused_edges": [],
    "node_ids": {},
    "corrections": [],
}

for node in NODES:
    nid = node_id(node)
    metadata = {
        "contract": "miadi.artifact-ref.v1",
        "kind": "chronicle_episode",
        "schema_version": "chronicle.episode-yaml.v1",
        "root": "MIADI_CHRONICLE_ROOT",
        "relative_path": f"{node['path']}/episode.yaml",
        "parent_id": ROOT_ID,
        "status": node["status"],
        "episode_number": node["episode"],
        "consensus_run": RUN_ID,
        "consensus_source": "jgwill/Miadi#541",
        "medicine_wheel_role": "center" if node["episode"] == 40 else node["role"],
    }
    if node["episode"] == 151:
        metadata["source_issue"] = "jgwill/medicine-wheel#101"
    elif node["episode"] == 296:
        metadata["source_issue"] = "jgwill/Miadi#540"
    elif node["episode"] == 40:
        metadata["source_issue"] = "jgwill/Miadi#541"

    payload = {
        "name": f"Episode {node['episode']:03d} — {node['title']}",
        "type": "knowledge",
        "description": f"{node['role']}. Consensus relation to Episode 040: {node['relation']}",
        "direction": node["direction"],
        "metadata": metadata,
    }
    existing = by_id.get(nid)
    if existing:
        old_relative_path = (existing.get("metadata") or {}).get("relative_path")
        merged = {**(existing.get("metadata") or {}), **metadata}
        patch = {**payload, "metadata": merged}
        _, result = api("PATCH", f"/api/nodes/{quote(nid, safe='')}", patch)
        receipt["patched_nodes"].append(nid)
        if node["episode"] == 151 and old_relative_path != metadata["relative_path"]:
            receipt["corrections"].append({
                "node_id": nid,
                "field": "metadata.relative_path",
                "from": old_relative_path,
                "to": metadata["relative_path"],
                "reason": "No Episode 141 Chronicle directory exists; herdr-msf-pipeline is Episode 151.",
            })
        by_id[nid] = result["node"]
    else:
        create_payload = {"id": nid, **payload}
        if node["direction"] is None:
            create_payload.pop("direction")
        _, result = api("POST", "/api/nodes", create_payload)
        receipt["created_nodes"].append(nid)
        by_id[nid] = result["node"]
    receipt["node_ids"][str(node["episode"])] = nid

_, current_edges = api("GET", "/api/edges")
edge_by_pair = {(edge["from_id"], edge["to_id"]): edge for edge in current_edges}

def ensure_edge(from_id: str, to_id: str, relationship_type: str, strength: float, obligation: str):
    payload = {
        "from_id": from_id,
        "to_id": to_id,
        "relationship_type": relationship_type,
        "strength": strength,
        "ceremony_honored": True,
        "obligations": [obligation],
    }
    pair = (from_id, to_id)
    existing = edge_by_pair.get(pair)
    key = f"{from_id} -> {to_id}"
    if existing:
        equivalent = (
            existing.get("relationship_type") == relationship_type
            and abs(float(existing.get("strength", 0)) - strength) < 1e-9
            and existing.get("ceremony_honored") is True
            and existing.get("obligations") == [obligation]
        )
        if equivalent:
            receipt["reused_edges"].append(key)
            return
        patch_payload = {key: value for key, value in payload.items() if key not in {"from_id", "to_id"}}
        query = urlencode({"from": from_id, "to": to_id})
        _, result = api("PATCH", f"/api/edges?{query}", patch_payload)
        edge_by_pair[pair] = result["edge"]
        receipt["patched_edges"].append(key)
    else:
        _, result = api("POST", "/api/edges", payload)
        edge_by_pair[pair] = result["edge"]
        receipt["created_edges"].append(key)

for node in NODES:
    nid = receipt["node_ids"][str(node["episode"])]
    ensure_edge(
        nid,
        ROOT_ID,
        "belongs_to",
        1.0,
        f"Preserve Episode {node['episode']:03d} as a source-addressable child of the Miadi Chronicle root.",
    )

center_id = receipt["node_ids"]["40"]
for node in NODES:
    if node["episode"] == 40:
        continue
    ensure_edge(
        center_id,
        receipt["node_ids"][str(node["episode"])],
        "informed_by",
        node["strength"],
        node["relation"],
    )

_, after_nodes_payload = api("GET", "/api/nodes")
_, after_edges = api("GET", "/api/edges")
after_nodes = after_nodes_payload["nodes"]
after_ids = {node["id"] for node in after_nodes}
after_pairs = {(edge["from_id"], edge["to_id"]) for edge in after_edges}
expected_ids = set(receipt["node_ids"].values())
expected_pairs = {(nid, ROOT_ID) for nid in expected_ids}
expected_pairs |= {(center_id, nid) for nid in expected_ids if nid != center_id}
missing_nodes = sorted(expected_ids - after_ids)
missing_edges = sorted(expected_pairs - after_pairs)
if missing_nodes or missing_edges:
    raise RuntimeError(f"Registration verification failed: missing_nodes={missing_nodes}, missing_edges={missing_edges}")

receipt["after"] = {"nodes": len(after_nodes), "edges": len(after_edges)}
receipt["verified"] = {
    "selected_episode_count": len(NODES),
    "relationship_edge_count": len(NODES) - 1,
    "chronicle_membership_edge_count": len(NODES),
    "missing_nodes": missing_nodes,
    "missing_edges": missing_edges,
    "episode_040_center_has_direction": next(node for node in after_nodes if node["id"] == center_id).get("direction"),
    "episode_040_center_role": next(node for node in after_nodes if node["id"] == center_id).get("metadata", {}).get("medicine_wheel_role"),
}

RECEIPT.parent.mkdir(parents=True, exist_ok=True)
RECEIPT.write_text(json.dumps(receipt, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(json.dumps({
    "endpoint": BASE,
    "before": receipt["before"],
    "after": receipt["after"],
    "created_nodes": len(receipt["created_nodes"]),
    "patched_nodes": len(receipt["patched_nodes"]),
    "created_edges": len(receipt["created_edges"]),
    "patched_edges": len(receipt["patched_edges"]),
    "reused_edges": len(receipt["reused_edges"]),
    "corrections": receipt["corrections"],
    "verified": receipt["verified"],
    "receipt": str(RECEIPT),
}, indent=2, ensure_ascii=False))
