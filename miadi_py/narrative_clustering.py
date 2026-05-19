"""
Narrative clustering utilities for Python runtime simulation and replay.

Traceability: jgwill/Miadi#314
"""

from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
import re
from typing import Any, Dict, List, Optional, Protocol, Tuple


REVIEW_THRESHOLD = 0.60
BUCKET_ID_VERSION = "v1"
DEFAULT_STORY_SOURCE_TYPE = "unknown"
DEFAULT_STORY_SOURCE_ACTION = "observed"
# Confidence scoring defaults for simulation mode:
# confidence = metadata*METADATA_WEIGHT + rule*RULE_WEIGHT + semantic*SEMANTIC_WEIGHT
METADATA_COMPLETE_SCORE = 1.0
METADATA_INCOMPLETE_SCORE = 0.5
METADATA_WEIGHT = 0.45
RULE_WEIGHT = 0.35
SEMANTIC_WEIGHT = 0.20
# Bucket persistence TTL (7 days) for replay/simulation traces.
BUCKET_TTL_SECONDS = 7 * 24 * 60 * 60


class RedisLike(Protocol):
    async def set(self, key: str, value: str) -> Any: ...
    async def lpush(self, key: str, value: str) -> Any: ...
    async def expire(self, key: str, seconds: int) -> Any: ...


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _iso_window_start(hour_window: int = 24) -> str:
    now = datetime.now(timezone.utc)
    if hour_window <= 0:
        hour_window = 24
    if hour_window > 24:
        hour_window = 24
    window_hour = (now.hour // hour_window) * hour_window
    start = now.replace(hour=window_hour, minute=0, second=0, microsecond=0)
    return start.isoformat().replace("+00:00", "Z")


def _safe_str(value: Any, default: str = "") -> str:
    if value is None:
        return default
    return str(value)


def _extract_payload(event: Dict[str, Any]) -> Dict[str, Any]:
    """
    Supports both direct webhook payload and sample wrapper payload:
    { key, type, value: { type, payload, timestamp }, timestamp }
    """
    if not isinstance(event, dict):
        return {}
    wrapped_value = event.get("value")
    if isinstance(wrapped_value, dict) and isinstance(wrapped_value.get("payload"), dict):
        return wrapped_value["payload"]
    return event


def _detect_source_type(payload: Dict[str, Any], fallback: str = "unknown") -> str:
    if "comment" in payload and "issue" in payload:
        return "issue_comment"
    if "issue" in payload:
        return "issues"
    if "pull_request" in payload:
        return "pull_request"
    if "commits" in payload:
        return "push"
    if "release" in payload:
        return "release"
    return fallback


def _detect_source_action(payload: Dict[str, Any], fallback: str = "observed") -> str:
    action = payload.get("action")
    if isinstance(action, str) and action:
        return action
    return fallback


def _extract_repo(payload: Dict[str, Any]) -> Dict[str, str]:
    repository = payload.get("repository", {}) if isinstance(payload.get("repository"), dict) else {}
    # Accept both webhook naming variants (`full_name` and `fullName`) for fixture/runtime compatibility.
    full_name = _safe_str(repository.get("full_name") or repository.get("fullName"), "")
    owner = ""
    name = ""
    if full_name and "/" in full_name:
        owner, name = full_name.split("/", 1)
    if isinstance(repository.get("owner"), dict):
        owner = _safe_str(repository.get("owner", {}).get("login"), owner)
    elif isinstance(repository.get("owner"), str):
        owner = _safe_str(repository.get("owner"), owner)
    name = _safe_str(repository.get("name"), name)
    if not full_name and owner and name:
        full_name = f"{owner}/{name}"
    return {
        "owner": owner or "unknown",
        "name": name or "unknown",
        "full_name": full_name or "unknown/unknown",
    }


def _extract_actor(payload: Dict[str, Any]) -> Dict[str, Any]:
    sender = payload.get("sender", {}) if isinstance(payload.get("sender"), dict) else {}
    actor_id = sender.get("id", "unknown")
    if isinstance(actor_id, str):
        try:
            actor_id = int(actor_id)
        except ValueError:
            pass
    return {
        "login": _safe_str(sender.get("login"), "unknown"),
        "id": actor_id,
    }


def _subject_and_refs(payload: Dict[str, Any]) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    issue = payload.get("issue")
    pr = payload.get("pull_request")
    milestone = None
    issue_refs: List[int] = []
    milestone_refs: List[str] = []
    event_family = _detect_source_type(payload)

    if isinstance(issue, dict):
        number = issue.get("number")
        if isinstance(number, int):
            issue_refs.append(number)
        milestone = issue.get("milestone") if isinstance(issue.get("milestone"), dict) else None
        if milestone and milestone.get("title"):
            milestone_refs.append(_safe_str(milestone.get("title")))
        return (
            {
                "kind": "issue",
                "number": number,
                "title": _safe_str(issue.get("title"), "Untitled issue"),
                "state": _safe_str(issue.get("state"), "unknown"),
                "labels": [lbl.get("name") if isinstance(lbl, dict) else _safe_str(lbl) for lbl in issue.get("labels", [])] if isinstance(issue.get("labels"), list) else [],
                "milestone": milestone.get("title") if milestone else None,
            },
            {"event_family": event_family, "issue_refs": issue_refs, "milestone_refs": milestone_refs},
        )

    if isinstance(pr, dict):
        number = pr.get("number")
        if isinstance(number, int):
            issue_refs.append(number)
        milestone = pr.get("milestone") if isinstance(pr.get("milestone"), dict) else None
        if milestone and milestone.get("title"):
            milestone_refs.append(_safe_str(milestone.get("title")))
        return (
            {
                "kind": "pull_request",
                "number": number,
                "title": _safe_str(pr.get("title"), "Untitled pull request"),
                "state": _safe_str(pr.get("state"), "unknown"),
                "labels": [lbl.get("name") if isinstance(lbl, dict) else _safe_str(lbl) for lbl in pr.get("labels", [])] if isinstance(pr.get("labels"), list) else [],
                "milestone": milestone.get("title") if milestone else None,
            },
            {"event_family": event_family, "issue_refs": issue_refs, "milestone_refs": milestone_refs},
        )

    return (
        {
            "kind": event_family or "event",
            "number": None,
            "title": _safe_str(payload.get("ref"), "Webhook event"),
            "state": _safe_str(payload.get("action"), "observed"),
            "labels": [],
            "milestone": None,
        },
        {"event_family": event_family, "issue_refs": [], "milestone_refs": []},
    )


def _payload_hash(payload: Dict[str, Any]) -> str:
    digest = hashlib.sha256(json.dumps(payload, sort_keys=True, default=str).encode("utf-8")).hexdigest()
    return f"sha256:{digest}"


def _bucket_hash_input(repo: str, event_family: str, primary_ref: str, window_start_utc: str) -> str:
    return f"{repo}|{event_family}|{primary_ref}|{window_start_utc}"


def bucket_id_from_parts(repo: str, event_family: str, primary_ref: str, window_start_utc: str) -> str:
    digest = hashlib.sha256(
        _bucket_hash_input(repo, event_family, primary_ref, window_start_utc).encode("utf-8")
    ).hexdigest()[:16]
    return f"nb_{BUCKET_ID_VERSION}_{digest}"


def detect_gpu_capabilities(preferred_device: Optional[str] = None) -> Dict[str, Any]:
    """
    Detect torch GPU runtime safely.
    Returns capability metadata for simulation decisions.
    """
    capability = {
        "torch_available": False,
        "cuda_available": False,
        "mps_available": False,
        "selected_device": "cpu",
        "device_reason": "torch-not-installed",
    }
    try:
        import torch  # type: ignore

        capability["torch_available"] = True
        capability["cuda_available"] = bool(torch.cuda.is_available())
        capability["mps_available"] = bool(getattr(torch.backends, "mps", None) and torch.backends.mps.is_available())

        if preferred_device in {"cpu", "cuda", "mps"}:
            if preferred_device == "cuda" and capability["cuda_available"]:
                capability["selected_device"] = "cuda"
                capability["device_reason"] = "preferred-cuda-available"
            elif preferred_device == "mps" and capability["mps_available"]:
                capability["selected_device"] = "mps"
                capability["device_reason"] = "preferred-mps-available"
            elif preferred_device == "cpu":
                capability["selected_device"] = "cpu"
                capability["device_reason"] = "preferred-cpu"
            else:
                capability["device_reason"] = "preferred-device-unavailable-fallback"
        else:
            if capability["cuda_available"]:
                capability["selected_device"] = "cuda"
                capability["device_reason"] = "cuda-available"
            elif capability["mps_available"]:
                capability["selected_device"] = "mps"
                capability["device_reason"] = "mps-available"
            else:
                capability["selected_device"] = "cpu"
                capability["device_reason"] = "gpu-unavailable"
    except Exception:
        capability["device_reason"] = "torch-import-failed"

    return capability


def _semantic_signal_score(text: str, use_gpu: bool, device: str) -> float:
    """
    Lightweight semantic proxy score for simulation.

    Args:
        text: Source text used for lightweight signal extraction.
        use_gpu: Whether GPU simulation path is requested.
        device: Torch device identifier (`cpu`, `cuda`, or `mps`).

    Returns:
        float: Semantic alignment score in the [0.0, 1.0] range.

    Notes:
        This is a lightweight proxy scorer. GPU tensor operations here are
        simulation-oriented runtime checks and not a production semantic
        embedding model.
    """
    normalized = (text or "").lower()
    keywords = [
        "narrative",
        "triage",
        "bucket",
        "pde",
        "review",
        "milestone",
        "cluster",
        "contract",
    ]
    hits = sum(1 for kw in keywords if kw in normalized)
    baseline = min(1.0, 0.35 + (hits * 0.08))
    if not use_gpu or device == "cpu":
        return baseline

    try:
        import torch  # type: ignore

        # token_count is clipped at 50 to keep long payloads from overpowering
        # other simulation signals in the lightweight scorer.
        token_count = max(1, len(normalized.split()))
        alpha_chars = sum(1 for ch in normalized if ch.isalpha())
        alpha_ratio = alpha_chars / max(1, len(normalized))
        # Simulation scaling:
        # - token_count is clipped to avoid long-text dominance
        # - features are normalized to ~0..10 before sigmoid
        vector = torch.tensor(
            [float(hits), float(min(token_count, 50) / 10.0), float(alpha_ratio * 10.0)],
            device=device,
        )
        score = torch.sigmoid(vector.mean() / 10.0).item()
        return max(baseline, min(1.0, float(score)))
    except Exception:
        return baseline


def _extract_html_url(payload: Dict[str, Any], subject_kind: str) -> str:
    if subject_kind == "issue" and isinstance(payload.get("issue"), dict):
        return _safe_str(payload["issue"].get("html_url"), "")
    if subject_kind == "pull_request" and isinstance(payload.get("pull_request"), dict):
        return _safe_str(payload["pull_request"].get("html_url"), "")
    return _safe_str(payload.get("compare"), "")


def normalize_event(
    event: Dict[str, Any],
    archive_path: Optional[str] = None,
    source: str = "github_webhook",
) -> Dict[str, Any]:
    """
    Normalize a webhook-style event into the narrative contract event shape.

    Supports direct webhook payloads and wrapped sample payloads where the
    event body is stored under `value.payload`.
    """
    payload = _extract_payload(event)
    source_type = _detect_source_type(payload, fallback=_safe_str(event.get("type"), "unknown"))
    source_action = _detect_source_action(payload)
    repo = _extract_repo(payload)
    actor = _extract_actor(payload)
    subject, deterministic = _subject_and_refs(payload)
    event_id = _safe_str(
        payload.get("deliveryId")
        or payload.get("event_id")
        or event.get("key")
        or event.get("event_id")
        or f"{source}:{source_type}:{int(datetime.now(timezone.utc).timestamp())}",
    )

    subject_kind = _safe_str(subject.get("kind"), "event")
    normalized_event = {
        "event_id": event_id,
        "source": source,
        "source_type": source_type,
        "source_action": source_action,
        "captured_at": _safe_str(event.get("timestamp"), _utc_now_iso()),
        "occurred_at": _safe_str(payload.get("created_at") or payload.get("updated_at"), _utc_now_iso()),
        "repository": repo,
        "actor": actor,
        "subject": subject,
        "links": {
            "html_url": _extract_html_url(payload, subject_kind)
        },
        "raw_payload_ref": {
            "resolver": "event_id",
            "resolver_key": event_id,
            "archive_path": archive_path or "",
            "content_sha256": _payload_hash(payload),
        },
        "deterministic_features": {
            "event_key": f"{source_type}.{source_action}",
            "changed_paths": [
                (
                    (c.get("modified", []) if isinstance(c.get("modified"), list) else [])
                    + (c.get("added", []) if isinstance(c.get("added"), list) else [])
                    + (c.get("removed", []) if isinstance(c.get("removed"), list) else [])
                )
                for c in payload.get("commits", [])
                if isinstance(c, dict)
            ]
            if isinstance(payload.get("commits"), list)
            else [],
            "mentions": [],
            "submodule_touched": False,
        },
    }
    normalized_event["deterministic_features"]["changed_paths"] = _flatten_changed_paths(
        normalized_event["deterministic_features"]["changed_paths"]
    )
    normalized_event["deterministic_features"]["mentions"] = _extract_mentions(
        normalized_event.get("subject", {}).get("title", "")
    )
    normalized_event["deterministic_features"]["submodule_touched"] = any(
        p.startswith("lib/") for p in normalized_event["deterministic_features"]["changed_paths"]
    )

    normalized_event["deterministic_keys"] = {
        "repository": repo["full_name"],
        "event_family": deterministic["event_family"],
        "issue_refs": deterministic["issue_refs"],
        "milestone_refs": deterministic["milestone_refs"],
    }
    return normalized_event


def _extract_mentions(text: str) -> List[str]:
    if not text:
        return []
    words = [w.strip(".,:;()[]{}") for w in text.split()]
    return [w for w in words if w.startswith("#")]


def _flatten_changed_paths(changed_paths: List[Any]) -> List[str]:
    """
    Flatten commit-level changed path arrays into a single path list.
    """
    flattened: List[str] = []
    for group in changed_paths:
        if isinstance(group, list):
            flattened.extend(str(path) for path in group)
        elif isinstance(group, str):
            flattened.append(group)
    return flattened


def _normalize_story_token(value: Any, default: str) -> str:
    raw = _safe_str(value, default).lower()
    token = re.sub(r"[^a-z0-9_.-]+", "_", raw).strip("._-")
    return token or default


def build_bucket(
    normalized_event: Dict[str, Any],
    use_gpu: bool = False,
    preferred_device: Optional[str] = None,
    window_hours: int = 24,
) -> Dict[str, Any]:
    """
    Build a deterministic-first narrative bucket from a normalized event.

    Returns a bucket record containing confidence, review state, routing hints,
    traceability fields, and GPU runtime metadata used during simulation.
    """
    repo_full_name = normalized_event.get("repository", {}).get("full_name", "unknown/unknown")
    event_family = normalized_event.get("deterministic_keys", {}).get("event_family", "unknown")
    issue_refs = normalized_event.get("deterministic_keys", {}).get("issue_refs", [])
    milestone_refs = normalized_event.get("deterministic_keys", {}).get("milestone_refs", [])
    primary_ref = f"issue:{issue_refs[0]}" if issue_refs else (f"milestone:{milestone_refs[0]}" if milestone_refs else "none")
    window_start_utc = _iso_window_start(window_hours)

    gpu = detect_gpu_capabilities(preferred_device=preferred_device)
    semantic_text = " ".join(
        [
            _safe_str(normalized_event.get("subject", {}).get("title")),
            _safe_str(normalized_event.get("subject", {}).get("state")),
            _safe_str(normalized_event.get("source_type")),
            _safe_str(normalized_event.get("source_action")),
        ]
    )
    semantic_alignment = _semantic_signal_score(
        semantic_text,
        use_gpu=use_gpu and gpu.get("selected_device") != "cpu",
        device=gpu.get("selected_device", "cpu"),
    )

    metadata_completeness = (
        METADATA_COMPLETE_SCORE
        if normalized_event.get("event_id") and repo_full_name != "unknown/unknown"
        else METADATA_INCOMPLETE_SCORE
    )
    rule_match_strength = 0.9 if issue_refs or milestone_refs else 0.6
    confidence = round(
        (metadata_completeness * METADATA_WEIGHT)
        + (rule_match_strength * RULE_WEIGHT)
        + (semantic_alignment * SEMANTIC_WEIGHT),
        4,
    )
    noise_score = round(max(0.0, min(1.0, 1.0 - confidence)), 4)
    review_state = "review_needed" if confidence < REVIEW_THRESHOLD else "accepted"
    story_form_candidate = "Narrative Clustering Upgrade"
    story_beat_candidate = (
        f"{_normalize_story_token(normalized_event.get('source_type'), DEFAULT_STORY_SOURCE_TYPE)}."
        f"{_normalize_story_token(normalized_event.get('source_action'), DEFAULT_STORY_SOURCE_ACTION)}"
    )

    bucket_id = bucket_id_from_parts(
        repo=repo_full_name,
        event_family=event_family,
        primary_ref=primary_ref,
        window_start_utc=window_start_utc,
    )

    bucket = {
        "bucket_id": bucket_id,
        "bucket_identity": {
            "algorithm": "sha256(repo|event_family|primary_ref|window_start_utc)",
            "window_start_utc": window_start_utc,
            "collision_strategy": "append-seq-2digit",
        },
        "bucket_title": f"{normalized_event.get('subject', {}).get('kind', 'event')} narrative triage",
        "bucket_kind": "issue-thread" if issue_refs else "event-stream",
        # `status` tracks lifecycle stage; review state lives under review_authority.
        "status": "suggested",
        "confidence": confidence,
        "noise_score": noise_score,
        "noise_reason": [] if confidence >= REVIEW_THRESHOLD else ["low-confidence"],
        "deterministic_keys": normalized_event.get("deterministic_keys", {}),
        "semantic_summary": {
            "tension": "incoming event requires routing and narrative interpretation",
            "desired_outcome": "traceable narrative bucket for review and beat linkage",
            "story_form_candidate": story_form_candidate,
            "story_beat_candidate": story_beat_candidate,
        },
        "story_candidates": {
            "story_form_candidates": [story_form_candidate],
            "story_beat_candidates": [story_beat_candidate],
        },
        "routing": {
            "github_labels_add": ["narrative", "triage"] + (["bucket-review-needed"] if review_state == "review_needed" else []),
            "milestone_target": milestone_refs[0] if milestone_refs else None,
            "pde_route": "needs-pde-validation" if "PDE" in _safe_str(normalized_event.get("subject", {}).get("title")) else None,
            "agent_route": ["miadi-analyze-narrative-event", "miadi-create-story-beat"],
        },
        "evidence": [
            {
                "event_id": normalized_event.get("event_id"),
                "raw_payload_ref": normalized_event.get("raw_payload_ref", {}),
                "extracted_claims": [f"{normalized_event.get('source_type')}.{normalized_event.get('source_action')}"],
            }
        ],
        "provenance": {
            "source_type": normalized_event.get("source"),
            "source_refs": [normalized_event.get("event_id")],
            "captured_by": "miadi_py.narrative_clustering",
            "captured_at": _utc_now_iso(),
            "transformation_chain": ["raw_event", "normalized_event", "narrative_bucket"],
        },
        "consent_context": {
            "consent_status": "unknown",
            "sensitivity_level": "team",
            "usage_boundaries": ["internal_triage_only"],
        },
        "situated_voice": {
            "narrator_position": "agent",
            "perspective_scope": "inferred",
            "voice_notes": "Derived from webhook event normalization",
        },
        "review_authority": {
            "required": True,
            "review_roles": ["maintainer"],
            "review_state": review_state,
        },
        "review": {
            "human_review_state": review_state,
            "review_notes": "Auto-generated simulation bucket; confirm before runtime promotion.",
            "review_authority": ["maintainer"],
        },
        "story_links": {"story_form_ids": [], "story_beat_ids": []},
        "gpu_runtime": gpu,
    }
    return bucket


async def persist_bucket_records(redis_client: RedisLike, bucket: Dict[str, Any]) -> Dict[str, Any]:
    """
    Persist bucket in ncp:* namespace for simulation/replay.

    Raises:
        Exception: Propagates Redis client errors (connection/write failures).
    """
    bucket_id = bucket["bucket_id"]
    deterministic = bucket.get("deterministic_keys", {})
    issue_refs = deterministic.get("issue_refs", [])
    milestone_refs = deterministic.get("milestone_refs", [])

    bucket_key = f"ncp:bucket:{bucket_id}"
    serialized_bucket = json.dumps(bucket)
    await redis_client.set(bucket_key, serialized_bucket)

    for issue_ref in issue_refs:
        index_key = f"ncp:buckets:issue:{issue_ref}"
        await redis_client.lpush(index_key, bucket_id)
        await redis_client.expire(index_key, BUCKET_TTL_SECONDS)
    for milestone_ref in milestone_refs:
        index_key = f"ncp:buckets:milestone:{milestone_ref}"
        await redis_client.lpush(index_key, bucket_id)
        await redis_client.expire(index_key, BUCKET_TTL_SECONDS)

    if bucket.get("review_authority", {}).get("review_state") == "review_needed":
        queue_key = "ncp:bucket:review:queue"
        await redis_client.lpush(queue_key, bucket_id)
        await redis_client.expire(queue_key, BUCKET_TTL_SECONDS)

    await redis_client.expire(bucket_key, BUCKET_TTL_SECONDS)
    return {
        "bucket_key": bucket_key,
        "review_queued": bucket.get("review_authority", {}).get("review_state") == "review_needed",
    }
