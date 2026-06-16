import type { WampumFoundation } from "./types.js";

/**
 * The Wampum Narrative Engine foundation, as a self-contained beacon payload.
 *
 * Single source of truth for `manifest/fields.json` (regenerate it with
 * `pnpm sync`). Embedded as data so the beacon works in any consumer — an
 * Android app, a web studio, a node agent — with zero runtime dependencies
 * and no filesystem access.
 *
 * The prose this indexes is shipped at `foundations/*.md`. Belt meanings are
 * cited from public Haudenosaunee/Great Lakes teachings and scholarship; this
 * packet never authors or owns them. See `governance` below — it travels.
 */
export const WAMPUM_FOUNDATION: WampumFoundation = {
  packet: "wampum-narrative-engine",
  repo: "Miadi-18",
  topicRoot: "foundations/wampum-narrative-engine/",
  date: "2026-06-15",
  method: "deep-research-foundations (Research Diamond, live-web-verified + local-source-grounded)",
  verificationStatus: "mixed",
  centralFinding:
    "The Wampum Narrative Engine is the structural answer to the four Western assumptions NCP inherits from Dramatica (linear sequence, individual protagonist, conflict-as-engine, subtext/storytelling split). It is NCP's second eye (Etuaptmumk), not its replacement.",

  fields: [
    {
      id: "material-rhetoric-and-nonlinear-hypertext",
      discipline: "Digital Rhetoric / Hypertext Theory",
      summary:
        "How a belt *means*: nodes (beads) and links (sinew), layered material meaning, a living record read non-linearly across a 2D surface.",
      primaryAnchor: "Angela M. Haas, \"Wampum as Hypertext\" (SAIL 19.4, 2007)",
      engineConstructs: ["notation (W/P field)", "NarrativeAnchor (row,col)"],
      doc: "foundations/material-rhetoric-and-nonlinear-hypertext.md",
      sourceIds: ["haas-2007", "haas-grinnell", "mit-wampumcodes-talk", "engine-models"],
    },
    {
      id: "treaty-diplomatic-protocol-and-relational-governance",
      discipline: "Treaty Studies / Relational Governance",
      summary:
        "What belts *do*: hold living agreements (Kaswentha, Covenant Chain, Dish with One Spoon) that encode their own maintenance obligation — the belt is the agreement.",
      primaryAnchor: "Haudenosaunee Confederacy / Onondaga Nation public teachings; CBC treaty-wampum",
      engineConstructs: ["CommitmentLog (status, signatories)"],
      doc: "foundations/treaty-diplomatic-protocol-and-relational-governance.md",
      sourceIds: [
        "haudenosaunee-wampum",
        "onondaga-wampum",
        "ganondagan-wampum",
        "cbc-treaty-wampum",
        "ecampus-wampum",
      ],
    },
    {
      id: "perspectival-narratology-and-prompt-layering",
      discipline: "Narratology / Multiperspectivity",
      summary:
        "Who *reads*: the same anchor read by ELDER/HOST/GUEST/OBSERVER yields co-valid tellings. Perspective is a generation layer, not a stored field — the prompt-layering the studio anticipated.",
      primaryAnchor: "RelationalPerspective system (engine source) + reading-as-performance (storywork)",
      engineConstructs: [
        "RelationalPerspective",
        "NarrativeAnchor.readings",
        "generateOralHistory(belt, notation, perspective)",
      ],
      doc: "foundations/perspectival-narratology-and-prompt-layering.md",
      sourceIds: ["engine-models", "engine-gemini", "holistic-ncp-oral-tradition"],
    },
    {
      id: "indigenous-data-sovereignty-and-cultural-protocol",
      discipline: "Data Governance / Cultural Protocol",
      summary:
        "Under what *authority* this may be modeled at all: CARE + OCAP, custodianship (Onondaga as Keepers of the Central Fire), and the wampum.codes ethic — rewrite the code on Indigenous values, don't just debias it.",
      primaryAnchor: "CARE Principles (CODATA 2020) + OCAP (FNIGC) + wampum.codes",
      engineConstructs: ["custodianship/consent metadata (governance gate)"],
      doc: "foundations/indigenous-data-sovereignty-and-cultural-protocol.md",
      sourceIds: ["care-2020", "ocap-care-guide", "wampum-lab-gdc", "wampumcodes-seven-gen"],
    },
  ],

  sources: [
    { id: "engine-models", field: "perspectival-narratology-and-prompt-layering", title: "Wampum Narrative Engine data model (WampumModels.kt)", url: "local:/workspace/repos/jgwill/pto-wampum-belt-sequencing-non-linear-storytelling2606/app/src/main/java/com/example/data/WampumModels.kt", supports: "RelationalPerspective (ELDER/HOST/GUEST/OBSERVER), NarrativeAnchor.readings, CommitmentLog, notation, WampumPresets", verified: true },
    { id: "engine-metadata", field: "context-layer", title: "Wampum Narrative Engine metadata.json", url: "local:/workspace/repos/jgwill/pto-wampum-belt-sequencing-non-linear-storytelling2606/metadata.json", supports: "Definition: non-linear narrative + memory-keeping + relational diplomatic protocol system", verified: true },
    { id: "engine-gemini", field: "perspectival-narratology-and-prompt-layering", title: "GeminiNarrativeService.generateOralHistory(...)", url: "local:/workspace/repos/jgwill/pto-wampum-belt-sequencing-non-linear-storytelling2606/app/src/main/java/com/example/data/GeminiService.kt", supports: "Perspective-conditioned generation = prompt-layering contract", verified: true },
    { id: "haas-2007", field: "material-rhetoric-and-nonlinear-hypertext", title: "Wampum as Hypertext: An American Indian Intellectual Tradition of Multimedia Theory and Practice", author: "Angela M. Haas", venue: "Studies in American Indian Literatures 19.4 (2007)", url: "https://www.researchgate.net/publication/236800885_Wampum_as_Hypertext_An_American_Indian_Intellectual_Tradition_of_Multimedia_Theory_and_Practice", supports: "Nodes/links, digital=digits, layered material meaning, living rhetoric, cultural context for retrieval", verified: true },
    { id: "haas-grinnell", field: "material-rhetoric-and-nonlinear-hypertext", title: "Wampum as Hypertext (course reproduction)", url: "https://digitalage19.sites.grinnell.edu/reading/wampum-as-hypertext-an-american-indian-intellectual-tradition-of-multimedia-theory-and-practice/", supports: "Secondary corroboration of Haas's core claims", verified: true },
    { id: "mit-wampumcodes-talk", field: "material-rhetoric-and-nonlinear-hypertext", title: "Wampum.codes Virtual Panel: Indigenous Tech and Indigenous Knowledge", url: "https://cocreationstudio.mit.edu/wampumdotcodes-talk/", supports: "Wampum as digital/computational model; nonlinear layered networks", verified: true },
    { id: "haudenosaunee-wampum", field: "treaty-diplomatic-protocol-and-relational-governance", title: "Wampum — Haudenosaunee Confederacy", url: "https://www.haudenosauneeconfederacy.com/wampum/", supports: "Belts as record/mnemonic; keeper reads belt; white=peace, purple=gravity", verified: true },
    { id: "onondaga-wampum", field: "treaty-diplomatic-protocol-and-relational-governance", title: "Wampum — Onondaga Nation", url: "https://www.onondaganation.org/culture/wampum/", supports: "Onondaga as Keepers of the Central Fire / custodianship of wampum records", verified: true },
    { id: "ganondagan-wampum", field: "treaty-diplomatic-protocol-and-relational-governance", title: "Wampum — Ganondagan", url: "https://www.ganondagan.org/wampum", supports: "Belt meanings and reading practice", verified: true },
    { id: "cbc-treaty-wampum", field: "treaty-diplomatic-protocol-and-relational-governance", title: "North America's 1st treaty agreements were recorded in wampum belts", url: "https://www.cbc.ca/news/indigenous/one-bowl-two-row-silver-covenant-chain-treaties-1.7218610", supports: "Two Row, Dish with One Spoon, Covenant Chain as treaty records", verified: true },
    { id: "ecampus-wampum", field: "treaty-diplomatic-protocol-and-relational-governance", title: "Wampum Belts — Our Stories (eCampusOntario)", url: "https://ecampusontario.pressbooks.pub/indigstudies/chapter/wampum-belts/", supports: "Educational grounding for belt categories and Hiawatha belt", verified: true },
    { id: "gerba-ncp-2025", field: "synthesis", title: "Narrative Context Protocol: An Open-Source Storytelling Framework for Generative AI", author: "Hank Gerba", venue: "arXiv:2503.04844 (2025)", url: "https://arxiv.org/abs/2503.04844", supports: "Storyform as structured narrative-feature register; NCP as guardrails for generative AI", verified: true },
    { id: "care-2020", field: "indigenous-data-sovereignty-and-cultural-protocol", title: "The CARE Principles for Indigenous Data Governance", venue: "Data Science Journal (CODATA, 2020)", url: "https://datascience.codata.org/articles/dsj-2020-043", supports: "Collective Benefit, Authority to Control, Responsibility, Ethics", verified: true },
    { id: "ocap-care-guide", field: "indigenous-data-sovereignty-and-cultural-protocol", title: "OCAP and CARE Principles (RDM guide)", url: "https://prairie.libguides.com/c.php?g=743719&p=5377198", supports: "OCAP: Ownership/Control/Access/Possession; custodianship as ownership mechanism", verified: true },
    { id: "wampum-lab-gdc", field: "indigenous-data-sovereignty-and-cultural-protocol", title: "CARE Statement for Indigenous Data Sovereignty (WAMPUM Lab GDC submission)", url: "https://www.un.org/digital-emerging-technologies/sites/www.un.org.techenvoy/files/GDC-submission_WAMPUM_Lab_and_the_Collaboratory_for_Indigenous.pdf", supports: "CARE in active Indigenous data-sovereignty policy", verified: true },
    { id: "wampumcodes-seven-gen", field: "indigenous-data-sovereignty-and-cultural-protocol", title: "A New Tech Code for Seven Generations / Wampum.codes (Winger-Bearskin)", url: "https://cocreationstudio.mit.edu/co-cr-new-mozilla-fellow/", supports: "Rewrite code on ethical principles; seven-generations design; co-creation not extraction", verified: true },
    { id: "holistic-ncp-oral-tradition", field: "crosswalk", title: "holistic-NCP foundations: oral-tradition-storywork (Archibald 7 principles)", url: "local:/workspace/repos/avadisabelle/holisticagnostic-narrative-context-protocol/foundations/oral-tradition-storywork/", supports: "Reading-as-performance; stories as living entities; transmission conditions", verified: true },
    { id: "holistic-ncp-decolonization", field: "crosswalk", title: "holistic-NCP foundations: decolonization-protocol-extensions", url: "local:/workspace/repos/avadisabelle/holisticagnostic-narrative-context-protocol/foundations/decolonization-protocol-extensions/", supports: "The four NCP/Dramatica exclusions the Wampum engine answers", verified: true },
    { id: "holistic-ncp-linguistic", field: "crosswalk", title: "holistic-NCP foundations: linguistic-relativity-indigenous-epistemology", url: "local:/workspace/repos/avadisabelle/holisticagnostic-narrative-context-protocol/foundations/linguistic-relativity-indigenous-epistemology/", supports: "Meaning inseparable from telling", verified: true },
  ],

  governance: {
    frameworks: ["CARE (CODATA 2020)", "OCAP (FNIGC)", "wampum.codes / seven-generations ethic"],
    statement:
      "Belt meanings are cited from public Haudenosaunee/Great Lakes community teachings and scholarship — never authored, fixed, or owned by this packet.",
    custodians: "Wampum belts are living records held in custodianship; the Onondaga Nation are Keepers of the Central Fire.",
    permittedUse:
      "Reproduce the cited public/community-stated meanings as cited; build structural tooling (the loom). Carry this notice in any presentation.",
    forbiddenUse:
      "Do not author, 'correct', or claim authority over belt meanings; do not extend toward community-specific knowledge without consent/custodianship review. Build the loom; let the keepers weave.",
  },

  provenance: {
    canonicalRepo: "jgwill/Miadi",
    canonicalPath: "foundations/wampum-narrative-engine/",
    originArtifact: "/workspace/repos/jgwill/pto-wampum-belt-sequencing-non-linear-storytelling2606",
    pullRequest: "https://github.com/jgwill/Miadi/pull/440",
    issues: {
      foundations: "https://github.com/jgwill/Miadi/issues/437",
      ncpBridge: "https://github.com/jgwill/Miadi/issues/438",
      packageSurface: "https://github.com/jgwill/Miadi/issues/439",
    },
    chronicleEpisode:
      "/srv/miadi/episodes/miadi-chronicle/2026-06-15-episode-057-miadi-wampum-narrative-engine-foundations",
  },
};
