'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Target, MapPin, ListChecks, Calendar, TrendingUp, CheckCircle2, Circle, BookOpen, RefreshCw, Plus, Edit, Save, X, GitCommit, ArrowUpCircle } from "lucide-react";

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
  
  // Editing state
  const [showAddObservation, setShowAddObservation] = useState(false);
  const [showAddAction, setShowAddAction] = useState(false);
  const [newObservation, setNewObservation] = useState('');
  const [newActionTitle, setNewActionTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [commitStatus, setCommitStatus] = useState<string | null>(null);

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

  async function handleAddObservation() {
    if (!newObservation.trim()) return;
    try {
      setSubmitting(true);
      const res = await fetch('/api/stc/charts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add-observation',
          repository,
          observation: newObservation,
          // Let API decide based on workspace autoSync config
        })
      });
      const data = await res.json();
      if (data.success) {
        setNewObservation('');
        setShowAddObservation(false);
        setCommitStatus(data.autoCommitted ? '✓ Observation added and committed' : '✓ Observation added');
        setTimeout(() => setCommitStatus(null), 3000);
        loadChart();
      }
    } catch (err) {
      console.error('Failed to add observation:', err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddAction() {
    if (!newActionTitle.trim()) return;
    try {
      setSubmitting(true);
      const res = await fetch('/api/stc/charts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add-action',
          repository,
          title: newActionTitle,
          // Let API decide based on workspace autoSync config
        })
      });
      const data = await res.json();
      if (data.success) {
        setNewActionTitle('');
        setShowAddAction(false);
        setCommitStatus(data.autoCommitted ? '✓ Action added and committed' : '✓ Action added');
        setTimeout(() => setCommitStatus(null), 3000);
        loadChart();
      }
    } catch (err) {
      console.error('Failed to add action:', err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCommitChanges() {
    try {
      setSubmitting(true);
      const res = await fetch('/api/stc/charts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'commit',
          repository,
          message: '[coaia] Manual chart commit from UI'
        })
      });
      const data = await res.json();
      setCommitStatus(data.message);
      setTimeout(() => setCommitStatus(null), 3000);
    } catch (err) {
      console.error('Failed to commit:', err);
    } finally {
      setSubmitting(false);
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
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleCommitChanges}
              disabled={submitting}
              title="Commit & push chart changes"
            >
              <GitCommit className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={loadChart}>
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <CardDescription className="text-gray-400">
            Chart ID: {chart.chartId}
          </CardDescription>
          {commitStatus && (
            <Badge variant="outline" className="bg-green-900/30 text-green-400 border-green-700 text-xs">
              {commitStatus}
            </Badge>
          )}
        </div>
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
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-400" />
                <h4 className="text-sm font-medium text-amber-400">Current Reality</h4>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAddObservation(!showAddObservation)}
                className="text-amber-400 hover:text-amber-300 h-6 px-2"
              >
                <Plus className="w-3 h-3 mr-1" />
                Add
              </Button>
            </div>
            {showAddObservation && (
              <div className="mb-2 bg-amber-900/30 border border-amber-700/30 rounded-lg p-3 space-y-2">
                <Textarea
                  value={newObservation}
                  onChange={(e) => setNewObservation(e.target.value)}
                  placeholder="Describe current reality observation..."
                  className="bg-gray-900 border-amber-700/50 text-sm"
                  rows={2}
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={handleAddObservation}
                    disabled={submitting || !newObservation.trim()}
                    className="bg-amber-600 hover:bg-amber-700 h-7"
                  >
                    {submitting ? <RefreshCw className="w-3 h-3 animate-spin mr-1" /> : <Save className="w-3 h-3 mr-1" />}
                    Save & Commit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {setShowAddObservation(false); setNewObservation('');}}
                    className="h-7"
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            )}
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
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <ListChecks className="w-4 h-4 text-blue-400" />
                  <h4 className="text-sm font-medium text-blue-400">
                    Action Steps ({chart.actions.length})
                  </h4>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAddAction(!showAddAction)}
                  className="text-blue-400 hover:text-blue-300 h-6 px-2"
                >
                  <Plus className="w-3 h-3 mr-1" />
                  Add
                </Button>
              </div>
              {showAddAction && (
                <div className="mb-2 bg-blue-900/30 border border-blue-700/30 rounded-lg p-3 space-y-2">
                  <Input
                    value={newActionTitle}
                    onChange={(e) => setNewActionTitle(e.target.value)}
                    placeholder="Action step title..."
                    className="bg-gray-900 border-blue-700/50 text-sm h-8"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={handleAddAction}
                      disabled={submitting || !newActionTitle.trim()}
                      className="bg-blue-600 hover:bg-blue-700 h-7"
                    >
                      {submitting ? <RefreshCw className="w-3 h-3 animate-spin mr-1" /> : <Save className="w-3 h-3 mr-1" />}
                      Save & Commit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {setShowAddAction(false); setNewActionTitle('');}}
                      className="h-7"
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              )}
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

        {/* Add Action when no actions exist */}
        {(!chart.actions || chart.actions.length === 0) && (
          <>
            <Separator className="bg-gray-700" />
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <ListChecks className="w-4 h-4 text-blue-400" />
                  <h4 className="text-sm font-medium text-blue-400">Action Steps</h4>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAddAction(!showAddAction)}
                  className="text-blue-400 hover:text-blue-300 h-6 px-2"
                >
                  <Plus className="w-3 h-3 mr-1" />
                  Add
                </Button>
              </div>
              {showAddAction && (
                <div className="mb-2 bg-blue-900/30 border border-blue-700/30 rounded-lg p-3 space-y-2">
                  <Input
                    value={newActionTitle}
                    onChange={(e) => setNewActionTitle(e.target.value)}
                    placeholder="Action step title..."
                    className="bg-gray-900 border-blue-700/50 text-sm h-8"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={handleAddAction}
                      disabled={submitting || !newActionTitle.trim()}
                      className="bg-blue-600 hover:bg-blue-700 h-7"
                    >
                      {submitting ? <RefreshCw className="w-3 h-3 animate-spin mr-1" /> : <Save className="w-3 h-3 mr-1" />}
                      Save & Commit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {setShowAddAction(false); setNewActionTitle('');}}
                      className="h-7"
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              )}
              <p className="text-gray-500 text-sm">No action steps yet</p>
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
