/**
 * GitHub Ceremony Processor
 * 
 * Processes GitHub webhook events through a ceremonial lens,
 * honoring Indigenous relational accountability principles.
 * 
 * @see rispecs/Ceremony_Spiral_API.spec.md
 */

import type {
  CeremonyData,
  CeremonialPhase,
  Participant,
} from '@/types/ceremony';
import { ceremonialSpiral, consensusBuilder } from './ceremonial-spiral';

// ============================================================================
// GitHub Event Types
// ============================================================================

export interface GitHubWebhookEvent {
  type: string;
  payload: any;
}

export interface GitHubIssue {
  number: number;
  title: string;
  body: string;
  labels: Array<{ name: string }>;
  user: { login: string };
}

export interface GitHubPullRequest {
  number: number;
  title: string;
  body: string;
  head: { ref: string };
  base: { ref: string };
  user: { login: string };
}

// ============================================================================
// Ceremony Detection
// ============================================================================

/**
 * Determines if a GitHub event should be processed ceremonially
 */
export function isCeremonialEvent(event: GitHubWebhookEvent): boolean {
  const { type, payload } = event;

  // Check for ceremonial labels
  if (type === 'issues' || type === 'pull_request') {
    const labels = payload.issue?.labels || payload.pull_request?.labels || [];
    const hasCeremonialLabel = labels.some((label: any) =>
      label.name.includes('ceremony') || 
      label.name.includes('consensus') ||
      label.name.includes('ceremonial')
    );
    
    if (hasCeremonialLabel) return true;
  }

  // Check for ceremonial keywords in title/body
  const title = payload.issue?.title || payload.pull_request?.title || '';
  const body = payload.issue?.body || payload.pull_request?.body || '';
  const ceremonialKeywords = [
    'ceremony',
    'consensus',
    'relational',
    'community',
    'indigenous',
    'migwech',
  ];

  return ceremonialKeywords.some(keyword =>
    title.toLowerCase().includes(keyword) ||
    body.toLowerCase().includes(keyword)
  );
}

/**
 * Extract ceremonial phase from labels or content
 */
export function extractCeremonialPhase(
  labels: Array<{ name: string }>,
  content?: string
): CeremonialPhase {
  const labelNames = labels.map(l => l.name.toLowerCase());
  const contentLower = content?.toLowerCase() || '';

  if (labelNames.includes('miigwechiwendam') || contentLower.includes('sacred space')) {
    return 'miigwechiwendam';
  }
  if (labelNames.includes('nindokendaan') || contentLower.includes('research')) {
    return 'nindokendaan';
  }
  if (labelNames.includes('ningwaab') || contentLower.includes('integration')) {
    return 'ningwaab';
  }
  if (labelNames.includes('nindoodam') || contentLower.includes('creative')) {
    return 'nindoodam';
  }
  if (labelNames.includes('migwech') || contentLower.includes('closing')) {
    return 'migwech';
  }

  // Default to research phase
  return 'nindokendaan';
}

/**
 * Extract participants from issue or PR
 */
export function extractParticipants(
  issue: GitHubIssue | GitHubPullRequest,
  mentions?: string[]
): Participant[] {
  const participants: Participant[] = [
    {
      name: issue.user.login,
      role: 'Creator',
      perspective: 'both', // Default, can be refined
    },
  ];

  // Add mentioned users
  if (mentions) {
    mentions.forEach(username => {
      if (!participants.find(p => p.name === username)) {
        participants.push({
          name: username,
          role: 'Participant',
          perspective: 'both',
        });
      }
    });
  }

  return participants;
}

/**
 * Extract relationship impacts from content
 */
export function extractRelationshipImpacts(content: string): string[] {
  const impacts: string[] = [];

  // Look for impact markers
  const impactMarkers = [
    'affects:',
    'impacts:',
    'relates to:',
    'influences:',
  ];

  impactMarkers.forEach(marker => {
    const regex = new RegExp(`${marker}\\s*([^\\n]+)`, 'gi');
    const matches = content.match(regex);
    
    if (matches) {
      matches.forEach(match => {
        // Create a new regex for replacement to avoid global flag state issues
        const replaceRegex = new RegExp(`${marker}\\s*([^\\n]+)`, 'i');
        const impact = match.replace(replaceRegex, '$1').trim();
        if (impact) impacts.push(impact);
      });
    }
  });

  // If no explicit markers, extract from common patterns
  if (impacts.length === 0) {
    const lines = content.split('\n');
    const impactLines = lines.filter(line =>
      line.toLowerCase().includes('affect') ||
      line.toLowerCase().includes('impact') ||
      line.toLowerCase().includes('relationship')
    );

    impacts.push(...impactLines.slice(0, 3)); // Limit to 3
  }

  return impacts.length > 0 ? impacts : ['General system impact'];
}

// ============================================================================
// Event Processors
// ============================================================================

/**
 * Process issue opened event
 */
export async function processIssueOpened(
  payload: any,
  repository: string
): Promise<CeremonyData> {
  const issue = payload.issue as GitHubIssue;
  
  const phase = extractCeremonialPhase(issue.labels, issue.body);
  const participants = extractParticipants(issue);
  const relationshipImpacts = extractRelationshipImpacts(issue.body || '');

  const ceremony: CeremonyData = {
    id: `issue-${issue.number}`,
    type: 'issue',
    phase,
    participants,
    relationshipImpacts,
    spiralKey: '', // Will be generated
    timestamp: new Date(),
  };

  const spiralKey = await ceremonialSpiral.storeCeremony(ceremony);
  ceremony.spiralKey = spiralKey;

  return ceremony;
}

/**
 * Process PR opened event
 */
export async function processPROpened(
  payload: any,
  repository: string
): Promise<CeremonyData> {
  const pr = payload.pull_request as GitHubPullRequest;
  
  const phase = extractCeremonialPhase(
    pr.labels || [],
    `${pr.title}\n${pr.body}`
  );
  const participants = extractParticipants(pr);
  const relationshipImpacts = extractRelationshipImpacts(pr.body || '');

  const ceremony: CeremonyData = {
    id: `pr-${pr.number}`,
    type: 'pr',
    phase,
    participants,
    relationshipImpacts,
    spiralKey: '', // Will be generated
    timestamp: new Date(),
  };

  const spiralKey = await ceremonialSpiral.storeCeremony(ceremony);
  ceremony.spiralKey = spiralKey;

  // Initialize consensus workflow if needed
  const labels = pr.labels?.map((l: any) => l.name) || [];
  if (labels.some(l => l.includes('consensus'))) {
    await consensusBuilder.initializeConsensus(
      ceremony.id,
      participants,
      2 // Minimum participants
    );
  }

  return ceremony;
}

/**
 * Process PR review submitted event
 */
export async function processPRReviewSubmitted(
  payload: any
): Promise<void> {
  const pr = payload.pull_request as GitHubPullRequest;
  const review = payload.review;

  const ceremonyId = `pr-${pr.number}`;

  // Determine agreement level from review state
  let agreement: 'supporting' | 'partial' | 'concerns' | 'opposing' = 'partial';
  
  if (review.state === 'approved') {
    agreement = 'supporting';
  } else if (review.state === 'changes_requested') {
    agreement = 'concerns';
  } else if (review.state === 'commented') {
    agreement = 'partial';
  }

  // Update consensus
  try {
    await consensusBuilder.updateConsensus(
      ceremonyId,
      review.user.login,
      'both', // Default perspective
      agreement,
      review.body
    );
  } catch (error) {
    // Sanitize ceremonyId for logging to prevent format string injection
    const sanitizedId = String(ceremonyId).replace(/[^\w-]/g, '');
    console.warn('Could not update consensus for ceremony:', sanitizedId, error);
  }
}

/**
 * Process PR merged event
 */
export async function processPRMerged(
  payload: any,
  repository: string
): Promise<CeremonyData> {
  const pr = payload.pull_request as GitHubPullRequest;

  const ceremony: CeremonyData = {
    id: `merge-${pr.number}`,
    type: 'merge',
    phase: 'migwech', // Closing phase
    participants: extractParticipants(pr),
    relationshipImpacts: extractRelationshipImpacts(pr.body || ''),
    spiralKey: '', // Will be generated
    timestamp: new Date(),
  };

  const spiralKey = await ceremonialSpiral.storeCeremony(ceremony);
  ceremony.spiralKey = spiralKey;

  return ceremony;
}

/**
 * Process push event (commits)
 */
export async function processCommits(
  payload: any,
  repository: string
): Promise<CeremonyData[]> {
  const commits = payload.commits || [];
  const ceremonies: CeremonyData[] = [];

  for (const commit of commits) {
    // Only process commits with ceremonial context
    if (!commit.message.toLowerCase().includes('ceremony')) {
      continue;
    }

    const ceremony: CeremonyData = {
      id: `commit-${commit.id.substring(0, 7)}`,
      type: 'commit',
      phase: 'nindoodam', // Creative expression
      participants: [
        {
          name: commit.author.username || commit.author.name,
          role: 'Author',
          perspective: 'both',
        },
      ],
      relationshipImpacts: extractRelationshipImpacts(commit.message),
      spiralKey: '', // Will be generated
      timestamp: new Date(commit.timestamp),
    };

    const spiralKey = await ceremonialSpiral.storeCeremony(ceremony);
    ceremony.spiralKey = spiralKey;
    ceremonies.push(ceremony);
  }

  return ceremonies;
}

// ============================================================================
// Main Event Processor
// ============================================================================

/**
 * Main entry point for processing GitHub webhook events
 */
export async function processGitHubEvent(
  event: GitHubWebhookEvent,
  repository: string
): Promise<CeremonyData | CeremonyData[] | null> {
  const { type, payload } = event;

  // Check if event should be processed ceremonially
  if (!isCeremonialEvent(event)) {
    return null;
  }

  try {
    switch (type) {
      case 'issues':
        if (payload.action === 'opened') {
          return await processIssueOpened(payload, repository);
        }
        break;

      case 'pull_request':
        if (payload.action === 'opened') {
          return await processPROpened(payload, repository);
        } else if (payload.action === 'closed' && payload.pull_request.merged) {
          return await processPRMerged(payload, repository);
        }
        break;

      case 'pull_request_review':
        if (payload.action === 'submitted') {
          await processPRReviewSubmitted(payload);
          return null; // No new ceremony, just updates consensus
        }
        break;

      case 'push':
        return await processCommits(payload, repository);
    }
  } catch (error) {
    console.error('Error processing ceremonial event:', error);
    throw error;
  }

  return null;
}
