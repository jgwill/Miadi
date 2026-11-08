// Synthetic evidence only. No media, literature, review or model service is contacted.
export const video = "SYNTHETIC01";
export const transcript = {
  video_id: video,
  kind: "captions", channel: "video", text: "[00:00] Speaker ?: A saved record can help us ask who may reuse it.\n",
  language: "en", locator: "fixture:authorized-captions", provider: "fixture", caption_kind: "manual",
  fetched_at: "2026-11-04T14:00:00.000Z", rights: "Synthetic source, authorized for tests",
  timestamp_granularity: "segment", alignment_status: "unknown", speaker_status: "unknown",
  segments: [{ start_ms: 0, end_ms: 5000, text: "A saved record can help us ask who may reuse it." }],
};
export const initial = "# Synthetic Reading\r\n\r\n## Summary\r\n\r\nA record prompts a question about reuse.\r\n\r\n## Aspects\r\n\r\nKeep this **author text** and `code` exact.\r\n\r\n```md\r\n## Summary\r\n```\r\n";
export const sourceText = "Synthetic literature fixture: provenance records derivation but cannot establish the truth of an interpretation.";
export function createReadingRuntime() {
  const p = { id: "fixture", available: true, external: false, media: false, max_cost_usd: 0, method: "synthetic", idempotent: true };
  return {
    providers: { transcript: { ...p }, v1: { ...p }, academic: { ...p }, reflective: { ...p } },
    acquire: async () => structuredClone(transcript),
    generateV1: async () => ({ markdown: initial, model: "fixture-generator", claims: [{ category: "transcript_supported", claim: "Reuse is questioned", at_ms: 0 }] }),
    generateSurvey: async () => ({ model: "fixture-generator", fields: [{ name: "Provenance studies (synthetic)", body: "Provenance identifies derivation. The source's reuse question asks what the saved record can establish. A trace alone cannot settle a claim's truth.", at_ms: 0, question: "Who can authorize reuse?", limitation: "Synthetic demonstration; no academic reading is claimed.", source_ids: ["F1"] }], sources: [{ id: "F1", title: "Synthetic literature fixture", url: "https://fixtures.invalid/provenance", excerpt: sourceText, claim: "Derivation differs from interpretive truth." }] }),
    generateReflection: async () => ({ model: "fixture-generator", dialogue: [{ voice: "Ava", text: "What must a later reader learn before reusing this record?" }, { voice: "Mia", text: "We could compare what the trace preserves with what a person can explain, then ask whose authorization is missing." }], synthesis: "A useful method combines reconstructing a record's derivation with asking a person how they understand its reuse. The two observations can disagree; that disagreement becomes evidence to examine.", methods: [{ question: "Can lineage convey permission?", method: "Compare an artifact trace and an interview about reuse.", evidence: "A permission matrix and the author's account.", contradiction: "A complete trace may still leave authority unknown." }], hypothesis: "More durable records can improve reconstruction while leaving authority unresolved." }),
  };
}
