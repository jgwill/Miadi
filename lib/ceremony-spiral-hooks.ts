/**
 * React Hooks for Ceremony Spiral
 * 
 * Client-side hooks for accessing ceremony data and state
 */

'use client';

import { useState, useEffect } from 'react';
import type { CeremonyData, TensionChartData, ConsensusStatus } from '@/types/ceremony';

// ============================================================================
// Main Ceremony Hook
// ============================================================================

export function useCeremonySpiral(repository?: string) {
  const [ceremonies, setCeremonies] = useState<CeremonyData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchCeremonies() {
      try {
        setLoading(true);
        const pattern = repository ? `*.${repository}.*` : '*';
        const response = await fetch(
          `/api/ceremony/archive/retrieve?spiralPattern=${encodeURIComponent(pattern)}`
        );
        
        if (!response.ok) {
          throw new Error('Failed to fetch ceremonies');
        }

        const data = await response.json();
        setCeremonies(data.ceremonies || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    }

    fetchCeremonies();
  }, [repository]);

  return { ceremonies, loading, error };
}

// ============================================================================
// Tension Chart Hook
// ============================================================================

export function useCeremonyTension(
  repository: string = 'jgwill/Miadi',
  timeframe: 'week' | 'month' | 'quarter' | 'all' = 'month'
) {
  const [tensionData, setTensionData] = useState<TensionChartData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchTension() {
      try {
        setLoading(true);
        const response = await fetch(
          `/api/ceremony/tension/chart?repository=${encodeURIComponent(repository)}&timeframe=${timeframe}`
        );
        
        if (!response.ok) {
          throw new Error('Failed to fetch tension data');
        }

        const data = await response.json();
        setTensionData(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    }

    fetchTension();
  }, [repository, timeframe]);

  return { tensionData, loading, error };
}

// ============================================================================
// Consensus Status Hook
// ============================================================================

export function useConsensus() {
  const [activeCeremonies, setActiveCeremonies] = useState<Array<{
    id: string;
    title: string;
    phase: string;
    participationRate: string;
    perspectivesEngaged: number;
  }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchConsensus() {
      try {
        setLoading(true);
        
        // Fetch all ceremonies
        const response = await fetch('/api/ceremony/archive/retrieve?spiralPattern=*');
        
        if (!response.ok) {
          throw new Error('Failed to fetch ceremonies');
        }

        const data = await response.json();
        const ceremonies = data.ceremonies || [];

        // Filter for active consensus ceremonies (PRs in progress)
        const active = ceremonies
          .filter((c: any) => c.type === 'pr' && c.phase !== 'migwech')
          .map((c: any) => ({
            id: c.spiralKey,
            title: `Ceremony PR ${c.spiralKey.split('.')[2]}`,
            phase: c.phase,
            participationRate: '0%', // TODO: Calculate from consensus status
            perspectivesEngaged: c.participants.length,
          }));

        setActiveCeremonies(active);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    }

    fetchConsensus();
  }, []);

  return { activeCeremonies, loading, error };
}

// ============================================================================
// Create Ceremony Hook
// ============================================================================

export function useCreateCeremony() {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createIssue(data: any) {
    try {
      setCreating(true);
      setError(null);

      const response = await fetch('/api/ceremony/issue/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error('Failed to create ceremonial issue');
      }

      return await response.json();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      throw err;
    } finally {
      setCreating(false);
    }
  }

  async function createPR(data: any) {
    try {
      setCreating(true);
      setError(null);

      const response = await fetch('/api/ceremony/pr/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error('Failed to create ceremonial PR');
      }

      return await response.json();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      throw err;
    } finally {
      setCreating(false);
    }
  }

  return { createIssue, createPR, creating, error };
}

// ============================================================================
// Update Consensus Hook
// ============================================================================

export function useUpdateConsensus() {
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function updateConsensus(prNumber: number, data: any) {
    try {
      setUpdating(true);
      setError(null);

      const response = await fetch(
        `/api/ceremony/pr/${prNumber}/consensus-update`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }
      );

      if (!response.ok) {
        throw new Error('Failed to update consensus');
      }

      return await response.json();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      throw err;
    } finally {
      setUpdating(false);
    }
  }

  return { updateConsensus, updating, error };
}

// ============================================================================
// Medicine Wheel Hooks (aligned with medicine-wheel-data-store patterns)
// ============================================================================

import type { CeremonyLog, DirectionName, CeremonyType } from '@/lib/medicine-wheel-ontology';

/**
 * Fetch ceremonies from the medicine-wheel-aligned /api/ceremony/list endpoint
 */
export function useMedicineWheelCeremonies(filters?: {
  direction?: DirectionName;
  type?: CeremonyType;
  limit?: number;
}) {
  const [ceremonies, setCeremonies] = useState<CeremonyLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCeremonies = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filters?.direction) params.set('direction', filters.direction);
      if (filters?.type) params.set('type', filters.type);
      if (filters?.limit) params.set('limit', String(filters.limit));
      params.set('timeline', 'true');

      const response = await fetch(`/api/ceremony/list?${params}`);
      if (!response.ok) throw new Error('Failed to fetch ceremonies');

      const data = await response.json();
      setCeremonies(Array.isArray(data) ? data : data.ceremonies || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCeremonies(); }, [filters?.direction, filters?.type, filters?.limit]);

  return { ceremonies, loading, error, refetch: fetchCeremonies };
}

/**
 * Create a ceremony via the medicine-wheel-aligned endpoint
 */
export function useCreateMWCeremony() {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createCeremony(data: {
    type: CeremonyType;
    direction: DirectionName;
    participants?: string[];
    medicines_used?: string[];
    intentions?: string[];
    research_context?: string;
  }) {
    try {
      setCreating(true);
      setError(null);
      const response = await fetch('/api/ceremony/list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to create ceremony');
      return await response.json();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      setError(msg);
      throw err;
    } finally {
      setCreating(false);
    }
  }

  return { createCeremony, creating, error };
}
