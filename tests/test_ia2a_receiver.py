"""
Focused tests for the minimal IA2A receiver contract.
"""

from fastapi import FastAPI
from fastapi.testclient import TestClient

from miadi_py.routes import ia2a as ia2a_routes
from miadi_py.routes.ia2a import router
from miadi_py.ia2a import (
    IA2AInboxStore,
    build_ack_message,
    build_handoff_error_message,
)

app = FastAPI()
app.include_router(router, prefix="/api/ia2a")


def client_with_clean_store():
    ia2a_routes.store = IA2AInboxStore(local_army_id="iris-army-alpha")
    return TestClient(app)


def sample_task_request(message_id: str = "msg-001") -> dict:
    return {
        "protocol": "ia2a/0.1-alpha",
        "message_id": message_id,
        "trace_id": "trace-001",
        "from": {
            "army_id": "hermes-army-alpha",
            "agent_id": "hermes-planner-01",
            "session_id": "session-123",
        },
        "to": {
            "army_id": "iris-army-alpha",
            "agent_id": "iris-receiver-01",
            "inbox": "default",
        },
        "type": "task_request",
        "reply_to": None,
        "expects_ack": True,
        "timestamp": "2026-04-25T11:00:00Z",
        "payload": {"task": "Say hello"},
        "capabilities": ["http-poll", "http-send"],
        "ttl_seconds": 86400,
    }


class TestIA2AInboxStore:
    def test_duplicate_message_id_is_idempotent(self):
        store = IA2AInboxStore(local_army_id="iris-army-alpha")
        envelope = sample_task_request()

        first = store.accept_message(envelope)
        second = store.accept_message(envelope)
        queued = store.get_messages(army_id="iris-army-alpha", agent_id="iris-receiver-01")

        assert first["accepted"] is True
        assert second["duplicate"] is True
        assert len(queued) == 1
        assert queued[0]["message_id"] == "msg-001"

    def test_ack_message_targets_original_sender(self):
        ack = build_ack_message(
            sample_task_request(),
            from_army_id="iris-army-alpha",
            from_agent_id="iris-receiver-01",
        )

        assert ack["type"] == "ack"
        assert ack["reply_to"] == "msg-001"
        assert ack["to"]["army_id"] == "hermes-army-alpha"
        assert ack["to"]["agent_id"] == "hermes-planner-01"

    def test_handoff_error_targets_original_sender(self):
        error = build_handoff_error_message(
            sample_task_request(),
            from_army_id="iris-army-alpha",
            from_agent_id="iris-receiver-01",
            code="unsupported_message_type",
            message="Receiver does not implement heartbeat",
            retryable=False,
        )

        assert error["type"] == "handoff_error"
        assert error["reply_to"] == "msg-001"
        assert error["payload"]["code"] == "unsupported_message_type"
        assert error["to"]["army_id"] == "hermes-army-alpha"


class TestIA2ARoutes:
    def test_post_and_get_message_round_trip(self):
        client = client_with_clean_store()
        response = client.post("/api/ia2a/message", json=sample_task_request("msg-route-001"))
        assert response.status_code == 200
        body = response.json()
        assert body["accepted"] is True
        assert body["status"] == "queued"

        queue = client.get(
            "/api/ia2a/messages",
            params={
                "armyId": "iris-army-alpha",
                "agentId": "iris-receiver-01",
                "inbox": "default",
            },
        )
        assert queue.status_code == 200
        data = queue.json()
        assert data["ok"] is True
        assert len(data["messages"]) == 1
        assert data["messages"][0]["message_id"] == "msg-route-001"

    def test_post_ack_helper_creates_reply_message(self):
        client = client_with_clean_store()
        client.post("/api/ia2a/message", json=sample_task_request("msg-route-ack"))

        ack = client.post(
            "/api/ia2a/ack",
            json={
                "message_id": "msg-route-ack",
                "from_army_id": "iris-army-alpha",
                "from_agent_id": "iris-receiver-01",
            },
        )
        assert ack.status_code == 200
        payload = ack.json()
        assert payload["ok"] is True
        assert payload["duplicate"] is False
        assert payload["ack"]["type"] == "ack"
        assert payload["ack"]["reply_to"] == "msg-route-ack"

    def test_process_route_emits_ack_and_task_result(self):
        client = client_with_clean_store()
        client.post("/api/ia2a/message", json=sample_task_request("msg-route-process"))

        processed = client.post(
            "/api/ia2a/process",
            json={
                "message_id": "msg-route-process",
                "from_army_id": "iris-army-alpha",
                "from_agent_id": "iris-receiver-01",
            },
        )
        assert processed.status_code == 200
        body = processed.json()
        assert body["ok"] is True
        assert body["duplicate"] is False
        emitted = body["emitted"]
        assert [item["type"] for item in emitted] == ["ack", "task_result"]

    def test_process_route_is_idempotent_after_first_handling(self):
        client = client_with_clean_store()
        client.post("/api/ia2a/message", json=sample_task_request("msg-route-process-once"))

        first = client.post(
            "/api/ia2a/process",
            json={
                "message_id": "msg-route-process-once",
                "from_army_id": "iris-army-alpha",
                "from_agent_id": "iris-receiver-01",
            },
        )
        second = client.post(
            "/api/ia2a/process",
            json={
                "message_id": "msg-route-process-once",
                "from_army_id": "iris-army-alpha",
                "from_agent_id": "iris-receiver-01",
            },
        )

        assert first.status_code == 200
        assert second.status_code == 200
        assert first.json()["duplicate"] is False
        assert second.json()["duplicate"] is True
        assert second.json()["emitted"] == []

    def test_auth_is_enforced_when_shared_secret_is_configured(self, monkeypatch):
        client = client_with_clean_store()
        monkeypatch.setenv("IA2A_SHARED_SECRET", "test-secret")
        try:
            envelope = sample_task_request("msg-auth-001")
            unauthorized_post = client.post("/api/ia2a/message", json=envelope)
            assert unauthorized_post.status_code == 401

            authorized_post = client.post(
                "/api/ia2a/message",
                headers={"x-ia2a-key": "test-secret"},
                json=envelope,
            )
            assert authorized_post.status_code == 200

            unauthorized_get = client.get(
                "/api/ia2a/messages",
                params={"armyId": "iris-army-alpha", "agentId": "iris-receiver-01"},
            )
            assert unauthorized_get.status_code == 401

            unauthorized_process = client.post(
                "/api/ia2a/process",
                json={
                    "message_id": "msg-auth-001",
                    "from_army_id": "iris-army-alpha",
                    "from_agent_id": "iris-receiver-01",
                },
            )
            assert unauthorized_process.status_code == 401

            authorized_process = client.post(
                "/api/ia2a/process",
                headers={"x-ia2a-key": "test-secret"},
                json={
                    "message_id": "msg-auth-001",
                    "from_army_id": "iris-army-alpha",
                    "from_agent_id": "iris-receiver-01",
                },
            )
            assert authorized_process.status_code == 200
        finally:
            monkeypatch.delenv("IA2A_SHARED_SECRET", raising=False)
