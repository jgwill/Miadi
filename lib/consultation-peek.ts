export const CONSULTATION_FLOW = [
  'ConsultationNeeded',
  'ConsultationInProgress',
  'ConsultationCaptured',
  'ModelingDraftReady',
  'VisibleSurfaceReady',
  'PrFeedbackReady',
  'Implementing',
  'ClosedWithArtifact',
] as const

export type ConsultationState = (typeof CONSULTATION_FLOW)[number]
export type ConsultationStepStatus = 'done' | 'current' | 'upcoming'

export interface ConsultationPeekEntry {
  title: string
  lane: string
  sessionKey: string
  traceId: string
  state: ConsultationState
  summary: string
  linkedArtifacts: string[]
  issueAnchors: string[]
}

export interface ConsultationFlowStep {
  state: ConsultationState
  status: ConsultationStepStatus
}

export interface ConsultationPeekModel extends ConsultationPeekEntry {
  artifactCount: number
  issueCount: number
  currentStepIndex: number
  nextState: ConsultationState | null
  progressLabel: string
  flow: ConsultationFlowStep[]
}

const consultationStateSet = new Set<string>(CONSULTATION_FLOW)

export function isConsultationState(value: string): value is ConsultationState {
  return consultationStateSet.has(value)
}

export function getNextConsultationState(
  state: ConsultationState
): ConsultationState | null {
  const currentIndex = CONSULTATION_FLOW.indexOf(state)

  if (currentIndex === -1 || currentIndex === CONSULTATION_FLOW.length - 1) {
    return null
  }

  return CONSULTATION_FLOW[currentIndex + 1]
}

export function buildConsultationPeekModel(
  entry: ConsultationPeekEntry
): ConsultationPeekModel {
  const currentStepIndex = CONSULTATION_FLOW.indexOf(entry.state)

  if (currentStepIndex === -1) {
    throw new Error(`Unknown consultation state: ${entry.state}`)
  }

  return {
    ...entry,
    artifactCount: entry.linkedArtifacts.length,
    issueCount: entry.issueAnchors.length,
    currentStepIndex,
    nextState: getNextConsultationState(entry.state),
    progressLabel: `${currentStepIndex + 1} of ${CONSULTATION_FLOW.length}`,
    flow: CONSULTATION_FLOW.map((state, index) => ({
      state,
      status:
        index < currentStepIndex
          ? 'done'
          : index === currentStepIndex
            ? 'current'
            : 'upcoming',
    })),
  }
}
