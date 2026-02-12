/**
 * Ceremonial Spiral Library
 * 
 * Extends memory-spiral.ts with ceremonial context for Indigenous relational
 * accountability and community sovereignty.
 * 
 * Honors:
 * - Sean Wilson's Indigenous research methodology
 * - GitHub Sync Ceremonial Meaning Framework
 * - Seven-generation thinking
 * - Circular exchange patterns
 * 
 * @see rispecs/Ceremony_Spiral_API.spec.md
 */

import { Redis } from '@upstash/redis';
import {
  generateSpiralKey,
  parseSpiralKey,
  MemoryFragment
} from './memory-spiral';
import type {
  CeremonyData,
  CeremonialPhase,
  Participant,
  ConsensusStatus,
  StructuralTension,
  RelationalConnection
} from '@/types/ceremony';

// Initialize Redis client
const redis = Redis.fromEnv();

// ============================================================================
// Ceremonial Spiral Core
// ============================================================================

export class CeremonialSpiral {
  /**
   * Store a ceremony with full relational accountability
   */
  async storeCeremony(ceremony: CeremonyData): Promise<string> {
    const spiralKey = generateSpiralKey(
      'Ceremony',
      `${ceremony.type}.${ceremony.id}`,
      ceremony.timestamp.getTime()
    );

    const ceremonialData = {
      ...ceremony,
      ceremonialContext: true,
      relationalAccountability: ceremony.relationshipImpacts,
      sevenGenerationPreservation: true,
      storedAt: new Date().toISOString(),
    };

    await redis.set(spiralKey, ceremonialData);

    // Store relational links
    if (ceremony.relationshipImpacts.length > 0) {
      await this.storeRelationalLinks(spiralKey, ceremony.relationshipImpacts);
    }

    // Update ceremony index
    await this.updateCeremonyIndex(ceremony.type, spiralKey);

    return spiralKey;
  }

  /**
   * Retrieve ceremony history with relational context
   */
  async retrieveCeremonyHistory(
    pattern: string,
    options?: {
      timeframe?: { start: string; end: string };
      phase?: CeremonialPhase;
      participant?: string;
    }
  ): Promise<CeremonyData[]> {
    const keys = await redis.keys(`Ceremony.${pattern}.*`);
    const ceremonies: CeremonyData[] = [];

    for (const key of keys) {
      const data = await redis.get<CeremonyData>(key);
      if (!data) continue;

      // Apply filters
      if (options?.phase && data.phase !== options.phase) continue;
      if (options?.participant) {
        const hasParticipant = data.participants.some(
          p => p.name === options.participant
        );
        if (!hasParticipant) continue;
      }

      ceremonies.push(data);
    }

    // Sort by timestamp
    ceremonies.sort((a, b) => 
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    return ceremonies;
  }

  /**
   * Store relational links between ceremonies
   */
  private async storeRelationalLinks(
    spiralKey: string,
    impacts: string[]
  ): Promise<void> {
    const linkKey = `${spiralKey}.relations`;
    await redis.set(linkKey, {
      from: spiralKey,
      impacts,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Update ceremony index for quick lookups
   */
  private async updateCeremonyIndex(
    type: string,
    spiralKey: string
  ): Promise<void> {
    const indexKey = `Ceremony.Index.${type}`;
    await redis.zadd(indexKey, {
      score: Date.now(),
      member: spiralKey,
    });
  }

  /**
   * Get relational connections for a ceremony
   */
  async getRelationalConnections(
    spiralKey: string
  ): Promise<RelationalConnection[]> {
    const linkKey = `${spiralKey}.relations`;
    const data = await redis.get<{
      from: string;
      impacts: string[];
    }>(linkKey);

    if (!data) return [];

    return data.impacts.map(impact => ({
      from: spiralKey,
      to: impact,
      relationshipType: 'ceremonial-impact',
      strength: 1,
    }));
  }
}

// ============================================================================
// Consensus Building
// ============================================================================

export class ConsensusBuilder {
  /**
   * Initialize consensus workflow for a ceremony
   */
  async initializeConsensus(
    ceremonyId: string,
    participants: Participant[],
    minimumParticipants: number
  ): Promise<ConsensusStatus> {
    const consensusKey = `Consensus.${ceremonyId}`;
    
    const status: ConsensusStatus = {
      phase: 'Review',
      reached: false,
      participantCount: participants.length,
      viewpoints: [],
    };

    await redis.set(consensusKey, status);
    return status;
  }

  /**
   * Update consensus with a viewpoint
   */
  async updateConsensus(
    ceremonyId: string,
    participant: string,
    perspective: 'indigenous' | 'western',
    agreement: 'supporting' | 'partial' | 'concerns' | 'opposing',
    comments?: string
  ): Promise<ConsensusStatus> {
    const consensusKey = `Consensus.${ceremonyId}`;
    const status = await redis.get<ConsensusStatus>(consensusKey);

    if (!status) {
      throw new Error(`Consensus not found for ceremony: ${ceremonyId}`);
    }

    // Add or update viewpoint
    const existingIndex = status.viewpoints.findIndex(
      v => v.participant === participant
    );

    const viewpoint = {
      participant,
      perspective,
      agreement,
      comments,
    };

    if (existingIndex >= 0) {
      status.viewpoints[existingIndex] = viewpoint;
    } else {
      status.viewpoints.push(viewpoint);
    }

    // Update phase based on participation
    const participationRate = status.viewpoints.length / status.participantCount;
    if (participationRate >= 0.5 && status.phase === 'Review') {
      status.phase = 'Dialogue';
    } else if (participationRate >= 0.75 && status.phase === 'Dialogue') {
      status.phase = 'Synthesis';
    }

    // Check if consensus is reached
    const supporting = status.viewpoints.filter(
      v => v.agreement === 'supporting'
    ).length;
    const supportingRate = supporting / status.viewpoints.length;

    if (supportingRate >= 0.67 && status.phase === 'Synthesis') {
      status.phase = 'Agreement';
      status.reached = true;
    }

    await redis.set(consensusKey, status);
    return status;
  }

  /**
   * Get consensus status
   */
  async getConsensusStatus(ceremonyId: string): Promise<ConsensusStatus | null> {
    const consensusKey = `Consensus.${ceremonyId}`;
    return await redis.get<ConsensusStatus>(consensusKey);
  }

  /**
   * Check if consensus has required perspectives
   */
  async validatePerspectives(
    ceremonyId: string,
    requireIndigenous: boolean,
    requireWestern: boolean
  ): Promise<{ valid: boolean; missing: string[] }> {
    const status = await this.getConsensusStatus(ceremonyId);
    if (!status) {
      return { valid: false, missing: ['All perspectives'] };
    }

    const missing: string[] = [];

    if (requireIndigenous) {
      const hasIndigenous = status.viewpoints.some(
        v => v.perspective === 'indigenous'
      );
      if (!hasIndigenous) missing.push('Indigenous perspective');
    }

    if (requireWestern) {
      const hasWestern = status.viewpoints.some(
        v => v.perspective === 'western'
      );
      if (!hasWestern) missing.push('Western perspective');
    }

    return {
      valid: missing.length === 0,
      missing,
    };
  }
}

// ============================================================================
// Structural Tension Tracking
// ============================================================================

export class StructuralTensionTracker {
  /**
   * Store structural tension for a ceremony
   */
  async storeTension(
    ceremonyId: string,
    tension: StructuralTension
  ): Promise<void> {
    const tensionKey = `Tension.${ceremonyId}`;
    await redis.set(tensionKey, {
      ...tension,
      timestamp: new Date().toISOString(),
    });

    // Also store in time series for chart data
    await this.addToTimeSeries(ceremonyId, tension.gapPercentage);
  }

  /**
   * Get structural tension chart data
   */
  async getChartData(
    repository: string,
    timeframe: 'week' | 'month' | 'quarter' | 'all' = 'month'
  ): Promise<{
    dates: string[];
    completionPercentages: number[];
    ceremonies: string[];
  }> {
    const now = Date.now();
    const timeframes = {
      week: 7 * 24 * 60 * 60 * 1000,
      month: 30 * 24 * 60 * 60 * 1000,
      quarter: 90 * 24 * 60 * 60 * 1000,
      all: Infinity,
    };

    const startTime = timeframe === 'all' ? 0 : now - timeframes[timeframe];
    const seriesKey = `TensionSeries.${repository}`;

    // Get all entries in time range
    const entries = await redis.zrangebyscore(seriesKey, startTime, now, {
      withScores: true,
    });

    const dates: string[] = [];
    const completionPercentages: number[] = [];
    const ceremonies: string[] = [];

    for (let i = 0; i < entries.length; i += 2) {
      const data = JSON.parse(entries[i] as string);
      const timestamp = entries[i + 1] as number;

      dates.push(new Date(timestamp).toISOString().split('T')[0]);
      completionPercentages.push(100 - data.gapPercentage);
      ceremonies.push(data.ceremonyId);
    }

    return { dates, completionPercentages, ceremonies };
  }

  /**
   * Add tension data to time series
   */
  private async addToTimeSeries(
    ceremonyId: string,
    gapPercentage: number
  ): Promise<void> {
    // Extract repository from ceremony ID pattern: issue-123, pr-456, etc.
    // Default to 'default' if pattern doesn't match expected format
    const repository = 'jgwill/Miadi'; // Use default repository for now
    const seriesKey = `TensionSeries.${repository}`;
    
    await redis.zadd(seriesKey, {
      score: Date.now(),
      member: JSON.stringify({ ceremonyId, gapPercentage }),
    });
  }

  /**
   * Calculate collective progress
   */
  async getCollectiveProgress(
    repository: string
  ): Promise<{
    totalParticipants: number;
    ceremonies: number;
    consensusReached: number;
    relationshipStrength: string;
  }> {
    const pattern = `Ceremony.*.${repository}.*`;
    const keys = await redis.keys(pattern);

    const uniqueParticipants = new Set<string>();
    let consensusCount = 0;

    for (const key of keys) {
      const data = await redis.get<CeremonyData>(key);
      if (!data) continue;

      data.participants.forEach(p => uniqueParticipants.add(p.name));

      if (data.consensusStatus?.reached) {
        consensusCount++;
      }
    }

    const totalCeremonies = keys.length;
    const consensusRate = totalCeremonies > 0 
      ? consensusCount / totalCeremonies 
      : 0;

    let relationshipStrength = 'Building';
    if (consensusRate >= 0.8) relationshipStrength = 'Strong';
    else if (consensusRate >= 0.5) relationshipStrength = 'Developing';

    return {
      totalParticipants: uniqueParticipants.size,
      ceremonies: totalCeremonies,
      consensusReached: consensusCount,
      relationshipStrength,
    };
  }
}

// ============================================================================
// Export singleton instances
// ============================================================================

export const ceremonialSpiral = new CeremonialSpiral();
export const consensusBuilder = new ConsensusBuilder();
export const structuralTensionTracker = new StructuralTensionTracker();
