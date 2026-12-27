// Public barrel for @miadi/hooks-gateway — the SPEC.md first slice.

export {
  MemoryLedger,
  type GatewayLedger,
  type LedgerEntry,
  type LedgerRecordOutcome
} from "./ledger";

export {
  createGateway,
  type Gateway,
  type GatewayOptions,
  type GatewayReceipt,
  type StreamPublisher
} from "./server";

// Durable, in-process receiving for an ingress on one host (jgwill/Miadi#995)
export { receiveEnvelope, envelopeProblems } from "./receive";
export { JsonlLedger } from "./jsonl-ledger";
export { inboxPublisher, type Subscription } from "./inbox";

// Companions' seats as subscribers, each by a file of its own (jgwill/Miadi#1461)
export {
  SEAT_LEASE_DAYS,
  SEAT_SUBSCRIPTIONS_SCHEMA,
  linesThatHear,
  readSeats,
  seatPublisher,
  type Seat,
  type SeatLine,
  type SeatMayRead
} from "./seats";

export { createLogWorker, type LogWorker } from "./worker";

export { httpSink, postEnvelope, type HttpSinkOptions } from "./sink";
