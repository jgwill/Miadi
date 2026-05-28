/**
 * @miadi A2A v2 — runtime coordination layer.
 *
 * - `A2ACoordinator` — typed send/inbox/reply/ack over the Redis broker.
 * - `A2AModule`      — base runtime for any module that wants to serve interfaces.
 *
 * Contracts live in `@miadi/a2a-contracts` (published).
 * Transport is the v1 broker in `lib/a2a-message-broker.ts`.
 * Spec: `rispecs/a2a/06-hawk-inspired-next-gen.spec.md`.
 */

export { A2ACoordinator } from "./coordinator"
export type { TypedEnvelope, SendOptions, ModuleAddress } from "./coordinator"
export { A2AModule } from "./module"
export type { Handler, HandlerContext, HandlerResult, ModuleOptions } from "./module"
