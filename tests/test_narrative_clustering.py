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
        # Support both `full_name` and legacy `fullName` repository naming.
        "repository": {"fullName": "jgwill/Miadi"},
        "sender": {"login": "octocat", "id": 1},
    }


def sample_pull_request_event(action: str = "opened"):
    return {
        "action": action,
        "pull_request": {
            "number": 319,
            "title": "Add narrative replay fixture family smoke tests",
            "state": "closed" if action == "closed" else "open",
            "labels": [{"name": "narrative"}],
            "milestone": {"title": "Sprint 10"},
            "html_url": "https://github.com/jgwill/Miadi/pull/319",
        },
        "repository": {"full_name": "jgwill/Miadi"},
        "sender": {"login": "octocat", "id": 1},
    }


def sample_push_event():
    return {
        "ref": "refs/heads/main",
        "commits": [
            {
                "id": "1111111111111111111111111111111111111111",
                "modified": ["app/api/narrative-bridge/analyze/route.ts"],
                "added": ["webhook-replay-fixtures/push-basic.json"],
                "removed": ["tmp/old-fixture.json"],
            }
        ],
        "compare": "https://github.com/jgwill/Miadi/compare/0000000...1111111",
        "repository": {"full_name": "jgwill/Miadi"},
        "sender": {"login": "octocat", "id": 1},
    }


def sample_issue_comment_event():
    return {
        "action": "created",
        "issue": {
            "number": 314,
            "title": "Narrative clustering webhook replay fixture families",
            "state": "open",
            "labels": [{"name": "narrative"}],
            "milestone": {"title": "Sprint 10"},
            "html_url": "https://github.com/jgwill/Miadi/issues/314",
        },
        "comment": {
            "id": 9001,
            "body": "This should feed storytelling pre-processing as triage context.",
            "html_url": "https://github.com/jgwill/Miadi/issues/314#issuecomment-9001",
        },
        "repository": {"full_name": "jgwill/Miadi"},
        "sender": {"login": "octocat", "id": 1},
    }


@pytest.mark.parametrize(
    "event,expected_family,expected_action",
    [
        (sample_issue_event(), "issues", "milestoned"),
        (sample_pull_request_event("opened"), "pull_request", "opened"),
        (sample_pull_request_event("synchronize"), "pull_request", "synchronize"),
        (sample_pull_request_event("closed"), "pull_request", "closed"),
        (sample_push_event(), "push", "observed"),
        (sample_issue_comment_event(), "issue_comment", "created"),
    ],
)
def test_normalize_event_family_smoke(event, expected_family, expected_action):
    normalized = normalize_event(event, archive_path="webhook-replay-fixtures/family-smoke.json")
    assert normalized["deterministic_keys"]["event_family"] == expected_family
    assert normalized["source_action"] == expected_action
    assert normalized["deterministic_keys"]["repository"] == "jgwill/Miadi"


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


@pytest.mark.parametrize(
    "event",
    [
        sample_issue_event(),
        sample_pull_request_event("opened"),
        sample_push_event(),
        sample_issue_comment_event(),
    ],
)
def test_bucket_storytelling_contract_shape(event):
    normalized = normalize_event(event, archive_path="webhook-replay-fixtures/story-input.json")
    bucket = build_bucket(normalized, use_gpu=True, preferred_device="cuda")

    assert normalized["deterministic_keys"]["repository"] == "jgwill/Miadi"
    assert normalized["raw_payload_ref"]["resolver"] == "event_id"
    assert normalized["raw_payload_ref"]["archive_path"].startswith("webhook-replay-fixtures/")

    assert "confidence" in bucket
    assert bucket["review_authority"]["review_state"] in {"accepted", "review_needed"}
    assert "routing" in bucket and "agent_route" in bucket["routing"]
    assert "evidence" in bucket and len(bucket["evidence"]) >= 1
    assert "story_candidates" in bucket
    assert isinstance(bucket["story_candidates"]["story_beat_candidates"], list)
    assert len(bucket["story_candidates"]["story_beat_candidates"]) > 0
    assert "provenance" in bucket and bucket["provenance"]["transformation_chain"] == [
        "raw_event",
        "normalized_event",
        "narrative_bucket",
    ]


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
    assert first["bucket"]["provenance"]["transformation_chain"] == [
        "raw_event",
        "normalized_event",
        "narrative_bucket",
    ]
