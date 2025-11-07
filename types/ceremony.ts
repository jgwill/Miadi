// types/ceremony.ts - Ceremony Spiral Type Definitions

export interface CeremonyData {
  id: string;
  type: 'issue' | 'commit' | 'pr' | 'merge';
  phase: CeremonialPhase;
  participants: Participant[];
  relationshipImpacts: string[];
  consensusStatus?: ConsensusStatus;
  structuralTension?: StructuralTension;
  spiralKey: string;
  timestamp: Date;
}

export type CeremonialPhase = 
  | 'miigwechiwendam'  // Sacred Space
  | 'nindokendaan'     // Two-Eyed Research
  | 'ningwaab'         // Knowledge Integration
  | 'nindoodam'        // Creative Expression
  | 'migwech';         // Ceremonial Closing

export interface Participant {
  name: string;
  role: string;
  perspective: 'indigenous' | 'western' | 'both';
}

export interface ConsensusStatus {
  phase: 'Review' | 'Dialogue' | 'Synthesis' | 'Agreement';
  reached: boolean;
  participantCount: number;
  viewpoints: Viewpoint[];
}

export interface Viewpoint {
  participant: string;
  perspective: 'indigenous' | 'western';
  agreement: 'supporting' | 'partial' | 'concerns' | 'opposing';
  comments?: string;
}

export interface StructuralTension {
  currentState: string;
  desiredState: string;
  gapPercentage: number;
  nextSteps: string[];
}

export interface RelationalConnection {
  from: string;
  to: string;
  relationshipType: string;
  strength: number;
}

export interface CeremonialContext {
  phase: CeremonialPhase;
  intention: string;
  communityParticipants: string[];
  timingRationale: string;
}

export interface IssueCreationRequest {
  repository: string;
  ceremonialContext: CeremonialContext;
  issueContent: {
    title: string;
    body: string;
    labels: string[];
  };
  structuralTension: {
    currentState: string;
    desiredState: string;
    gapAnalysis: string;
  };
}

export interface IssueCreationResponse {
  issueId: string;
  ceremonialId: string;
  spiralKey: string;
  githubUrl: string;
  nextCeremonialPhase: CeremonialPhase;
  communityConsensusRequired: boolean;
  relationshipTracking: {
    participants: string[];
    impacts: string[];
  };
}

export interface CommitCeremonyRequest {
  repository: string;
  branch: string;
  changes: {
    files: string[];
    additions: number;
    deletions: number;
  };
  ceremonialAcknowledgment: {
    contributors: Array<{
      name: string;
      role: string;
    }>;
    relationshipImpacts: string;
    ceremonialPhase: CeremonialPhase;
    communityReview: boolean;
  };
}

export interface CommitCeremonyResponse {
  commitCeremonyId: string;
  prepared: boolean;
  acknowledgments: {
    recorded: string[];
    relationshipImpactsLogged: boolean;
  };
  readyForPush: boolean;
  requiresCommunityConsensus: boolean;
  nextSteps: string[];
}

export interface PRCreationRequest {
  repository: string;
  baseBranch: string;
  headBranch: string;
  ceremonialContext: {
    intention: string;
    communityParticipants: string[];
    consensusProcess: {
      phases: string[];
      minimumParticipants: number;
      indigenousPerspectiveRequired: boolean;
      westernPerspectiveRequired: boolean;
    };
  };
  prContent: {
    title: string;
    body: string;
    labels: string[];
  };
}

export interface PRCreationResponse {
  prNumber: number;
  ceremonialId: string;
  spiralKey: string;
  githubUrl: string;
  consensusWorkflow: {
    phase: string;
    participantsInvited: string[];
    perspectivesNeeded: string[];
    structuralTension: {
      current: string;
      desired: string;
      nextPhase: string;
    };
  };
}

export interface ConsensusUpdateRequest {
  prNumber: number;
  participant: string;
  perspective: 'indigenous' | 'western';
  consensusStatus: {
    phase: string;
    viewpoint: {
      agreement: 'supporting' | 'partial' | 'concerns' | 'opposing';
      concerns?: string[];
      suggestions?: string[];
    };
  };
}

export interface ConsensusUpdateResponse {
  consensusProgress: {
    phase: string;
    participationRate: string;
    perspectives: {
      indigenous: string[];
      western: string[];
    };
    nextPhase: string;
    readyToMerge: boolean;
  };
}

export interface TensionChartData {
  repository: string;
  timeframe: string;
  structuralTension: {
    currentState: {
      completionPercentage: number;
      description: string;
      gaps: string[];
    };
    desiredState: {
      vision: string;
      milestones: string[];
    };
    tensionGap: number;
    progressChart: {
      dates: string[];
      completionPercentages: number[];
      ceremonies: string[];
    };
    collectiveContributions: {
      totalParticipants: number;
      ceremonies: number;
      consensusReached: number;
      relationshipStrength: string;
    };
  };
}

export interface CeremonialArchiveRequest {
  ceremonyType: string;
  ceremonyId: string;
  artifacts: {
    participants: string[];
    decisions: string[];
    relationshipImpacts: string[];
    ceremonialPhases: CeremonialPhase[];
    gratitude: string;
    sevenGenerationNote: string;
  };
  spiralPattern: string;
  preservationPeriod: string;
}

export interface CeremonialArchiveResponse {
  spiralKey: string;
  archived: boolean;
  preservation: {
    period: string;
    sevenGenerationCommitment: boolean;
    accessibleTo: string;
    relationalLinks: string[];
  };
}

export interface ReciprocalContribution {
  contributionType: string;
  reciprocalExchange: {
    giver: string;
    gave: string;
    receiver: string;
    received: string;
  };
  circularPattern: {
    direction: 'bidirectional' | 'unidirectional';
    balance: 'maintained' | 'imbalanced';
    acknowledgment: string;
  };
}

export interface CeremonialEvent {
  eventType: string;
  ceremonialTiming: {
    phase: CeremonialPhase;
    rationale: string;
    estimatedDuration: string;
    flexibleDeadline: boolean;
  };
  relatedArtifacts: string[];
}
