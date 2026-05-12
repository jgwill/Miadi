from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

from miadi_py.routes import ia2a as ia2a_routes
from miadi_py.routes.ia2a import router as ia2a_router
from miadi_py.ia2a import IA2AInboxStore
from miadi_py.hermes_ia2a_adapter import FastAPITestTransport, HermesIA2AAdapter


app = FastAPI()
app.include_router(ia2a_router, prefix="/api/ia2a")


def client_with_clean_store() -> TestClient:
    ia2a_routes.store = IA2AInboxStore(local_army_id="iris-army-alpha")
    return TestClient(app)


def make_adapter(tmp_path: Path, client: TestClient) -> HermesIA2AAdapter:
    db_path = tmp_path / "hermes_ia2a.db"
    transport = FastAPITestTransport(client)
    return HermesIA2AAdapter(
        local_army_id="hermes-army-alpha",
        local_agent_id="hermes-planner-01",
        db_path=str(db_path),
        transport=transport,
    )


class TestHermesIA2AAdapter:
    def test_send_task_request_to_miadi_receiver(self, tmp_path: Path):
        client = client_with_clean_store()
        adapter = make_adapter(tmp_path, client)

        envelope, response = adapter.send_task_request(
            to_army_id="iris-army-alpha",
            to_agent_id="iris-receiver-01",
            payload={"task": "Say hello from Hermes"},
        )

        assert envelope["type"] == "task_request"
        assert response["ok"] is True
        assert response["accepted"] is True
        assert response["status"] == "queued"

        queued = client.get(
            "/api/ia2a/messages",
            params={
                "armyId": "iris-army-alpha",
                "agentId": "iris-receiver-01",
                "inbox": "default",
            },
        ).json()
        assert len(queued["messages"]) == 1
        assert queued["messages"][0]["message_id"] == envelope["message_id"]

    def test_poll_inbox_captures_ack_and_task_result(self, tmp_path: Path):
        client = client_with_clean_store()
        adapter = make_adapter(tmp_path, client)

        envelope, _ = adapter.send_task_request(
            to_army_id="iris-army-alpha",
            to_agent_id="iris-receiver-01",
            payload={"task": "Say hello from Hermes"},
        )

        processed = client.post(
            "/api/ia2a/process",
            json={
                "message_id": envelope["message_id"],
                "from_army_id": "iris-army-alpha",
                "from_agent_id": "iris-receiver-01",
            },
        )
        assert processed.status_code == 200

        messages = adapter.poll_inbox()
        types = [message["type"] for message in messages]

        assert types == ["ack", "task_result"]
        correlated = adapter.correlated_replies(envelope["message_id"])
        assert [message["type"] for message in correlated] == ["ack", "task_result"]
        assert all(message["trace_id"] == envelope["trace_id"] for message in correlated)
        assert all(message["reply_to"] == envelope["message_id"] for message in correlated)

    def test_sqlite_state_survives_adapter_restart(self, tmp_path: Path):
        client = client_with_clean_store()
        db_path = tmp_path / "hermes_ia2a.db"
        transport = FastAPITestTransport(client)

        first = HermesIA2AAdapter(
            local_army_id="hermes-army-alpha",
            local_agent_id="hermes-planner-01",
            db_path=str(db_path),
            transport=transport,
        )
        envelope, _ = first.send_task_request(
            to_army_id="iris-army-alpha",
            to_agent_id="iris-receiver-01",
            payload={"task": "Persist me"},
        )
        client.post(
            "/api/ia2a/process",
            json={
                "message_id": envelope["message_id"],
                "from_army_id": "iris-army-alpha",
                "from_agent_id": "iris-receiver-01",
            },
        )
        first.poll_inbox()
        first.close()

        second = HermesIA2AAdapter(
            local_army_id="hermes-army-alpha",
            local_agent_id="hermes-planner-01",
            db_path=str(db_path),
            transport=transport,
        )
        outbound = second.get_message(envelope["message_id"])
        correlated = second.correlated_replies(envelope["message_id"])

        assert outbound is not None
        assert outbound["direction"] == "outbound"
        assert [message["type"] for message in correlated] == ["ack", "task_result"]
        second.close()

    def test_duplicate_polling_does_not_duplicate_local_storage(self, tmp_path: Path):
        client = client_with_clean_store()
        adapter = make_adapter(tmp_path, client)

        envelope, _ = adapter.send_task_request(
            to_army_id="iris-army-alpha",
            to_agent_id="iris-receiver-01",
            payload={"task": "Poll twice"},
        )
        client.post(
            "/api/ia2a/process",
            json={
                "message_id": envelope["message_id"],
                "from_army_id": "iris-army-alpha",
                "from_agent_id": "iris-receiver-01",
            },
        )

        first = adapter.poll_inbox()
        second = adapter.poll_inbox()

        assert [message["type"] for message in first] == ["ack", "task_result"]
        assert second == []
        assert len(adapter.correlated_replies(envelope["message_id"])) == 2
