# Receipt: Claude Code by default, Jev chooses the model (jgwill/Miadi#943)

Mission run_request:908e58dc-7fa9-4933-b836-5805c7e97fe2.

## Model names

`model-names.txt`: every name answered a real prompt on gaia with Claude Code 2.1.319, and `modelUsage` named the model that answered. An unknown name failed with exit 1. `--bare` answered "Not logged in" with `~/.claude` present, so a config directory does not prove a sign-in.

## Real Jev, no launch

`jev-dry-run.jsonl`: `routeModel` against jev-ai.pro, all four task types at both criticalities. 8 of 8 decided by Jev at 0.96 to 1, 239 to 736 ms, 0 credits. Before the fit notes, with the notes saying only what each model is, 4 of 4 answered below the 0.8 floor (0.37, 0.74, 0.54, 0.47) and every launch would have fallen back.

## Real launch

`launch-receipts.jsonl`: two sessions through `deliverFile` with the production launcher `claudeyolochronicle`, Remote Control on, a temporary factory folder and the real tmux server. Each answered, and each session was closed by its exact name afterwards.

| source | launch line | process | transcript | receipt |
|---|---|---|---|---|
| jev (implementation, normal, confidence 1) | `--model sonnet` | `claude ... --model sonnet --remote-control ...` | claude-sonnet-5-5 | match true |
| request | `--model haiku` | `claude ... --model haiku --remote-control ...` | claude-haiku-5-5 | match true |

## Not shown

A launch through a person's real approval. Only a person approves, so the first mission approved after the release is that proof, read with `mission_status`.
