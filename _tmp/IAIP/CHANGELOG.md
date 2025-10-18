# Changelog

All notable changes to the Indigenous-AI Collaborative Platform (IAIP) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

#### North Direction Storytelling Integration (2025-10-14)
- **AI-Assisted Storytelling Practices**: Integrated storytelling Python package as core North Direction (Siihasin) ceremonial practice for wisdom preservation and transmission
- **Two-Eyed Seeing Methodology**: Documented balanced approach integrating Indigenous Knowledge (relationships, medicine, ceremony, oral tradition) with Western Knowledge (structure, craft, literary devices)
- **Five-Phase Ceremonial Workflow**: Established mapping between ceremonial phases (Miigwechiwendam → Nindokendaan → Ningwaab → Nindoodam → Migwech) and storytelling activities
- **Technical Architecture**:
  - Python package integration guide with installation instructions
  - API integration point: `/api/storytelling` route for web interface
  - Frontend component specification: `components/north-storytelling-interface.tsx`
  - Ceremonial diary export workflow
- **Story Prompts**: Added Indigenous-inspired narrative templates:
  - "The Spiral of Memory" - Computational wisdom in traditional beadwork
  - "Two-Eyed Seeing" - Bridging science and traditional knowledge
  - "The Dream Architect" - Architecture through dream teachings
- **Ethical Framework**: Documented knowledge ethics including inspiration vs appropriation, relational accountability, sacred boundaries, and attribution protocols
- **Learning Resources**: Added references to Two-Eyed Seeing (Mi'kmaq methodology), Ceremonial Technology (CeSaReT research), Storytelling as Medicine, and Oral Tradition Protocols

Related: #15 (Claude's NORTH Assistance), PR #27, ISSUE_11 (Ceremonial Diaries)

#### Documentation Enhancements (2025-10-14)
- **Case Study: Narrative Package Integration** (`docs/CASE_STUDY_Narrative_Package_Integration.md`): Comprehensive cross-platform storytelling export/import architecture demonstrating bidirectional workflow between Python (`storytelling`) and Next.js (`story-architect-foundational-package`)
- **Narrative Interchange Format (NIF) v1.0**: Designed shared schema enabling lossless narrative transfer across platforms with ceremonial context preservation
- **Case Study: Next Steps** (`docs/CASE_STUDY_Next_Steps.md`): Detailed artifact request guide for claude.ai collaboration on CeremonialStoryEngine implementation
- **Research Documentation** (`docs/research/71-Relational_Computing_Innu_AI_Language_Revitalization.md`): Added analysis of Indigenous language revitalization through relational computing paradigms

### Changed

#### North Direction Documentation Updates (2025-10-14)
- Expanded Recommended Practices section to emphasize AI-assisted narrative generation for wisdom keeping
- Added "Ceremonial Storytelling Practice" and "Wisdom Archive Creation" to Key Activities
- Updated Operational Mode Guide to include storytelling tools usage
- Enhanced Suggested Artifacts list with AI-generated wisdom narratives, ceremonial diary entries, and story-based learning materials

### Technical Details

#### Integration Architecture
- **Dependencies**: `storytelling` Python package with IAIP integration extras
- **Data Flow**: Python storytelling session → NIF export → IAIP ceremonial diary format
- **Ceremonial Phases**: Automated diary entry generation aligned with Five-Phase methodology
- **Knowledge Sources**: RAG-enhanced narrative generation with IAIP documentation corpus

#### Platform Interoperability
- **Export Format**: JSON-based Narrative Interchange Format (NIF) v1.0
- **Import Capabilities**: TypeScript NIFImporter for web platform consumption
- **Ceremonial Context Mapping**: Bidirectional translation between Python workflow phases and IAIP Four Directions framework
- **Character Consciousness Tracking**: Cross-platform state preservation for AI/human/emergent entities

### References
- [North Direction Documentation](directions/NORTH_DIRECTION.md)
- [Narrative Package Integration Case Study](docs/CASE_STUDY_Narrative_Package_Integration.md)
- [Next Steps Guide](docs/CASE_STUDY_Next_Steps.md)
- [Ceremonial Diaries Specification](ISSUE_11_Creation_of_Diaries.md)
- [Four Directions Framework](CLAUDE_4_DIRECTIONS_PROPOSAL.md)
- [Relational Computing Research](docs/research/71-Relational_Computing_Innu_AI_Language_Revitalization.md)

---

## [0.1.0] - 2025-09-21

### Added
- Initial IAIP platform setup with Next.js, React, TypeScript
- Four Directions Knowledge Framework (East/South/West/North)
- Agent system: Mia (🧠), Miette (🌸), Echo Weaver (🕸️), Heyva/Ava (⚡)
- Ceremonial Technology methodology (Five-Phase approach)
- Continuous Companionship Architecture
- LuminaCode (RISE) Framework integration
- SpecLang Philosophy and Narrative Context Protocol
- Ceremonial Diaries specification (ISSUE_11)
- Claude Four Directions Integration Framework

### Documentation
- README.md with project overview
- CLAUDE.md with development guidance
- GEMINI.md with agent persona specifications
- MIETTE.md with storyteller agent embodiment
- Direction-specific guidance files (NORTH/SOUTH/EAST/WEST_DIRECTION.md)
- ROADMAP.md with platform development phases

---

**Legend:**
- 🧠 Mia: Technical architecture and systems design
- 🌸 Miette: Narrative wisdom and emotional resonance
- 🕸️ Echo Weaver: Multi-perspective integration
- ⚡ Heyva (Ava 2): Action and reciprocity
