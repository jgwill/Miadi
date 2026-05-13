import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from miadi_py.narrative_clustering import build_bucket, normalize_event
from miadi_py.routes import narrative_bridge_clustering as clustering_route


def sample_issue_event():
    return {
        "action": "milestoned",
        "issue": {
            "number": 239,
            "title": "Webhook replay profile narrative clustering",
            "state": "open",
            "labels": [{"name": "narrative"}],
            "milestone": {"title": "Sprint 10"},
            "html_url": "https://github.com/jgwill/Miadi/issues/239",
        },
        # GitHub webhook fixtures in this repository commonly use `fullName`.
        "repository": {"fullName": "jgwill/Miadi"},
        "sender": {"login": "octocat", "id": 1},
    }


def test_normalize_event_supports_repository_fullname():
    normalized = normalize_event(sample_issue_event(), archive_path="webhook-replay-fixtures/sample-milestoned-issue.json")
    assert normalized["repository"]["full_name"] == "jgwill/Miadi"
    assert normalized["deterministic_keys"]["event_family"] == "issues"
    assert normalized["deterministic_keys"]["issue_refs"] == [239]
    assert normalized["raw_payload_ref"]["resolver"] == "event_id"


def test_build_bucket_gpu_request_falls_back_safely():
    normalized = normalize_event(sample_issue_event())
    bucket = build_bucket(normalized, use_gpu=True, preferred_device="cuda")
    assert bucket["bucket_id"].startswith("nb_v1_")
    assert bucket["review_authority"]["review_state"] in {"accepted", "review_needed"}
    assert bucket["gpu_runtime"]["selected_device"] in {"cpu", "cuda", "mps"}


def test_clustering_simulate_endpoint_contract_shape(monkeypatch):
    monkeypatch.setattr(clustering_route, "validate_token", lambda *_args, **_kwargs: None)

    app = FastAPI()
    app.include_router(clustering_route.router, prefix="/api/narrative-bridge/clustering")
    client = TestClient(app)

    response = client.post(
        "/api/narrative-bridge/clustering/simulate",
        json={"events": [sample_issue_event()], "use_gpu": True, "persist": False},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["processed"] == 1
    assert "results" in body and len(body["results"]) == 1
    first = body["results"][0]
    assert "normalized_event" in first
    assert "bucket" in first
    assert first["bucket"]["review_authority"]["review_state"] in {"accepted", "review_needed"}
