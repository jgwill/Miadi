// Typed contract for the ironsilk `tide` runtime (`--format json` output).
//
// As of @miadi/tide-contract 0.2.0 the shared shapes live in the contract
// package (schema-first covenant: schema/tide-api.schema.json and its
// src/index.ts are edited in lockstep; jgwill/Miadi#378 tracks generating them
// instead of hand-syncing). This module re-exports them so `@miadi/tide`
// keeps its historical surface — including `TideSendKeysResult`, which is now
// a union discriminated on `multiplexer` (absent means "tmux", so pre-0.2.0
// producers and consumers compile unchanged).

export type {
  Multiplexer,
  TideAgentStatus,
  TerminalContext,
  WindowEvent,
  ContextSnapshot,
  TideTerminalTarget,
  TideTerminalsResult,
  TideDetectMatch,
  TideDetectResult,
  TidePeekResult,
  TideSteerResult,
  TideSendResult,
  TideTmuxSendKeysResult,
  TideHerdrSendKeysResult,
  TideSendKeysResult,
} from "@miadi/tide-contract"
