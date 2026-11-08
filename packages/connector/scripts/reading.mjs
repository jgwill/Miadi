#!/usr/bin/env node
// The host, not a source/review/request, configures the trusted runtime adapter module.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { ReadingWorkflow } from "../dist/reading/workflow.js";
import { configFromEnv } from "../dist/config.js";
import { reviewAdapter, literatureVerifier } from "../dist/reading/adapters.js";

const [operation, requestId] = process.argv.slice(2);
if (!["run", "import", "status"].includes(operation) || !requestId) {
  console.error("usage: reading.mjs run|import <approved-run-request-id> | status <reading:id>");
  process.exit(2);
}
const config = configFromEnv();
const service = reviewAdapter(config.reviewUrl, config.reviewToken);
const unavailable = { id: "unconfigured", available: false, external: false, media: false, max_cost_usd: 0, method: "unconfigured", idempotent: true };
const blocked = async () => { throw new Error("No trusted reading provider is configured"); };
let runtime = { providers: { transcript: unavailable, v1: unavailable, academic: unavailable, reflective: unavailable }, acquire: blocked, generateV1: blocked, generateSurvey: blocked, generateReflection: blocked };
if (operation !== "status" && process.env.MIADI_READING_ADAPTER) {
  const adapter = await import(pathToFileURL(resolve(process.env.MIADI_READING_ADAPTER)).href);
  runtime = await adapter.createReadingRuntime();
}
const adapters = { ...runtime, ...service, verifySource: literatureVerifier((process.env.MIADI_READING_LITERATURE_HOSTS ?? "www.w3.org").split(",").filter(Boolean)) };
if (operation === "import") adapters.atomicImport = await service.discoverAtomicImport();
const workflow = new ReadingWorkflow(config.stateDir, adapters);
try {
  const result = operation === "status" ? { workflow_id: requestId, receipts: workflow.receipts(requestId) } : operation === "import" ? await workflow.importApproved(requestId) : await workflow.run(requestId);
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  if (result.status && !["awaiting_editorial_decision", "imported"].includes(result.status)) process.exitCode = 1;
} catch (error) {
  process.stdout.write(JSON.stringify({ status: error.status ?? "failed_retryable", next_action: error.next_action ?? "Inspect the trusted adapter and configuration; no provider fallback was attempted." }) + "\n");
  process.exitCode = 1;
}
