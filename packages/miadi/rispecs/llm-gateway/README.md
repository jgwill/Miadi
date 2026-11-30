# llm-gateway — Claude through the Langfuse AI Gateway, from Python

**Desired outcome.** A Miadi Factory agent, or a package such as `storytelling`, calls Claude with one
import and two environment variables, and every call is a trace in the WinterSolstice / Engineering
Langfuse project (`cmkgjoccm032ead07e60y4vcl`), with a name, a session and tags the agent chose.

**Status.** Phase 1 built and published: `miadi.llm` in the `miadi` Python package (0.2.0), and the
`langfuse-gateway://` scheme in `storytelling` (1.0.1). See `STATUS.md`.

## Reading order

| file | phase | holds |
|---|---|---|
| `01-reverse-engineer.md` | R | what exists: the TypeScript twin, the gateway's contract, storytelling's providers, what the probes showed |
| `02-intent.md` | I | desired outcome, current reality, and what moves one toward the other |
| `llm-gateway.kin.md` | I | relatives and what each relationship asks of us |
| `llm-gateway.spec.md` | S | the provider contract in prose, the parity decision, and the integration proposals `O1` to `O3` |
| `05-export.md` | E | how the next builder or agent takes it up, and the gates that prove it works |
| `STATUS.md` | ↺ | what is built, what is not yet |

Origin: request `2611290936` (Guillaume), decomposed as PDE `9b1cf1b6-2e5d-4ae8-95e3-239b1f1d7a90`
in `jgwill/storytelling` `.pde/2611300631--9b1cf1b6-2e5d-4ae8-95e3-239b1f1d7a90/`.
