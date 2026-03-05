/**
 * Dashboard Data Adapter Tests
 * Tests the data transformation logic used in StructuralTensionDashboard
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { STCChart, STCActionStep, STCNarrativeBeat } from './stc/stc-types.js';

// ═══════════════════════════════════════════════════════════════════
// Data Adapter Logic (extracted from dashboard.ts for testing)
// ═══════════════════════════════════════════════════════════════════

interface RawAction {
  name: string;
  observations?: string[];
  metadata?: {
    completionStatus?: boolean;
    createdAt?: string;
  };
}

interface RawBeat {
  name: string;
  observations?: string[];
  metadata?: {
    narrative?: { description?: string };
    act?: number;
    type_dramatic?: string;
    createdAt?: string;
  };
}

interface RawChart {
  chartId?: string;
  desiredOutcome?: { observations?: string[] };
  currentReality?: { observations?: string[] };
  actions?: RawAction[];
  narrativeBeats?: RawBeat[];
  chartEntity?: { metadata?: { createdAt?: string; updatedAt?: string } };
}

/**
 * Transforms server FullWorkspaceChart to UI STCChart
 */
function adaptChartData(rawChart: RawChart): STCChart {
  return {
    id: rawChart.chartId || 'unknown',
    desiredOutcome: rawChart.desiredOutcome?.observations?.[0] || 'No Goal Set',
    currentReality: rawChart.currentReality?.observations || [],
    actionSteps: (rawChart.actions || []).map((a: RawAction) => ({
      id: a.name,
      description: a.observations?.[0] || 'No description',
      completed: !!a.metadata?.completionStatus,
      createdAt: a.metadata?.createdAt || new Date().toISOString()
    })),
    narrativeBeats: (rawChart.narrativeBeats || []).map((b: RawBeat) => ({
      id: b.name,
      description: b.metadata?.narrative?.description || b.observations?.[0] || 'No description',
      act: b.metadata?.act,
      drammaticType: b.metadata?.type_dramatic,
      createdAt: b.metadata?.createdAt || new Date().toISOString()
    })),
    progress: calculateProgress(rawChart.actions || []),
    createdAt: rawChart.chartEntity?.metadata?.createdAt || new Date().toISOString(),
    updatedAt: rawChart.chartEntity?.metadata?.updatedAt || new Date().toISOString()
  };
}

/**
 * Calculates progress based on completed actions
 */
function calculateProgress(actions: RawAction[]): number {
  if (!actions || actions.length === 0) return 0;
  const completed = actions.filter(a => a.metadata?.completionStatus).length;
  return completed / actions.length;
}

// ═══════════════════════════════════════════════════════════════════
// Tests
// ═══════════════════════════════════════════════════════════════════

describe('Dashboard Data Adapter', () => {
  describe('adaptChartData', () => {
    it('should handle empty chart data', () => {
      const raw: RawChart = {};
      const result = adaptChartData(raw);
      
      assert.strictEqual(result.id, 'unknown');
      assert.strictEqual(result.desiredOutcome, 'No Goal Set');
      assert.deepStrictEqual(result.currentReality, []);
      assert.deepStrictEqual(result.actionSteps, []);
      assert.deepStrictEqual(result.narrativeBeats, []);
      assert.strictEqual(result.progress, 0);
    });

    it('should extract desired outcome from observations array', () => {
      const raw: RawChart = {
        chartId: 'test-chart',
        desiredOutcome: { observations: ['Build a great product', 'Secondary goal'] }
      };
      const result = adaptChartData(raw);
      
      assert.strictEqual(result.id, 'test-chart');
      assert.strictEqual(result.desiredOutcome, 'Build a great product');
    });

    it('should extract current reality observations', () => {
      const raw: RawChart = {
        currentReality: { observations: ['Observation 1', 'Observation 2', 'Observation 3'] }
      };
      const result = adaptChartData(raw);
      
      assert.deepStrictEqual(result.currentReality, ['Observation 1', 'Observation 2', 'Observation 3']);
    });

    it('should transform action steps correctly', () => {
      const raw: RawChart = {
        actions: [
          { 
            name: 'action-1', 
            observations: ['First task'],
            metadata: { completionStatus: false, createdAt: '2026-01-01T00:00:00Z' }
          },
          { 
            name: 'action-2', 
            observations: ['Completed task'],
            metadata: { completionStatus: true, createdAt: '2026-01-02T00:00:00Z' }
          }
        ]
      };
      const result = adaptChartData(raw);
      
      assert.strictEqual(result.actionSteps.length, 2);
      
      assert.strictEqual(result.actionSteps[0].id, 'action-1');
      assert.strictEqual(result.actionSteps[0].description, 'First task');
      assert.strictEqual(result.actionSteps[0].completed, false);
      
      assert.strictEqual(result.actionSteps[1].id, 'action-2');
      assert.strictEqual(result.actionSteps[1].description, 'Completed task');
      assert.strictEqual(result.actionSteps[1].completed, true);
    });

    it('should transform narrative beats correctly', () => {
      const raw: RawChart = {
        narrativeBeats: [
          {
            name: 'beat-1',
            observations: ['Beat description from observations'],
            metadata: { act: 1, type_dramatic: 'inciting_incident' }
          },
          {
            name: 'beat-2',
            metadata: { 
              narrative: { description: 'Beat description from narrative' },
              act: 2, 
              type_dramatic: 'climax' 
            }
          }
        ]
      };
      const result = adaptChartData(raw);
      
      assert.strictEqual(result.narrativeBeats.length, 2);
      
      assert.strictEqual(result.narrativeBeats[0].id, 'beat-1');
      assert.strictEqual(result.narrativeBeats[0].description, 'Beat description from observations');
      assert.strictEqual(result.narrativeBeats[0].act, 1);
      assert.strictEqual(result.narrativeBeats[0].drammaticType, 'inciting_incident');
      
      assert.strictEqual(result.narrativeBeats[1].id, 'beat-2');
      assert.strictEqual(result.narrativeBeats[1].description, 'Beat description from narrative');
      assert.strictEqual(result.narrativeBeats[1].act, 2);
    });

    it('should preserve chart timestamps', () => {
      const raw: RawChart = {
        chartEntity: {
          metadata: {
            createdAt: '2026-01-01T00:00:00Z',
            updatedAt: '2026-01-15T12:00:00Z'
          }
        }
      };
      const result = adaptChartData(raw);
      
      assert.strictEqual(result.createdAt, '2026-01-01T00:00:00Z');
      assert.strictEqual(result.updatedAt, '2026-01-15T12:00:00Z');
    });
  });

  describe('calculateProgress', () => {
    it('should return 0 for empty actions', () => {
      assert.strictEqual(calculateProgress([]), 0);
    });

    it('should return 0 for no completed actions', () => {
      const actions: RawAction[] = [
        { name: 'a1', metadata: { completionStatus: false } },
        { name: 'a2', metadata: { completionStatus: false } },
      ];
      assert.strictEqual(calculateProgress(actions), 0);
    });

    it('should return 1 for all completed actions', () => {
      const actions: RawAction[] = [
        { name: 'a1', metadata: { completionStatus: true } },
        { name: 'a2', metadata: { completionStatus: true } },
      ];
      assert.strictEqual(calculateProgress(actions), 1);
    });

    it('should return correct ratio for partial completion', () => {
      const actions: RawAction[] = [
        { name: 'a1', metadata: { completionStatus: true } },
        { name: 'a2', metadata: { completionStatus: false } },
        { name: 'a3', metadata: { completionStatus: true } },
        { name: 'a4', metadata: { completionStatus: false } },
      ];
      assert.strictEqual(calculateProgress(actions), 0.5);
    });

    it('should handle missing metadata gracefully', () => {
      const actions: RawAction[] = [
        { name: 'a1' },
        { name: 'a2', metadata: {} },
        { name: 'a3', metadata: { completionStatus: true } },
      ];
      // Only a3 is complete (1/3)
      assert.ok(Math.abs(calculateProgress(actions) - 1/3) < 0.001);
    });
  });
});

describe('Dashboard Rendering Helpers', () => {
  /**
   * Progress bar rendering logic
   */
  function getProgressBar(progress: number, width: number = 20): string {
    const filled = Math.round(progress * width);
    const empty = width - filled;
    return '█'.repeat(filled) + '░'.repeat(empty);
  }

  it('should render empty progress bar for 0%', () => {
    const bar = getProgressBar(0, 10);
    assert.strictEqual(bar, '░░░░░░░░░░');
  });

  it('should render full progress bar for 100%', () => {
    const bar = getProgressBar(1, 10);
    assert.strictEqual(bar, '██████████');
  });

  it('should render half progress bar for 50%', () => {
    const bar = getProgressBar(0.5, 10);
    assert.strictEqual(bar, '█████░░░░░');
  });

  it('should handle custom widths', () => {
    const bar = getProgressBar(0.25, 8);
    assert.strictEqual(bar, '██░░░░░░');
  });
});

describe('Dashboard Data Edge Cases', () => {
  it('should handle actions without observations', () => {
    const raw: RawChart = {
      actions: [{ name: 'orphan-action' }]
    };
    const result = adaptChartData(raw);
    
    assert.strictEqual(result.actionSteps[0].description, 'No description');
  });

  it('should handle narrative beats with nested description', () => {
    const raw: RawChart = {
      narrativeBeats: [{
        name: 'nested-beat',
        metadata: {
          narrative: { description: 'Nested description' }
        }
      }]
    };
    const result = adaptChartData(raw);
    
    assert.strictEqual(result.narrativeBeats[0].description, 'Nested description');
  });

  it('should fall back to observations when narrative.description is missing', () => {
    const raw: RawChart = {
      narrativeBeats: [{
        name: 'fallback-beat',
        observations: ['Fallback observation'],
        metadata: { narrative: {} }
      }]
    };
    const result = adaptChartData(raw);
    
    assert.strictEqual(result.narrativeBeats[0].description, 'Fallback observation');
  });

  it('should handle real-world complex chart structure', () => {
    const complexChart: RawChart = {
      chartId: 'chart_workspace_jgwill-stcdummy',
      desiredOutcome: { 
        observations: ['Complete STC integration for miadi-code CLI'] 
      },
      currentReality: {
        observations: [
          'Build passes',
          'API endpoints working',
          'Dashboard implemented'
        ]
      },
      actions: [
        {
          name: 'action-implement-client',
          observations: ['Implement workspace client'],
          metadata: { completionStatus: true, createdAt: '2026-01-30T10:00:00Z' }
        },
        {
          name: 'action-add-tests',
          observations: ['Add comprehensive tests'],
          metadata: { completionStatus: false, createdAt: '2026-01-30T12:00:00Z' }
        }
      ],
      narrativeBeats: [
        {
          name: 'beat-1',
          observations: ['Initial implementation complete'],
          metadata: { act: 1, type_dramatic: 'setup' }
        }
      ],
      chartEntity: {
        metadata: {
          createdAt: '2026-01-30T08:00:00Z',
          updatedAt: '2026-01-30T15:00:00Z'
        }
      }
    };

    const result = adaptChartData(complexChart);

    assert.strictEqual(result.id, 'chart_workspace_jgwill-stcdummy');
    assert.strictEqual(result.desiredOutcome, 'Complete STC integration for miadi-code CLI');
    assert.strictEqual(result.currentReality.length, 3);
    assert.strictEqual(result.actionSteps.length, 2);
    assert.strictEqual(result.narrativeBeats.length, 1);
    assert.strictEqual(result.progress, 0.5);
    assert.strictEqual(result.createdAt, '2026-01-30T08:00:00Z');
  });
});
