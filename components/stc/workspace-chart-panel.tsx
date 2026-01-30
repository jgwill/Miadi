'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Target, MapPin, ListChecks, Calendar, TrendingUp, CheckCircle2, Circle, BookOpen, RefreshCw, Plus } from "lucide-react";

interface ChartEntity {
  type: 'entity';
  name: string;
  entityType: string;
  observations: string[];
  metadata: Record<string, any>;
}

interface ChartRelation {
  type: 'relation';
  from: string;
  to: string;
  relationType: string;
  metadata: Record<string, any>;
}

interface WorkspaceChart {
  chartId: string;
  repository: string;
  chartEntity?: ChartEntity;
  desiredOutcome?: ChartEntity;
  currentReality?: ChartEntity;
  actions: ChartEntity[];
  narrativeBeats: ChartEntity[];
  relations: ChartRelation[];
}

interface WorkspaceChartPanelProps {
  repository: string;
  localPath: string;
}

export function WorkspaceChartPanel({ repository, localPath }: WorkspaceChartPanelProps) {
  const [chart, setChart] = useState<WorkspaceChart | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(false);

  useEffect(() => {
    loadChart();
  }, [repository]);

  async function loadChart() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/stc/charts?repository=${encodeURIComponent(repository)}`);
      const data = await res.json();
      
      if (data.success && data.charts && data.charts.length > 0) {
        // Parse the chart data from the API
        const chartData = data.charts[0];
        setChart(chartData);
      } else {
        setChart(null);
      }
    } catch (err) {
      setError('Failed to load chart');
      setChart(null);
    } finally {
      setLoading(false);
    }
  }

  async function initializeChart() {
    try {
      setInitializing(true);
      setError(null);
      const res = await fetch('/api/stc/charts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'initialize',
          repository,
          options: {
            desiredOutcome: `Successful development and collaboration on ${repository}`,
            currentReality: 'Repository initialized with STC bot integration',
            actionSteps: ['Review current codebase', 'Define project goals', 'Implement features']
          }
        })
      });
      const data = await res.json();
      if (data.success) {
        loadChart();
      } else {
        setError(data.error || 'Failed to initialize chart');
      }
    } catch (err) {
      setError('Failed to initialize chart');
    } finally {
      setInitializing(false);
    }
  }

  async function addObservation(observation: string) {
    try {
      const res = await fetch('/api/stc/charts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add-observation',
          repository,
          observation
        })
      });
      const data = await res.json();
      if (data.success) {
        loadChart();
      }
    } catch (err) {
      console.error('Failed to add observation:', err);
    }
  }

  if (loading) {
    return (
      <Card className="bg-gray-800/50 border-gray-700">
        <CardContent className="py-8 text-center">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-gray-400" />
          <p className="mt-2 text-gray-400 text-sm">Loading chart...</p>
        </CardContent>
      </Card>
    );
  }

  if (!chart) {
    return (
      <Card className="bg-gray-800/50 border-gray-700">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-cyan-400" />
            Structural Tension Chart
          </CardTitle>
          <CardDescription className="text-gray-400">
            No chart exists for this workspace yet
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            onClick={initializeChart}
            disabled={initializing}
            className="bg-cyan-600 hover:bg-cyan-700"
          >
            {initializing ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                Initializing...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 mr-2" />
                Initialize Chart
              </>
            )}
          </Button>
          {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-gray-800/50 border-gray-700">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-cyan-400" />
            Structural Tension Chart
          </CardTitle>
          <Button variant="ghost" size="sm" onClick={loadChart}>
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
        <CardDescription className="text-gray-400">
          Chart ID: {chart.chartId}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Desired Outcome */}
        {chart.desiredOutcome && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Target className="w-4 h-4 text-emerald-400" />
              <h4 className="text-sm font-medium text-emerald-400">Desired Outcome</h4>
            </div>
            <div className="bg-emerald-900/20 border border-emerald-700/30 rounded-lg p-3">
              {chart.desiredOutcome.observations.map((obs, idx) => (
                <p key={idx} className="text-sm text-gray-300">{obs}</p>
              ))}
            </div>
          </div>
        )}

        <Separator className="bg-gray-700" />

        {/* Current Reality */}
        {chart.currentReality && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <MapPin className="w-4 h-4 text-amber-400" />
              <h4 className="text-sm font-medium text-amber-400">Current Reality</h4>
            </div>
            <div className="bg-amber-900/20 border border-amber-700/30 rounded-lg p-3">
              <ScrollArea className="max-h-32">
                {chart.currentReality.observations.map((obs, idx) => (
                  <p key={idx} className="text-sm text-gray-300 mb-1">{obs}</p>
                ))}
              </ScrollArea>
            </div>
          </div>
        )}

        {/* Action Steps */}
        {chart.actions && chart.actions.length > 0 && (
          <>
            <Separator className="bg-gray-700" />
            <div>
              <div className="flex items-center gap-2 mb-2">
                <ListChecks className="w-4 h-4 text-blue-400" />
                <h4 className="text-sm font-medium text-blue-400">
                  Action Steps ({chart.actions.length})
                </h4>
              </div>
              <div className="space-y-2">
                {chart.actions.map((action, idx) => (
                  <div key={idx} className="flex items-start gap-2 bg-blue-900/20 border border-blue-700/30 rounded p-2">
                    <Circle className="w-3 h-3 mt-1 text-blue-400" />
                    <span className="text-sm text-gray-300">
                      {action.observations[0] || action.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Narrative Beats */}
        {chart.narrativeBeats && chart.narrativeBeats.length > 0 && (
          <>
            <Separator className="bg-gray-700" />
            <div>
              <div className="flex items-center gap-2 mb-2">
                <BookOpen className="w-4 h-4 text-purple-400" />
                <h4 className="text-sm font-medium text-purple-400">
                  Narrative Beats ({chart.narrativeBeats.length})
                </h4>
              </div>
              <div className="space-y-1 text-sm text-gray-400">
                {chart.narrativeBeats.slice(0, 3).map((beat, idx) => (
                  <p key={idx}>• {beat.observations[0] || beat.name}</p>
                ))}
                {chart.narrativeBeats.length > 3 && (
                  <p className="text-gray-500">+{chart.narrativeBeats.length - 3} more...</p>
                )}
              </div>
            </div>
          </>
        )}

        {/* Chart metadata */}
        {chart.chartEntity?.metadata && (
          <div className="mt-4 pt-4 border-t border-gray-700">
            <div className="flex items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                Created: {new Date(chart.chartEntity.metadata.createdAt).toLocaleDateString()}
              </span>
              {chart.chartEntity.metadata.updatedAt && (
                <span>
                  Updated: {new Date(chart.chartEntity.metadata.updatedAt).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
