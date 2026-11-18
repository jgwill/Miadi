/**
 * The address layer of the web surface: `miadi-chronicle:`, `miadi-ceremony:`,
 * `miadi-circle:` and `miadi-foundation:` parsing, the `{{ … }}` directive
 * pre-pass, and the text-level hints a page loads from.
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md. The implementation is
 * `@miadi/inquiry-weave/references`, the pure subpath the terminal, the MCP
 * and other hosts (the review service) share. This file was a 381-line copy
 * of it until jgwill/Miadi#713; every guard the app's reviews earned
 * (jgwill/Miadi#680, jgwill/Miadi#706) moved with the code.
 */

export {
  canonicalCapabilityRef,
  canonicalTmuxRef,
  capabilityCitation,
  capabilityOpenRoute,
  capabilityPageRoute,
  extractCapabilityUris,
  extractTmuxUris,
  isCapabilityUri,
  isTmuxUri,
  parseCapabilityUri,
  parseTmuxUri,
  tmuxCitation,
  tmuxCockpitRoute,
  tmuxHostMatches,
  tmuxOpenRoute,
  canonicalPersonRef,
  extractPersonUris,
  isPersonUri,
  parsePersonUri,
  personCitation,
  personRecordRoute,
  type ParsedPersonUri,
  artefactNodeId,
  artefactOpenRoute,
  canonicalArtefactRef,
  canonicalRiseRef,
  extractArtefactUris,
  extractRiseUris,
  isArtefactUri,
  isRiseUri,
  parseArtefactUri,
  parseRiseUri,
  MIADI_CHRONICLE_SCHEME,
  OPTION_PREFIX,
  isMiadiChronicleUri,
  parseMiadiChronicleUri,
  chronicleUrisBeforeQtRewrite,
  findDirectives,
  transformDirectives,
  extractChronicleUris,
  isWheelRefUri,
  canonicalWheelRef,
  parseWheelRefUri,
  expandWheelShortForm,
  extractWheelRefs,
  expandCeremonyPrefixes,
  isFoundationUri,
  parseFoundationUri,
  canonicalFoundationRef,
  foundationRoute,
  extractFoundationSlugs,
  linkBareReferences,
  EPISODE_FOUNDATION_SEGMENT,
} from "@miadi/inquiry-weave/references"

export type {
  ParsedArtefactUri,
  ParsedCapabilityUri,
  ParsedTmuxUri,
  ParsedRiseUri,
  ParsedChronicleUri,
  ParsedWheelRef,
  WheelRefKind,
  DirectiveMatch,
  ParsedFoundationUri,
} from "@miadi/inquiry-weave/references"
