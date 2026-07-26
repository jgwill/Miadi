'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { WorkspaceChartPanel } from '@/components/stc/workspace-chart-panel';

interface STCWorkspace {
  id: string;
  repository: string;
  localPath: string;
  description?: string;
  stcFiles: {
    enabled: boolean;
    files: string[];
    autoCreate: boolean;
  };
  bots: {
    stcgoal: { enabled: boolean; autoSync: boolean };
    stcissue: { enabled: boolean; autoSync: boolean };
    stcmastery: { enabled: boolean; autoSync: boolean };
    stckin: { enabled: boolean; autoSync: boolean };
  };
  createdAt: string;
  updatedAt: string;
}

export default function STCConfigPage() {
  const [workspaces, setWorkspaces] = useState<STCWorkspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [expandedWorkspaces, setExpandedWorkspaces] = useState<Set<string>>(new Set());
  const [formData, setFormData] = useState({
    repository: '',
    localPath: '',
    description: '',
  });

  useEffect(() => {
    loadWorkspaces();
  }, []);

  async function loadWorkspaces() {
    try {
      setLoading(true);
      const res = await fetch('/api/stc/workspaces');
      const data = await res.json();
      if (data.success) {
        setWorkspaces(data.workspaces);
      } else {
        setError(data.error || 'Failed to load workspaces');
      }
    } catch (err) {
      setError('Failed to load workspaces');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch('/api/stc/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.success) {
        setShowForm(false);
        setFormData({ repository: '', localPath: '', description: '' });
        loadWorkspaces();
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Failed to save workspace');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this workspace mapping?')) return;
    try {
      const res = await fetch(`/api/stc/workspaces?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        loadWorkspaces();
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Failed to delete workspace');
    }
  }

  function toggleWorkspace(id: string) {
    const newExpanded = new Set(expandedWorkspaces);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedWorkspaces(newExpanded);
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-6xl mx-auto">
        <header className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold mb-2">🔧 STC Workspaces Configuration</h1>
            <p className="text-gray-400">
              Map GitHub repositories to local workspace paths for STC bot processing
            </p>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <Link href="/stc-steering" className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 rounded text-sm font-medium transition-colors">
              🌿 Steering
            </Link>
            <Link href="/stc-monitor" className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded text-sm font-medium transition-colors">
              📊 Monitor
            </Link>
          </div>
        </header>

        {error && (
          <div className="bg-red-900/50 border border-red-500 rounded p-4 mb-6">
            <p className="text-red-300">{error}</p>
            <button onClick={() => setError(null)} className="text-sm underline mt-2">
              Dismiss
            </button>
          </div>
        )}

        <div className="mb-6">
          <button
            onClick={() => setShowForm(!showForm)}
            className="bg-cyan-600 hover:bg-cyan-700 px-4 py-2 rounded font-medium"
          >
            {showForm ? 'Cancel' : '+ Add Workspace'}
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmit} className="bg-gray-800 rounded-lg p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4">Add Workspace Mapping</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Repository</label>
                <input
                  type="text"
                  placeholder="owner/repo (e.g., jgwill/jgtsrc)"
                  value={formData.repository}
                  onChange={(e) => setFormData({ ...formData, repository: e.target.value })}
                  className="w-full bg-gray-700 rounded px-3 py-2 text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Local Path</label>
                <input
                  type="text"
                  placeholder="/b/trading"
                  value={formData.localPath}
                  onChange={(e) => setFormData({ ...formData, localPath: e.target.value })}
                  className="w-full bg-gray-700 rounded px-3 py-2 text-white"
                  required
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium mb-1">Description (optional)</label>
                <input
                  type="text"
                  placeholder="Trading tools and scripts"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full bg-gray-700 rounded px-3 py-2 text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="mt-4 bg-green-600 hover:bg-green-700 px-4 py-2 rounded font-medium"
            >
              Save Workspace
            </button>
          </form>
        )}

        {loading ? (
          <div className="text-center py-8">
            <div className="animate-spin text-4xl">⏳</div>
            <p className="mt-2 text-gray-400">Loading workspaces...</p>
          </div>
        ) : workspaces.length === 0 ? (
          <div className="text-center py-12 bg-gray-800 rounded-lg">
            <p className="text-2xl mb-2">📂</p>
            <p className="text-gray-400">No workspaces configured yet.</p>
            <p className="text-gray-500 text-sm mt-1">
              Add a workspace to map a GitHub repo to a local path.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {workspaces.map((ws) => (
              <div
                key={ws.id}
                className="bg-gray-800 rounded-lg border border-gray-700"
              >
                {/* Workspace Header */}
                <div className="p-6">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <h3 className="text-xl font-semibold text-cyan-400">
                        {ws.repository}
                      </h3>
                      {ws.description && (
                        <p className="text-gray-400 text-sm mt-1">{ws.description}</p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => toggleWorkspace(ws.id)}
                        className="text-gray-400 hover:text-white text-sm px-3 py-1 rounded border border-gray-600"
                      >
                        {expandedWorkspaces.has(ws.id) ? '▼ Chart' : '▶ Chart'}
                      </button>
                      <button
                        onClick={() => handleDelete(ws.id)}
                        className="text-red-400 hover:text-red-300 text-sm"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-500">Local Path:</span>
                      <code className="ml-2 bg-gray-700 px-2 py-1 rounded">
                        {ws.localPath}
                      </code>
                    </div>
                    <div>
                      <span className="text-gray-500">STC Files:</span>
                      <span className="ml-2">
                        {ws.stcFiles.files.join(', ')}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-4">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          ws.bots.stcgoal.enabled ? 'bg-green-500' : 'bg-gray-500'
                        }`}
                      />
                      <span className="text-sm">@stcgoal</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          ws.bots.stcissue.enabled ? 'bg-green-500' : 'bg-gray-500'
                        }`}
                      />
                      <span className="text-sm">@stcissue</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          ws.bots.stcmastery.enabled ? 'bg-green-500' : 'bg-gray-500'
                        }`}
                      />
                      <span className="text-sm">@stcmastery</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          ws.bots.stckin.enabled ? 'bg-green-500' : 'bg-gray-500'
                        }`}
                      />
                      <span className="text-sm">@stckin</span>
                    </div>
                  </div>

                  <div className="mt-3 text-xs text-gray-500">
                    Updated: {new Date(ws.updatedAt).toLocaleString()}
                  </div>
                </div>

                {/* Expandable Chart Panel */}
                {expandedWorkspaces.has(ws.id) && (
                  <div className="border-t border-gray-700 p-6">
                    <WorkspaceChartPanel 
                      repository={ws.repository} 
                      localPath={ws.localPath}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 p-6 bg-gray-800/50 rounded-lg border border-gray-700">
          <h2 className="text-lg font-semibold mb-3">📚 STC Files</h2>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
            <div className="bg-gray-700/50 p-3 rounded">
              <div className="font-medium text-cyan-400">STC.md</div>
              <div className="text-gray-400">Master chart overview</div>
            </div>
            <div className="bg-gray-700/50 p-3 rounded">
              <div className="font-medium text-green-400">STCGOAL.md</div>
              <div className="text-gray-400">Desired outcomes</div>
            </div>
            <div className="bg-gray-700/50 p-3 rounded">
              <div className="font-medium text-yellow-400">STCISSUE.md</div>
              <div className="text-gray-400">Current reality</div>
            </div>
            <div className="bg-gray-700/50 p-3 rounded">
              <div className="font-medium text-purple-400">STCMASTERY.md</div>
              <div className="text-gray-400">Skills to develop</div>
            </div>
            <div className="bg-gray-700/50 p-3 rounded">
              <div className="font-medium text-pink-400">STCKIN.md</div>
              <div className="text-gray-400">Kinship and relations</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
