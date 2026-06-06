import type { ConsultationPeekEntry } from './consultation-peek'

export const CONSULTATION_PEEK_FIXTURES: ConsultationPeekEntry[] = [
  {
    title: 'Governance router refresh',
    lane: 'governance-router',
    sessionKey: 'kherix-gaia-governance-router',
    traceId: 'trace:governance-router:260518-lane-refresh',
    state: 'PrFeedbackReady',
    summary:
      'Governance memo, issue crosswalk, and branch hints are ready for local consolidation.',
    linkedArtifacts: [
      './.hermes/artifacts/miadi-agent-runtime-250/coordination-board.md',
      './.hermes/artifacts/miadi-agent-runtime-250/v0-claude-starter-packet.md',
      './.hermes/artifacts/miadi-agent-runtime-250/packets/governance-router.txt',
    ],
    issueAnchors: ['jgwill/Miadi#250', 'jgwill/Miadi#256', 'jgwill/Miadi#261'],
  },
  {
    title: 'Chronicle / PDE / provenance convergence',
    lane: 'chronicle-pde-provenance',
    sessionKey: 'kherix-gaia-chronicle-pde-provenance',
    traceId: 'trace:chronicle-pde-provenance:260518-id-contract',
    state: 'ModelingDraftReady',
    summary:
      'ID shapes, trace-link rules, and the convergence issue draft are ready to be codified locally.',
    linkedArtifacts: [
      './.hermes/artifacts/miadi-agent-runtime-250/v0-claude-starter-packet.md',
      './.hermes/artifacts/miadi-agent-runtime-250/packets/chronicle-pde-provenance.txt',
      './.hermes/artifacts/miadi-agent-runtime-250/coordination-board.md',
    ],
    issueAnchors: ['jgwill/Miadi#250', 'jgwill/Miadi#261', 'jgwill/Miadi#239'],
  },
  {
    title: 'Visible modeling surface handoff',
    lane: 'smcraft-modeling-surface',
    sessionKey: 'kherix-gaia-smcraft-modeling-surface',
    traceId: 'trace:smcraft-modeling-surface:260518-visible-surface',
    state: 'VisibleSurfaceReady',
    summary:
      'The peek-first consultation handoff is ready for review and a bounded implementation wedge.',
    linkedArtifacts: [
      './.hermes/artifacts/miadi-agent-runtime-250/coordination-board.md',
      './.hermes/artifacts/miadi-agent-runtime-250/packets/smcraft-modeling-surface.txt',
      './.hermes/codex-wave/consultation-peek/PROMPT.txt',
    ],
    issueAnchors: ['jgwill/Miadi#250', 'jgwill/Miadi#256', 'jgwill/Miadi#261', 'jgwill/Miadi#239'],
  },
]
