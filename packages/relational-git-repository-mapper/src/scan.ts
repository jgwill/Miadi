// The scan on Node lives in @medicine-wheel/developer-repository-mapping/node
// (P20). `readRepositoryCapabilities` takes a repository's own
// .miadi/capabilities.jsonl first, and falls back to its files.

export { readRepositoryCapabilities, scanRepository } from "@medicine-wheel/developer-repository-mapping/node";
export type { RepositoryCapabilities, ScanOptions, ScanResult } from "@medicine-wheel/developer-repository-mapping/node";
