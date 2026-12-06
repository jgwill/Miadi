# 05 · Export

## For an agent that needs Claude from Python

```bash
pip install 'miadi[llm]'            # or 'miadi[langchain]' for ChatAnthropic
export LANGFUSE_GATEWAY_HOST=...    # e.g. https://gateway.cloud.langfuse.com
export LANGFUSE_GATEWAY_KEY=...     # a gateway key, never a provider key
python -m miadi.llm ping            # prints the answer and miadi-tracing:eng/trace/<id>
```

Use `create_message` when the trace id matters, `chat_model` inside LangChain or LangGraph code.
Choose a `trace_name` that says what the call serves and a `session_id` that groups one piece of work.

## For storytelling users

```bash
pip install 'storytelling[gateway]'
```

Set any role's model to `langfuse-gateway://claude-haiku-5-5` (or another id from
`python -m miadi.llm models`).

## Gates that prove it works

| gate | command | passes when |
|---|---|---|
| unit, miadi | `pytest packages/miadi/py/tests` | all pass, no network |
| unit, storytelling | `pytest tests/test_llm_providers_gateway.py` | all pass, no network |
| live | `python -m miadi.llm ping --session-id <id>` | exit 0 and a trace id printed |
| trace landed | `GET /api/public/v2/observations` with a `sessionId` filter, Engineering project keys | one `GENERATION`, `projectId` `cmkgjoccm032ead07e60y4vcl`, `traceId` equal to the printed one |

## Not recorded yet

No Chronicle episode prompted this export, so no `episode.yaml` lists it.
