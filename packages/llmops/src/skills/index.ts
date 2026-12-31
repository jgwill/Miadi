/**
 * `@miadi/llmops/skills`: how a skill goes from its author's workshop to the commons, and how it is
 * read there. The service is `createSkillService`; the registry, the ledger and who the factory
 * knows are handed to it. Node only.
 */

export { createSkillService, COMMONS_TAG } from "./service.js"
export type { CommonsSkill, ProposalView, ServedSkill, SkillActor, SkillService, SkillServiceDeps, WorkshopSkill } from "./service.js"
export { fileSkillLedger, memorySkillLedger, type SkillLedger } from "./ledger.js"
export { langfuseSkillRegistry, type LangfuseSkillRegistryOptions } from "./langfuse.js"
export { SkillRegistryError, type RegistrySkill, type RegistrySkillVersion, type SkillRegistry } from "./registry.js"
export { pinned, verifyVersion, type PinnedSkill, type SkillReference } from "./reference.js"
export { graduationsOf, parseProvenance, PROVENANCE_SCHEMA, proposalsOf, publishedOf } from "./lifecycle.js"
export type { Actor, Approval, BirthRecord, Candidate, GraduatedPart, Occurrence, Proposal, ProposalState, PublishedVersion, SkillEvent, SkillProvenance } from "./lifecycle.js"
export { fileDigest, packageDigest, parseSkillFrontmatter, providerFileHash, PROVENANCE_FILE, SKILL_FILE_EXTENSIONS, SKILL_LIMITS, SKILL_NAME_PATTERN, skillMd, skillPackage, type SkillFile, type SkillPackage } from "./package.js"
export { namesSomeone, personalIn, secretsIn, stripText, type DeclaredParameter, type KnownBeing, type Stripped, type StrippedKind, type StripOptions } from "./strip.js"
export * from "./permissions.js"
