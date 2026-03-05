'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Target, MapPin, ListChecks, Calendar, TrendingUp, CheckCircle2, Circle,
  BookOpen, RefreshCw, Plus, Save, X, GitCommit, ArrowLeft,
  Pencil, Trash2, Telescope, ChevronRight
} from "lucide-react";
import { parseJSONL, organizeData } from '@/lib/coaia/jsonl-parser';
import { ChartEditor } from '@/lib/coaia/chart-editor';
import type { Chart, ParsedData, EntityRecord } from '@/lib/coaia/types';

interface WorkspaceChartPanelProps {
  repository: string;
  localPath: string;
}

export function WorkspaceChartPanel({ repository, localPath }: WorkspaceChartPanelProps) {
  // Data states
  const [parsedData, setParsedData] = useState<ParsedData | null>(null);
  const [chartFiles, setChartFiles] = useState<{ file: string; content: string }[]>([]);
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [commitStatus, setCommitStatus] = useState<string | null>(null);

  // Chart navigation stack (for sub-chart drill-down)
  const [chartStack, setChartStack] = useState<string[]>([]);

  // Editing states
  const [editingDO, setEditingDO] = useState(false);
  const [editDOText, setEditDOText] = useState('');
  const [editingCRIndex, setEditingCRIndex] = useState<number | null>(null);
  const [editCRText, setEditCRText] = useState('');
  const [showAddObservation, setShowAddObservation] = useState(false);
  const [newObservation, setNewObservation] = useState('');
  const [showAddAction, setShowAddAction] = useState(false);
  const [newActionTitle, setNewActionTitle] = useState('');
  const [newActionCR, setNewActionCR] = useState('');
  const [editingActionId, setEditingActionId] = useState<string | null>(null);
  const [editActionText, setEditActionText] = useState('');
  const [telescopeActionId, setTelescopeActionId] = useState<string | null>(null);
  const [telescopeCR, setTelescopeCR] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/stc/jsonl?repository=${encodeURIComponent(repository)}`);
      const data = await res.json();
      if (data.success && data.files?.length > 0) {
        setChartFiles(data.files);
        // Parse the active file
        const idx = Math.min(activeFileIdx, data.files.length - 1);
        const records = parseJSONL(data.files[idx].content);
        const organized = organizeData(records);
        setParsedData(organized);
        // Set initial chart if stack empty
        if (chartStack.length === 0 && organized.rootCharts.length > 0) {
          setChartStack([organized.rootCharts[0].id]);
        }
      } else {
        setParsedData(null);
        setChartFiles([]);
      }
    } catch (err) {
      setError('Failed to load chart data');
    } finally {
      setLoading(false);
    }
  }, [repository, activeFileIdx]);

  useEffect(() => { loadData(); }, [loadData]);

  function showStatus(msg: string) {
    setCommitStatus(msg);
    setTimeout(() => setCommitStatus(null), 3000);
  }

  // Apply an edit via ChartEditor and save JSONL
  async function applyEdit(editFn: (editor: ChartEditor) => void, statusMsg?: string) {
    if (!parsedData || chartFiles.length === 0) return;
    setSubmitting(true);
    try {
      const editor = new ChartEditor(parsedData);
      editFn(editor);
      const updatedData = editor.getUpdatedData();
      const jsonlContent = editor.exportToJSONL();
      const activeFile = chartFiles[activeFileIdx];

      const res = await fetch('/api/stc/jsonl', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repository,
          file: activeFile.file,
          content: jsonlContent,
          commitMessage: statusMsg ? `[coaia] ${statusMsg}` : '[coaia] Chart updated',
        }),
      });
      const result = await res.json();
      if (result.success) {
        setParsedData(updatedData);
        showStatus(statusMsg || '✓ Saved');
        // Update cached file content
        const newFiles = [...chartFiles];
        newFiles[activeFileIdx] = { ...activeFile, content: jsonlContent };
        setChartFiles(newFiles);
        return updatedData;
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to save changes');
    } finally {
      setSubmitting(false);
    }
    return null;
  }

  // Initialize chart via old API (for new workspaces)
  async function initializeChart() {
    setSubmitting(true);
    try {
      const res = await fetch('/api/stc/charts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'initialize',
          repository,
          options: {
            desiredOutcome: `Successful development and collaboration on ${repository}`,
            currentReality: 'Repository initialized with STC bot integration',
          }
        })
      });
      const data = await res.json();
      if (data.success) {
        await loadData();
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Failed to initialize chart');
    } finally {
      setSubmitting(false);
    }
  }

  // Get active chart from navigation stack
  const activeChart: Chart | null = parsedData && chartStack.length > 0
    ? parsedData.charts.find(c => c.id === chartStack[chartStack.length - 1]) || null
    : null;

  // Navigate into a sub-chart
  function navigateToSubChart(chartId: string) {
    setChartStack(prev => [...prev, chartId]);
    // Reset editing states
    setEditingDO(false); setEditingCRIndex(null); setEditingActionId(null); setTelescopeActionId(null);
  }

  function navigateBack() {
    if (chartStack.length > 1) {
      setChartStack(prev => prev.slice(0, -1));
      setEditingDO(false); setEditingCRIndex(null); setEditingActionId(null); setTelescopeActionId(null);
    }
  }

  // ─── Handlers ──────────────────────────────────────
  async function handleSaveDO() {
    if (!editDOText.trim() || !activeChart) return;
    const result = await applyEdit(
      editor => editor.updateDesiredOutcome(activeChart.id, editDOText.trim()),
      'Desired outcome updated'
    );
    if (result) { setEditingDO(false); setEditDOText(''); }
  }

  async function handleAddObservation() {
    if (!newObservation.trim() || !activeChart) return;
    const result = await applyEdit(
      editor => editor.addCurrentRealityObservation(activeChart.id, `[${new Date().toISOString()}] ${newObservation.trim()}`),
      'Observation added'
    );
    if (result) { setNewObservation(''); setShowAddObservation(false); }
  }

  async function handleUpdateCR(index: number) {
    if (!editCRText.trim() || !activeChart) return;
    const result = await applyEdit(
      editor => editor.updateCurrentRealityObservation(activeChart.id, index, editCRText.trim()),
      'Current reality updated'
    );
    if (result) { setEditingCRIndex(null); setEditCRText(''); }
  }

  async function handleDeleteCR(index: number) {
    if (!activeChart) return;
    await applyEdit(
      editor => editor.deleteCurrentRealityObservation(activeChart.id, index),
      'Observation deleted'
    );
  }

  async function handleAddAction() {
    if (!newActionTitle.trim() || !activeChart) return;
    try {
      const result = await applyEdit(
        editor => editor.addSimpleActionStep(activeChart.chartEntity.name, newActionTitle.trim()),
        `Action added: ${newActionTitle.trim().substring(0, 50)}`
      );
      if (result) { setNewActionTitle(''); setNewActionCR(''); setShowAddAction(false); }
    } catch (err: any) {
      // If addActionStep requires due date, fall back to old API
      const res = await fetch('/api/stc/charts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add-action', repository, title: newActionTitle.trim() })
      });
      const data = await res.json();
      if (data.success) {
        showStatus('Action step added');
        setNewActionTitle(''); setNewActionCR(''); setShowAddAction(false);
        await loadData();
      } else {
        setError(data.error || err.message);
      }
    }
  }

  async function handleUpdateAction(actionName: string) {
    if (!editActionText.trim() || !activeChart) return;
    const result = await applyEdit(
      editor => editor.updateActionStep(activeChart.id, actionName, editActionText.trim()),
      'Action step updated'
    );
    if (result) { setEditingActionId(null); setEditActionText(''); }
  }

  async function handleDeleteAction(actionName: string) {
    if (!activeChart) return;
    await applyEdit(
      editor => editor.deleteActionStep(actionName),
      'Action step deleted'
    );
  }

  async function handleToggleAction(actionName: string) {
    if (!activeChart) return;
    await applyEdit(
      editor => editor.toggleActionCompletion(actionName),
      'Action toggled'
    );
  }

  async function handleTelescopeAction(actionName: string) {
    if (!activeChart) return;
    try {
      const result = await applyEdit(editor => {
        const newId = editor.createTelescopedChartFromAction(activeChart.chartEntity.name, actionName, telescopeCR || undefined);
        // Mark original action as telescoped
        const entity = (editor as any).entities?.get(actionName);
        if (entity) {
          entity.metadata.isTelescopedChart = true;
          entity.metadata.telescopedChartId = newId;
        }
      }, 'Sub-chart created via telescope');
      if (result) {
        setTelescopeActionId(null);
        setTelescopeCR('');
        // Navigate to the new sub-chart
        const newChart = result.charts.find(c => c.parentChart && c.desiredOutcome?.observations[0] === activeChart.actions.find(a => a.name === actionName)?.observations[0]);
        if (newChart) navigateToSubChart(newChart.id);
      }
    } catch (err: any) {
      setError(err.message || 'Telescope failed');
    }
  }

  async function handleCommitChanges() {
    const res = await fetch('/api/stc/charts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'commit', repository, message: '[coaia] Manual chart commit from UI' })
    });
    const data = await res.json();
    showStatus(data.success ? 'Committed' : (data.error || 'Commit failed'));
  }

  // ─── Render ──────────────────────────────────────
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

  if (!parsedData || !activeChart) {
    return (
      <Card className="bg-gray-800/50 border-gray-700">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-cyan-400" />
            Structural Tension Chart
          </CardTitle>
          <CardDescription className="text-gray-400">No chart exists for this workspace yet</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={initializeChart} disabled={submitting} className="bg-cyan-600 hover:bg-cyan-700">
            {submitting ? <><RefreshCw className="w-4 h-4 mr-2 animate-spin" />Initializing...</> : <><Plus className="w-4 h-4 mr-2" />Initialize Chart</>}
          </Button>
          {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
        </CardContent>
      </Card>
    );
  }

  const chart = activeChart;

  return (
    <Card className="bg-gray-800/50 border-gray-700">
      <CardHeader className="pb-3">
        {/* File selector if multiple JSONL files */}
        {chartFiles.length > 1 && (
          <div className="flex gap-1 mb-2 flex-wrap">
            {chartFiles.map((f, idx) => (
              <Button
                key={f.file}
                variant={idx === activeFileIdx ? "default" : "outline"}
                size="sm"
                className="h-6 text-xs"
                onClick={() => {
                  setActiveFileIdx(idx);
                  setChartStack([]);
                  const records = parseJSONL(f.content);
                  const organized = organizeData(records);
                  setParsedData(organized);
                  if (organized.rootCharts.length > 0) {
                    setChartStack([organized.rootCharts[0].id]);
                  }
                }}
              >
                {f.file.replace('.jsonl', '')}
              </Button>
            ))}
          </div>
        )}
        {/* Multiple root charts selector */}
        {parsedData.rootCharts.length > 1 && chartStack.length <= 1 && (
          <div className="flex gap-1 mb-2 flex-wrap">
            {parsedData.rootCharts.map(rc => (
              <Button
                key={rc.id}
                variant={chart.id === rc.id ? "default" : "outline"}
                size="sm"
                className="h-6 text-xs"
                onClick={() => setChartStack([rc.id])}
              >
                {rc.desiredOutcome?.observations[0]?.substring(0, 40) || rc.id}
              </Button>
            ))}
          </div>
        )}
        {/* Breadcrumb navigation */}
        {chartStack.length > 1 && (
          <div className="flex items-center gap-1 mb-2 text-xs text-gray-400 flex-wrap">
            {chartStack.map((cid, idx) => {
              const c = parsedData.charts.find(ch => ch.id === cid);
              return (
                <span key={cid} className="flex items-center gap-1">
                  {idx > 0 && <ChevronRight className="w-3 h-3" />}
                  <button
                    onClick={() => setChartStack(chartStack.slice(0, idx + 1))}
                    className={`hover:text-white transition-colors ${idx === chartStack.length - 1 ? 'text-cyan-400 font-medium' : ''}`}
                  >
                    {c?.desiredOutcome?.observations[0]?.substring(0, 30) || cid}
                    {idx < chartStack.length - 1 ? '...' : ''}
                  </button>
                </span>
              );
            })}
          </div>
        )}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {chartStack.length > 1 && (
              <Button variant="ghost" size="sm" onClick={navigateBack} className="h-7 px-2">
                <ArrowLeft className="w-4 h-4" />
              </Button>
            )}
            <CardTitle className="text-lg flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-cyan-400" />
              {chart.level > 0 ? 'Sub-Chart' : 'Structural Tension Chart'}
              {chart.level > 0 && <Badge variant="outline" className="text-xs bg-purple-900/30 text-purple-300 border-purple-700">Level {chart.level}</Badge>}
            </CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={handleCommitChanges} disabled={submitting} title="Commit & push chart changes">
              <GitCommit className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={loadData}>
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <CardDescription className="text-gray-400">Chart ID: {chart.id}</CardDescription>
          {commitStatus && (
            <Badge variant="outline" className="bg-green-900/30 text-green-400 border-green-700 text-xs">{commitStatus}</Badge>
          )}
        </div>
        {error && (
          <div className="mt-2 text-red-400 text-xs flex items-center gap-2">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="underline">dismiss</button>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4">

        {/* ═══ 1. DESIRED OUTCOME ═══ */}
        {chart.desiredOutcome && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-emerald-400" />
                <h4 className="text-sm font-medium text-emerald-400">Desired Outcome</h4>
              </div>
              {!editingDO && (
                <Button variant="ghost" size="sm" onClick={() => { setEditingDO(true); setEditDOText(chart.desiredOutcome!.observations[0] || ''); }} className="text-emerald-400 hover:text-emerald-300 h-6 px-2">
                  <Pencil className="w-3 h-3" />
                </Button>
              )}
            </div>
            {editingDO ? (
              <div className="bg-emerald-900/20 border border-emerald-700/30 rounded-lg p-3 space-y-2">
                <Textarea value={editDOText} onChange={e => setEditDOText(e.target.value)} className="bg-gray-900 border-emerald-700/50 text-sm" rows={3} autoFocus />
                <div className="flex gap-2">
                  <Button size="sm" onClick={handleSaveDO} disabled={submitting || !editDOText.trim()} className="bg-emerald-600 hover:bg-emerald-700 h-7"><Save className="w-3 h-3 mr-1" /> Save</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setEditingDO(false); setEditDOText(''); }} className="h-7"><X className="w-3 h-3" /></Button>
                </div>
              </div>
            ) : (
              <div className="bg-emerald-900/20 border border-emerald-700/30 rounded-lg p-3">
                {chart.desiredOutcome.observations.map((obs, idx) => (
                  <p key={idx} className="text-sm text-gray-300">{obs}</p>
                ))}
              </div>
            )}
          </div>
        )}

        <Separator className="bg-gray-700" />

        {/* ═══ 2. ACTION STEPS (between DO and CR) ═══ */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <ListChecks className="w-4 h-4 text-blue-400" />
              <h4 className="text-sm font-medium text-blue-400">
                Action Steps {chart.actions.length > 0 ? `(${chart.actions.length})` : ''}
              </h4>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setShowAddAction(!showAddAction)} className="text-blue-400 hover:text-blue-300 h-6 px-2">
              <Plus className="w-3 h-3 mr-1" />Add
            </Button>
          </div>
          {showAddAction && (
            <div className="mb-2 bg-blue-900/30 border border-blue-700/30 rounded-lg p-3 space-y-2">
              <Input value={newActionTitle} onChange={e => setNewActionTitle(e.target.value)} placeholder="Action step title..." className="bg-gray-900 border-blue-700/50 text-sm h-8" />
              <Textarea value={newActionCR} onChange={e => setNewActionCR(e.target.value)} placeholder="Current reality for this action (honest assessment)..." className="bg-gray-900 border-blue-700/50 text-sm" rows={2} />
              <div className="flex gap-2">
                <Button size="sm" onClick={handleAddAction} disabled={submitting || !newActionTitle.trim()} className="bg-blue-600 hover:bg-blue-700 h-7">
                  {submitting ? <RefreshCw className="w-3 h-3 animate-spin mr-1" /> : <Save className="w-3 h-3 mr-1" />}
                  Save & Commit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => { setShowAddAction(false); setNewActionTitle(''); setNewActionCR(''); }} className="h-7"><X className="w-3 h-3" /></Button>
              </div>
            </div>
          )}
          {chart.actions.length > 0 ? (
            <div className="space-y-2">
              {chart.actions.map((action) => {
                const isComplete = action.metadata?.completionStatus === true;
                const isTelescoped = action.metadata?.isTelescopedChart === true;
                const isEditingThis = editingActionId === action.name;
                const isTelescopingThis = telescopeActionId === action.name;
                const subChart = isTelescoped ? chart.subCharts.find(sc => sc.desiredOutcome?.observations[0] === action.observations[0]) : undefined;

                return (
                  <div key={action.name} className={`group relative bg-blue-900/20 border rounded p-2 ${isComplete ? 'border-green-700/30 bg-green-900/10' : isTelescoped ? 'border-purple-700/30 bg-purple-900/10' : 'border-blue-700/30'}`}>
                    {isEditingThis ? (
                      <div className="space-y-2">
                        <Input value={editActionText} onChange={e => setEditActionText(e.target.value)} className="bg-gray-900 border-blue-700/50 text-sm h-8" autoFocus onKeyDown={e => { if (e.key === 'Enter') handleUpdateAction(action.name); }} />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => handleUpdateAction(action.name)} disabled={submitting} className="bg-blue-600 hover:bg-blue-700 h-6 text-xs"><Save className="w-3 h-3 mr-1" /> Save</Button>
                          <Button size="sm" variant="ghost" onClick={() => { setEditingActionId(null); setEditActionText(''); }} className="h-6 text-xs"><X className="w-3 h-3" /></Button>
                        </div>
                      </div>
                    ) : isTelescopingThis ? (
                      <div className="space-y-2">
                        <p className="text-xs text-purple-300 mb-1">🔭 Telescope &quot;{action.observations[0]}&quot; into a sub-chart</p>
                        <Textarea value={telescopeCR} onChange={e => setTelescopeCR(e.target.value)} placeholder="Current reality for this sub-chart..." className="bg-gray-900 border-purple-700/50 text-sm" rows={2} autoFocus />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => handleTelescopeAction(action.name)} disabled={submitting} className="bg-purple-600 hover:bg-purple-700 h-6 text-xs">
                            <Telescope className="w-3 h-3 mr-1" /> Create Sub-Chart
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => { setTelescopeActionId(null); setTelescopeCR(''); }} className="h-6 text-xs"><X className="w-3 h-3" /></Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2">
                        <button onClick={() => handleToggleAction(action.name)} className="mt-0.5 flex-shrink-0" title={isComplete ? 'Mark incomplete' : 'Mark complete'}>
                          {isComplete ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <Circle className="w-4 h-4 text-blue-400" />}
                        </button>
                        <span className={`text-sm flex-1 ${isComplete ? 'text-gray-500 line-through' : 'text-gray-300'}`}>
                          {action.observations[0] || action.name}
                          {isTelescoped && (
                            <Badge variant="outline" className="ml-2 text-xs bg-purple-900/30 text-purple-300 border-purple-700 cursor-pointer"
                              onClick={() => subChart ? navigateToSubChart(subChart.id) : undefined}
                            >
                              📊 {subChart ? 'View Sub-Chart →' : 'Telescoped'}
                            </Badge>
                          )}
                        </span>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                          {isTelescoped && subChart && (
                            <Button variant="ghost" size="sm" className="h-5 w-5 p-0 text-purple-400 hover:text-purple-300"
                              onClick={() => navigateToSubChart(subChart.id)}
                              title="Navigate to sub-chart"
                            >
                              <ChevronRight className="w-3 h-3" />
                            </Button>
                          )}
                          {!isTelescoped && (
                            <Button variant="ghost" size="sm" className="h-5 w-5 p-0 text-purple-400 hover:text-purple-300"
                              onClick={() => { setTelescopeActionId(action.name); setTelescopeCR(''); }}
                              title="Telescope into sub-chart"
                            >
                              <Telescope className="w-3 h-3" />
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" className="h-5 w-5 p-0 text-gray-400 hover:text-white"
                            onClick={() => { setEditingActionId(action.name); setEditActionText(action.observations[0] || ''); }}
                            title="Edit"
                          >
                            <Pencil className="w-3 h-3" />
                          </Button>
                          <Button variant="ghost" size="sm" className="h-5 w-5 p-0 text-red-400 hover:text-red-300"
                            onClick={() => handleDeleteAction(action.name)}
                            title="Delete"
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-gray-500 text-sm">No action steps yet</p>
          )}
        </div>

        {/* Sub-charts list */}
        {chart.subCharts.length > 0 && (
          <>
            <Separator className="bg-gray-700" />
            <div>
              <h4 className="text-sm font-medium text-purple-400 mb-2 flex items-center gap-2">
                <Telescope className="w-4 h-4" />
                Sub-Charts ({chart.subCharts.length})
              </h4>
              <div className="space-y-1">
                {chart.subCharts.map(sc => (
                  <button
                    key={sc.id}
                    onClick={() => navigateToSubChart(sc.id)}
                    className="w-full text-left bg-purple-900/20 border border-purple-700/30 rounded p-2 hover:bg-purple-900/30 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-300">{sc.desiredOutcome?.observations[0] || sc.id}</span>
                      <ChevronRight className="w-4 h-4 text-purple-400" />
                    </div>
                    <span className="text-xs text-gray-500">Level {sc.level} • {sc.actions.length} actions</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        <Separator className="bg-gray-700" />

        {/* ═══ 3. CURRENT REALITY ═══ */}
        {chart.currentReality && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-400" />
                <h4 className="text-sm font-medium text-amber-400">Current Reality</h4>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setShowAddObservation(!showAddObservation)} className="text-amber-400 hover:text-amber-300 h-6 px-2">
                <Plus className="w-3 h-3 mr-1" />Add
              </Button>
            </div>
            {showAddObservation && (
              <div className="mb-2 bg-amber-900/30 border border-amber-700/30 rounded-lg p-3 space-y-2">
                <Textarea value={newObservation} onChange={e => setNewObservation(e.target.value)} placeholder="Describe current reality observation..." className="bg-gray-900 border-amber-700/50 text-sm" rows={2} />
                <div className="flex gap-2">
                  <Button size="sm" onClick={handleAddObservation} disabled={submitting || !newObservation.trim()} className="bg-amber-600 hover:bg-amber-700 h-7">
                    {submitting ? <RefreshCw className="w-3 h-3 animate-spin mr-1" /> : <Save className="w-3 h-3 mr-1" />}Save & Commit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setShowAddObservation(false); setNewObservation(''); }} className="h-7"><X className="w-3 h-3" /></Button>
                </div>
              </div>
            )}
            <div className="bg-amber-900/20 border border-amber-700/30 rounded-lg p-3">
              <ScrollArea className="max-h-48">
                {chart.currentReality.observations.map((obs, idx) => (
                  <div key={idx} className="group relative mb-1">
                    {editingCRIndex === idx ? (
                      <div className="space-y-2">
                        <Textarea value={editCRText} onChange={e => setEditCRText(e.target.value)} className="bg-gray-900 border-amber-700/50 text-sm" rows={2} autoFocus />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => handleUpdateCR(idx)} disabled={submitting} className="bg-amber-600 hover:bg-amber-700 h-6 text-xs"><Save className="w-3 h-3 mr-1" /> Save</Button>
                          <Button size="sm" variant="ghost" onClick={() => { setEditingCRIndex(null); setEditCRText(''); }} className="h-6 text-xs"><X className="w-3 h-3" /></Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 pr-12">
                        <p className="text-sm text-gray-300 flex-1">{obs}</p>
                        <div className="absolute right-0 top-0 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="sm" className="h-5 w-5 p-0 text-amber-400 hover:text-amber-300" onClick={() => { setEditingCRIndex(idx); setEditCRText(obs); }} title="Edit"><Pencil className="w-3 h-3" /></Button>
                          {chart.currentReality!.observations.length > 1 && (
                            <Button variant="ghost" size="sm" className="h-5 w-5 p-0 text-red-400 hover:text-red-300" onClick={() => handleDeleteCR(idx)} title="Delete"><Trash2 className="w-3 h-3" /></Button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </ScrollArea>
            </div>
          </div>
        )}

        {/* Narrative Beats */}
        {chart.narrativeBeats && chart.narrativeBeats.length > 0 && (
          <>
            <Separator className="bg-gray-700" />
            <div>
              <div className="flex items-center gap-2 mb-2">
                <BookOpen className="w-4 h-4 text-purple-400" />
                <h4 className="text-sm font-medium text-purple-400">Narrative Beats ({chart.narrativeBeats.length})</h4>
              </div>
              <div className="space-y-1 text-sm text-gray-400">
                {chart.narrativeBeats.slice(0, 3).map((beat, idx) => (
                  <p key={idx}>• {beat.observations[0] || beat.name}</p>
                ))}
                {chart.narrativeBeats.length > 3 && <p className="text-gray-500">+{chart.narrativeBeats.length - 3} more...</p>}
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
                <span>Updated: {new Date(chart.chartEntity.metadata.updatedAt).toLocaleDateString()}</span>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
