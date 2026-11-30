import pytest

from miadi.llm import (
    GatewayConfig,
    GatewayConfigError,
    TraceContext,
    anthropic_client,
    chat_model,
    gateway_model,
    trace_address,
)

ENV = {
    "LANGFUSE_GATEWAY_HOST": "https://gateway.example.test/",
    "LANGFUSE_GATEWAY_KEY": "sk-lf-gw-secret",
}


def test_from_env_names_the_missing_variables_and_never_a_value():
    with pytest.raises(GatewayConfigError) as err:
        GatewayConfig.from_env({"LANGFUSE_GATEWAY_KEY": "sk-lf-gw-secret"})
    assert "LANGFUSE_GATEWAY_HOST" in str(err.value)
    assert "sk-lf-gw-secret" not in str(err.value)


def test_anthropic_base_url_has_the_route_and_no_v1():
    config = GatewayConfig.from_env(ENV)
    assert config.anthropic_base_url == "https://gateway.example.test/anthropic"


def test_repr_hides_the_key():
    assert "sk-lf-gw-secret" not in repr(GatewayConfig.from_env(ENV))


def test_trace_headers():
    trace = TraceContext(
        trace_name="storytelling",
        session_id="s-1",
        environment="dev",
        tags="storytelling, probe,storytelling,",
        metadata={"repo": "jgwill/storytelling", "note": "a,b"},
    )
    assert trace.headers() == {
        "langfuse-trace-name": "storytelling",
        "langfuse-session-id": "s-1",
        "langfuse-environment": "dev",
        "langfuse-tags": "storytelling,probe",
        "langfuse-metadata": "repo:jgwill%2Fstorytelling,note:a%2Cb",
    }


def test_labels_are_percent_encoded_like_encodeURIComponent_and_capped():
    headers = TraceContext(
        trace_name="Tisserande — chapitre 1 (draft)", tags=["a b"]
    ).headers()
    assert (
        headers["langfuse-trace-name"]
        == "Tisserande%20%E2%80%94%20chapitre%201%20(draft)"
    )
    assert headers["langfuse-tags"] == "a%20b"
    assert (
        len(TraceContext(trace_name="x" * 500).headers()["langfuse-trace-name"]) == 200
    )


def test_model_ids_and_trace_address_match_the_typescript_twin():
    assert gateway_model("claude-haiku-5-5") == "anthropic:claude-haiku-5-5"
    assert (
        gateway_model("anthropic-prod:claude-haiku-5-5")
        == "anthropic-prod:claude-haiku-5-5"
    )
    assert trace_address("abc") == "miadi-tracing:eng/trace/abc"


def test_empty_trace_sends_no_header():
    assert TraceContext().headers() == {}


def test_metadata_key_with_colon_is_refused():
    with pytest.raises(ValueError):
        TraceContext(metadata={"a:b": "c"}).headers()


def test_anthropic_client_points_at_the_gateway():
    pytest.importorskip("anthropic")
    client = anthropic_client(
        GatewayConfig.from_env(ENV), TraceContext(session_id="s-1")
    )
    assert str(client.base_url).rstrip("/") == "https://gateway.example.test/anthropic"
    assert client.api_key == "sk-lf-gw-secret"
    assert client.default_headers["langfuse-session-id"] == "s-1"


def test_chat_model_points_at_the_gateway():
    pytest.importorskip("langchain_anthropic")
    llm = chat_model(
        "claude-haiku-5-5", GatewayConfig.from_env(ENV), TraceContext(trace_name="t")
    )
    assert llm.model == "anthropic:claude-haiku-5-5"
    assert llm.anthropic_api_url == "https://gateway.example.test/anthropic"
    assert llm.default_headers == {"langfuse-trace-name": "t"}
    assert llm.max_tokens == 16000
