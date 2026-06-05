import { describe, it } from 'node:test'
import * as assert from 'node:assert/strict'

import {
  CONSULTATION_FLOW,
  buildConsultationPeekModel,
  getNextConsultationState,
  isConsultationState,
  type ConsultationPeekEntry,
} from './consultation-peek'

describe('consultation peek helpers', () => {
  it('keeps the consultation lifecycle in the agreed order', () => {
    assert.deepEqual(CONSULTATION_FLOW, [
      'ConsultationNeeded',
      'ConsultationInProgress',
      'ConsultationCaptured',
      'ModelingDraftReady',
      'VisibleSurfaceReady',
      'PrFeedbackReady',
      'Implementing',
      'ClosedWithArtifact',
    ])
  })

  it('recognizes known consultation states only', () => {
    assert.equal(isConsultationState('VisibleSurfaceReady'), true)
    assert.equal(isConsultationState('unknown'), false)
  })

  it('returns the next consultation state when one exists', () => {
    assert.equal(getNextConsultationState('VisibleSurfaceReady'), 'PrFeedbackReady')
    assert.equal(getNextConsultationState('ClosedWithArtifact'), null)
  })

  it('builds a peek model with timeline status and linked counts', () => {
    const entry: ConsultationPeekEntry = {
      title: 'Visible modeling surface handoff',
      lane: 'smcraft-modeling-surface',
      sessionKey: 'kherix-gaia-smcraft-modeling-surface',
      traceId: 'trace:smcraft-modeling-surface:260518-visible-surface',
      state: 'VisibleSurfaceReady',
      summary: 'Peek-first handoff package is ready for review and delegation.',
      linkedArtifacts: [
        './.hermes/artifacts/miadi-agent-runtime-250/coordination-board.md',
        './.hermes/artifacts/miadi-agent-runtime-250/v0-claude-starter-packet.md',
      ],
      issueAnchors: ['jgwill/Miadi#250', 'jgwill/Miadi#256', 'jgwill/Miadi#261', 'jgwill/Miadi#239'],
    }

    const model = buildConsultationPeekModel(entry)

    assert.equal(model.nextState, 'PrFeedbackReady')
    assert.equal(model.artifactCount, 2)
    assert.equal(model.issueCount, 4)
    assert.equal(model.currentStepIndex, 4)
    assert.deepEqual(
      model.flow.map((step) => [step.state, step.status]),
      [
        ['ConsultationNeeded', 'done'],
        ['ConsultationInProgress', 'done'],
        ['ConsultationCaptured', 'done'],
        ['ModelingDraftReady', 'done'],
        ['VisibleSurfaceReady', 'current'],
        ['PrFeedbackReady', 'upcoming'],
        ['Implementing', 'upcoming'],
        ['ClosedWithArtifact', 'upcoming'],
      ]
    )
  })
})
