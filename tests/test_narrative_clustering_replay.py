import importlib.util
from pathlib import Path

import pytest

from miadi_py.narrative_clustering import build_bucket, normalize_event

SCRIPT_PATH = Path(__file__).resolve().parents[1] / "scripts" / "narrative_clustering_replay.py"
SPEC = importlib.util.spec_from_file_location("narrative_clustering_replay", SCRIPT_PATH)
assert SPEC is not None, "Failed to create module spec for narrative_clustering_replay.py"
assert SPEC.loader is not None, "Module spec loader is missing for narrative_clustering_replay.py"
replay = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(replay)


def test_resolve_profile_glob_for_github_webhook():
    profile_glob = replay.resolve_profile_glob("github-webhook")
    assert "webhook-replay-fixtures" in profile_glob


def test_load_sample_events_from_github_webhook_profile():
    profile_glob = replay.resolve_profile_glob("github-webhook")
    events = replay.load_sample_events(profile_glob, limit=1)
    assert len(events) == 1
    filename, payload = events[0]
    assert filename.endswith(".json")
    assert isinstance(payload, dict)


@pytest.mark.parametrize(
    "fixture_name,expected_family",
    [
        ("issues-opened.json", "issues"),
        ("issues-edited.json", "issues"),
        ("issues-milestoned.json", "issues"),
        ("issues-demilestoned.json", "issues"),
        ("pull_request-opened.json", "pull_request"),
        ("pull_request-synchronize.json", "pull_request"),
        ("pull_request-closed.json", "pull_request"),
        ("push-basic.json", "push"),
        ("issue_comment-created.json", "issue_comment"),
    ],
)
def test_github_webhook_fixture_family_smoke(fixture_name, expected_family):
    fixture_glob = str(replay.REPO_ROOT / "webhook-replay-fixtures" / fixture_name)
    events = replay.load_sample_events(fixture_glob, limit=1)
    assert len(events) == 1
    fixture_path, payload = events[0]
    normalized = normalize_event(payload, archive_path=fixture_path)
    bucket = build_bucket(normalized, use_gpu=True, preferred_device="cuda")

    assert normalized["deterministic_keys"]["event_family"] == expected_family
    assert normalized["deterministic_keys"]["repository"] == "jgwill/Miadi"
    assert bucket["review_authority"]["review_state"] in {"accepted", "review_needed"}
    assert bucket["gpu_runtime"]["selected_device"] in {"cpu", "cuda", "mps"}
