"""python -m miadi.llm models | ping: check the Langfuse AI Gateway from a shell."""

from __future__ import annotations

import argparse
import sys
import time

from .gateway import GatewayConfigError, TraceContext, create_message, list_models


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="python -m miadi.llm")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("models", help="list the model IDs the gateway key can call")
    ping = sub.add_parser("ping", help="send one short message and print the answer")
    ping.add_argument("--model", default="claude-haiku-5-5")
    ping.add_argument(
        "--prompt", default="Answer in one sentence: what does a gateway do?"
    )
    ping.add_argument("--max-tokens", type=int, default=1024)
    ping.add_argument("--trace-name", default="miadi-llm-ping")
    ping.add_argument(
        "--session-id", default=None, help="default: miadi-llm-ping-<yymmddHHMM>"
    )
    ping.add_argument("--tags", default="miadi-llm,ping")
    ping.add_argument("--environment", default=None)
    args = parser.parse_args(argv)

    try:
        if args.command == "models":
            for model_id in list_models():
                print(model_id)
            return 0
        session_id = args.session_id or f"miadi-llm-ping-{time.strftime('%y%m%d%H%M')}"
        trace = TraceContext(
            trace_name=args.trace_name,
            session_id=session_id,
            tags=args.tags,
            environment=args.environment,
        )
        answer = create_message(
            trace=trace,
            model=args.model,
            max_tokens=args.max_tokens,
            messages=[{"role": "user", "content": args.prompt}],
        )
    except GatewayConfigError as err:
        print(err, file=sys.stderr)
        return 2
    message = answer.message
    text = "".join(block.text for block in message.content if block.type == "text")
    print(text)
    print(
        f"model={message.model} stop_reason={message.stop_reason} "
        f"input_tokens={message.usage.input_tokens} output_tokens={message.usage.output_tokens} "
        f"session_id={session_id} trace_id={answer.trace_id} trace={answer.trace_address}",
        file=sys.stderr,
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
