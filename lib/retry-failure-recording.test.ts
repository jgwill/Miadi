/**
 * Focused unit test for the retry-failure-recording helper.
 *
 * Proves the semantic gap identified in loop-6 code review:
 *   shadow() never throws, so `retryFailure.recorded: true` was silently emitted
 *   even when the Neon durable shadow write failed.
 *
 * Run:
 *   node --experimental-transform-types --test lib/retry-failure-recording.test.ts
 *
 * Ref: jgwill/Miadi#239, jgwill/Miadi#241, jgwill/Miadi#245
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { recordRetryFailureWithShadow } from "./retry-failure-recording.ts"

// ── the dishonest case: Neon fails silently, must surface as shadowRecorded: false ──

test("shadowRecorded is false when Neon write fails", async () => {
  const redisWrite = async () => {}
  const neonWrite = async (): Promise<void> => {
    throw new Error("Neon connection failed")
  }

  const result = await recordRetryFailureWithShadow(redisWrite, neonWrite)

  assert.equal(result.recorded, true, "recorded must reflect the canonical Redis write (succeeded)")
  assert.equal(result.shadowRecorded, false, "shadowRecorded must be false when Neon write throws")
})

// ── the clean case: both writes succeed ──

test("shadowRecorded is true when both writes succeed", async () => {
  const redisWrite = async () => {}
  const neonWrite = async () => {}

  const result = await recordRetryFailureWithShadow(redisWrite, neonWrite)

  assert.equal(result.recorded, true)
  assert.equal(result.shadowRecorded, true)
})

// ── Redis failure: must propagate so the caller catch block fires ──

test("throws when canonical Redis write fails", async () => {
  const redisWrite = async (): Promise<void> => {
    throw new Error("Redis connection refused")
  }
  const neonWrite = async () => {}

  await assert.rejects(
    () => recordRetryFailureWithShadow(redisWrite, neonWrite),
    { message: "Redis connection refused" },
    "Redis failure must propagate so the caller's catch sets recorded: false",
  )
})
