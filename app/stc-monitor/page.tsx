'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

interface ActionSummary {
  name: string;
  title: string;
  completed: boolean;
  isTelescoped: boolean;
}

interface ChartSummary {
  chartId: string;
  repository: string;
  desiredOutcome?: string;
  currentReality?: string;
  actionCount: number;
  completedActions: number;
  lastUpdated: string;
  actions: ActionSummary[];
}

export default function STCMonitorPage() {
  const [charts, setCharts] = useState<ChartSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedChart, setExpandedChart] = useState<string | null>(null);

  useEffect(() => {
    loadAllCharts();
    const interval = setInterval(loadAllCharts, 30000);
    return () => clearInterval(interval);
  }, []);

  async function loadAllCharts() {
    try {
      setLoading(true);
      const wsRes = await fetch('/api/stc/workspaces');
      const wsData = await wsRes.json();
      if (!wsData.success) return;

      const allCharts: ChartSummary[] = [];
      for (const ws of wsData.workspaces) {
        try {
          const chartRes = await fetch(`/api/stc/charts?repository=${encodeURIComponent(ws.repository)}&full=true`);
          const chartData = await chartRes.json();
          if (chartData.success && chartData.charts) {
            for (const c of chartData.charts) {
              const actions: ActionSummary[] = (c.actions || []).map((a: any) => ({
                name: a.name,
                title: a.observations?.[0] || a.name,
                completed: a.metadata?.completionStatus === true,
                isTelescoped: a.metadata?.isTelescopedChart === true,
              }));
              const completed = actions.filter(a => a.completed).length;
              allCharts.push({
                chartId: c.chartId,
                repository: ws.repository,
                desiredOutcome: c.desiredOutcome?.observations?.[0],
                currentReality: c.currentReality?.observations?.slice(-1)[0],
                actionCount: actions.length,
                completedActions: completed,
                lastUpdated: c.chartEntity?.metadata?.updatedAt || '',
                actions,
              });
            }
          }
        } catch {}
      }
      setCharts(allCharts);
    } finally {
      setLoading(false);
    }
  }

  const progressPercent = (c: ChartSummary) =>
    c.actionCount > 0 ? Math.round((c.completedActions / c.actionCount) * 100) : 0;

  const toggleExpand = (key: string) => {
    setExpandedChart(prev => prev === key ? null : key);
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-6xl mx-auto">
        <header className="mb-8 flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2">📊 STC Monitor</h1>
            <p className="text-gray-400">Real-time overview of all structural tension charts across workspaces</p>
            <p className="text-gray-500 text-sm mt-1">Auto-refreshes every 30s • Click charts to expand actions</p>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <Link href="/stc-steering" className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded text-sm font-medium transition-colors">
              🌿 Steering
            </Link>
            <Link href="/stc-config" className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 rounded text-sm font-medium transition-colors">
              🔧 Configure
            </Link>
          </div>
        </header>

        {loading && charts.length === 0 ? (
          <div className="text-center py-12">
            <div className="animate-spin text-4xl">⏳</div>
            <p className="mt-2 text-gray-400">Loading charts...</p>
          </div>
        ) : charts.length === 0 ? (
          <div className="text-center py-12 bg-gray-800 rounded-lg">
            <p className="text-2xl mb-2">📭</p>
            <p className="text-gray-400">No charts found across workspaces.</p>
            <p className="text-gray-500 text-sm mt-1">
              Configure workspaces in <Link href="/stc-config" className="text-cyan-400 underline">/stc-config</Link> first.
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {charts.map((c) => {
              const key = `${c.repository}-${c.chartId}`;
              const isExpanded = expandedChart === key;
              return (
                <div key={key} className={`bg-gray-800 rounded-lg border transition-colors ${isExpanded ? 'border-cyan-600' : 'border-gray-700 hover:border-gray-600'}`}>
                  {/* Clickable header */}
                  <button
                    onClick={() => toggleExpand(key)}
                    className="w-full text-left p-6 pb-4"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="text-lg font-semibold text-cyan-400">{c.repository}</h3>
                        <p className="text-xs text-gray-500">Chart: {c.chartId}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        {c.lastUpdated && (
                          <span className="text-xs text-gray-500">
                            Updated: {new Date(c.lastUpdated).toLocaleString()}
                          </span>
                        )}
                        <span className="text-gray-500">{isExpanded ? '▼' : '▶'}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                      {c.desiredOutcome && (
                        <div className="bg-emerald-900/20 border border-emerald-700/30 rounded p-3">
                          <p className="text-xs text-emerald-400 font-medium mb-1">🎯 Desired Outcome</p>
                          <p className="text-sm text-gray-300 line-clamp-2">{c.desiredOutcome}</p>
                        </div>
                      )}
                      {c.currentReality && (
                        <div className="bg-amber-900/20 border border-amber-700/30 rounded p-3">
                          <p className="text-xs text-amber-400 font-medium mb-1">📍 Current Reality</p>
                          <p className="text-sm text-gray-300 line-clamp-2">{c.currentReality}</p>
                        </div>
                      )}
                    </div>

                    {c.actionCount > 0 && (
                      <div>
                        <div className="flex justify-between text-xs text-gray-400 mb-1">
                          <span>Actions: {c.completedActions}/{c.actionCount}</span>
                          <span>{progressPercent(c)}%</span>
                        </div>
                        <div className="w-full bg-gray-700 rounded-full h-2">
                          <div
                            className="bg-blue-500 h-2 rounded-full transition-all"
                            style={{ width: `${progressPercent(c)}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </button>

                  {/* Expanded actions list */}
                  {isExpanded && c.actions.length > 0 && (
                    <div className="px-6 pb-6 pt-0 border-t border-gray-700">
                      <h4 className="text-sm font-medium text-blue-400 mt-4 mb-3">📋 Action Steps</h4>
                      <div className="space-y-2">
                        {c.actions.map((action) => (
                          <div
                            key={action.name}
                            className={`flex items-center gap-3 p-2 rounded text-sm ${
                              action.completed
                                ? 'bg-green-900/20 border border-green-700/30'
                                : action.isTelescoped
                                ? 'bg-purple-900/20 border border-purple-700/30'
                                : 'bg-blue-900/20 border border-blue-700/30'
                            }`}
                          >
                            <span className="flex-shrink-0">
                              {action.completed ? '✅' : action.isTelescoped ? '🔭' : '⬜'}
                            </span>
                            <span className={`flex-1 ${action.completed ? 'text-gray-500 line-through' : 'text-gray-300'}`}>
                              {action.title}
                            </span>
                            {action.isTelescoped && (
                              <span className="text-xs text-purple-400 bg-purple-900/30 px-2 py-0.5 rounded">Sub-Chart</span>
                            )}
                          </div>
                        ))}
                      </div>
                      <div className="mt-4">
                        <Link
                          href="/stc-config"
                          className="text-sm text-cyan-400 hover:text-cyan-300 underline"
                        >
                          Edit chart in STC Config →
                        </Link>
                      </div>
                    </div>
                  )}

                  {isExpanded && c.actions.length === 0 && (
                    <div className="px-6 pb-6 pt-0 border-t border-gray-700">
                      <p className="text-gray-500 text-sm mt-4">No action steps defined yet.</p>
                      <Link href="/stc-config" className="text-sm text-cyan-400 hover:text-cyan-300 underline mt-2 inline-block">
                        Add actions in STC Config →
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
