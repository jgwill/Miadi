'use client';

import { useState, useEffect } from 'react';

// Types
interface StoryBeat {
  id: string;
  event_id: string;
  timestamp: string;
  sequence: number;
  narrative_function: string;
  act: number;
  phase: string;
  summary: string;
  perspectives: {
    engineer: string;
    ceremony: string;
    story_engine: string;
  };
  lead_universe: string;
  coherence: number;
  content: string;
  tones: string[];
  characters: string[];
  metadata: Record<string, unknown>;
}

interface BeatsResponse {
  beats: StoryBeat[];
  total: number;
  limit: number;
  offset: number;
  filters: {
    startDate: string;
    endDate: string;
    universe?: string;
    act?: number;
    narrativeFunction?: string;
  };
}

export default function NarrativeBeatsPage() {
  const [beats, setBeats] = useState<StoryBeat[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBeat, setSelectedBeat] = useState<StoryBeat | null>(null);
  const [viewMode, setViewMode] = useState<'timeline' | 'list' | 'arc'>('timeline');

  // Filters
  const [universe, setUniverse] = useState<string>('');
  const [act, setAct] = useState<string>('');
  const [days, setDays] = useState<number>(7);

  // Fetch beats
  const fetchBeats = async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();

      // Date range
      const endDate = new Date();
      const startDate = new Date(endDate.getTime() - days * 24 * 60 * 60 * 1000);
      params.append('startDate', startDate.toISOString());
      params.append('endDate', endDate.toISOString());

      // Filters
      if (universe) params.append('universe', universe);
      if (act) params.append('act', act);
      params.append('limit', '200');

      const response = await fetch(`/api/narrative-bridge/beats?${params}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch beats: ${response.statusText}`);
      }

      const data: BeatsResponse = await response.json();
      setBeats(data.beats);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBeats();
  }, [universe, act, days]);

  // Calculate stats
  const stats = beats.reduce(
    (acc, beat) => {
      acc.universes[beat.lead_universe] = (acc.universes[beat.lead_universe] || 0) + 1;
      acc.acts[beat.act] = (acc.acts[beat.act] || 0) + 1;
      acc.functions[beat.narrative_function] = (acc.functions[beat.narrative_function] || 0) + 1;
      acc.totalCoherence += beat.coherence;
      if (beat.coherence > 0.8) acc.highCoherence++;
      return acc;
    },
    {
      universes: {} as Record<string, number>,
      acts: {} as Record<number, number>,
      functions: {} as Record<string, number>,
      totalCoherence: 0,
      highCoherence: 0,
    }
  );

  const avgCoherence = beats.length > 0 ? stats.totalCoherence / beats.length : 0;

  const universeColors = {
    engineer: { bg: 'bg-cyan-500', border: 'border-cyan-500', text: 'text-cyan-400' },
    ceremony: { bg: 'bg-purple-500', border: 'border-purple-500', text: 'text-purple-400' },
    story_engine: { bg: 'bg-pink-500', border: 'border-pink-500', text: 'text-pink-400' },
  };

  const universeGlyphs = {
    engineer: '🔧',
    ceremony: '🟣',
    story_engine: '🌸',
  };

  const universeNames = {
    engineer: 'Engineer',
    ceremony: 'Ceremony',
    story_engine: 'Story Engine',
  };

  // Render timeline view
  const renderTimeline = () => {
    const sortedBeats = [...beats].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    return (
      <div className="relative">
        {/* Timeline axis */}
        <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-gradient-to-b from-cyan-500 via-purple-500 to-pink-500 opacity-20" />

        <div className="space-y-6">
          {sortedBeats.map((beat, idx) => {
            const isLeft = idx % 2 === 0;
            const colors = universeColors[beat.lead_universe as keyof typeof universeColors];

            return (
              <div key={beat.id} className={`flex ${isLeft ? 'flex-row' : 'flex-row-reverse'} items-center gap-4`}>
                <div className={`flex-1 ${isLeft ? 'text-right' : 'text-left'}`}>
                  <div
                    onClick={() => setSelectedBeat(beat)}
                    className={`inline-block max-w-md bg-gray-900 border-2 ${colors.border} rounded-lg p-4 cursor-pointer
                      hover:shadow-lg hover:scale-105 transition-all duration-200 ${
                        selectedBeat?.id === beat.id ? 'ring-2 ring-white shadow-xl' : ''
                      }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-2xl">{universeGlyphs[beat.lead_universe as keyof typeof universeGlyphs]}</span>
                      <div className={`text-sm font-bold ${colors.text}`}>
                        {universeNames[beat.lead_universe as keyof typeof universeNames]}
                      </div>
                      <div className="text-xs bg-gray-800 px-2 py-1 rounded ml-auto">
                        Act {beat.act}
                      </div>
                    </div>

                    <div className="font-medium mb-1">{beat.content || beat.summary}</div>

                    <div className="text-xs text-gray-400">
                      {new Date(beat.timestamp).toLocaleString()}
                    </div>

                    <div className="flex items-center gap-1 mt-2">
                      <div className="text-xs ${colors.text}">{beat.narrative_function}</div>
                      <div className="ml-auto text-xs text-gray-500">
                        {(beat.coherence * 100).toFixed(0)}%
                      </div>
                    </div>
                  </div>
                </div>

                {/* Timeline dot */}
                <div className={`w-4 h-4 ${colors.bg} rounded-full border-4 border-gray-950 z-10 flex-shrink-0`} />

                <div className="flex-1" />
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // Render arc view
  const renderArc = () => {
    const act1 = beats.filter(b => b.act === 1);
    const act2 = beats.filter(b => b.act === 2);
    const act3 = beats.filter(b => b.act === 3);

    return (
      <div className="space-y-8">
        {/* Arc visualization */}
        <div className="relative h-64 bg-gray-900 rounded-lg p-6 overflow-hidden">
          <svg className="w-full h-full" viewBox="0 0 1000 200">
            {/* Arc path */}
            <path
              d="M 50 180 Q 250 20, 500 50 T 950 180"
              fill="none"
              stroke="url(#arcGradient)"
              strokeWidth="3"
              opacity="0.5"
            />

            {/* Gradient definition */}
            <defs>
              <linearGradient id="arcGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#06b6d4" />
                <stop offset="50%" stopColor="#a855f7" />
                <stop offset="100%" stopColor="#ec4899" />
              </linearGradient>
            </defs>

            {/* Act markers */}
            <circle cx="250" cy="40" r="8" fill="#06b6d4" />
            <text x="250" y="25" textAnchor="middle" fill="#06b6d4" fontSize="12">Act 1: Setup</text>

            <circle cx="500" cy="50" r="8" fill="#a855f7" />
            <text x="500" y="35" textAnchor="middle" fill="#a855f7" fontSize="12">Act 2: Confrontation</text>

            <circle cx="750" cy="100" r="8" fill="#ec4899" />
            <text x="750" y="85" textAnchor="middle" fill="#ec4899" fontSize="12">Act 3: Resolution</text>
          </svg>

          {/* Beat counts overlay */}
          <div className="absolute inset-0 flex items-end justify-around p-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-cyan-400">{act1.length}</div>
              <div className="text-xs text-gray-400">beats</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-purple-400">{act2.length}</div>
              <div className="text-xs text-gray-400">beats</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-pink-400">{act3.length}</div>
              <div className="text-xs text-gray-400">beats</div>
            </div>
          </div>
        </div>

        {/* Functions breakdown */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {Object.entries(stats.functions)
            .sort(([, a], [, b]) => b - a)
            .map(([func, count]) => (
              <div key={func} className="bg-gray-900 rounded-lg p-4 border border-gray-800">
                <div className="text-sm text-gray-400 capitalize mb-1">
                  {func.replace(/_/g, ' ')}
                </div>
                <div className="text-2xl font-bold">{count}</div>
              </div>
            ))}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 p-8">
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-8">
        <h1 className="text-5xl font-bold mb-2 bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
          🌌 Narrative Intelligence
        </h1>
        <p className="text-gray-400 text-lg">
          Every GitHub event becomes a three-universe story beat
        </p>
      </div>

      {/* Stats Grid */}
      <div className="max-w-7xl mx-auto mb-8 grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-gradient-to-br from-gray-900 to-gray-800 border border-gray-700 rounded-lg p-4">
          <div className="text-sm text-gray-400 mb-1">Total Beats</div>
          <div className="text-4xl font-bold">{total}</div>
        </div>

        <div className="bg-gradient-to-br from-cyan-900/20 to-gray-900 border border-cyan-800/50 rounded-lg p-4">
          <div className="text-sm text-cyan-400 mb-1 flex items-center gap-2">
            <span>🔧</span>
            <span>Engineer</span>
          </div>
          <div className="text-4xl font-bold text-cyan-400">{stats.universes.engineer || 0}</div>
        </div>

        <div className="bg-gradient-to-br from-purple-900/20 to-gray-900 border border-purple-800/50 rounded-lg p-4">
          <div className="text-sm text-purple-400 mb-1 flex items-center gap-2">
            <span>🟣</span>
            <span>Ceremony</span>
          </div>
          <div className="text-4xl font-bold text-purple-400">{stats.universes.ceremony || 0}</div>
        </div>

        <div className="bg-gradient-to-br from-pink-900/20 to-gray-900 border border-pink-800/50 rounded-lg p-4">
          <div className="text-sm text-pink-400 mb-1 flex items-center gap-2">
            <span>🌸</span>
            <span>Story Engine</span>
          </div>
          <div className="text-4xl font-bold text-pink-400">{stats.universes.story_engine || 0}</div>
        </div>

        <div className="bg-gradient-to-br from-gray-900 to-gray-800 border border-gray-700 rounded-lg p-4">
          <div className="text-sm text-gray-400 mb-1">Avg Coherence</div>
          <div className="text-4xl font-bold">{(avgCoherence * 100).toFixed(0)}%</div>
        </div>
      </div>

      {/* Controls */}
      <div className="max-w-7xl mx-auto mb-8 bg-gray-900 border border-gray-800 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">View & Filters</h2>

          {/* View mode selector */}
          <div className="flex gap-2">
            <button
              onClick={() => setViewMode('timeline')}
              className={`px-4 py-2 rounded transition-all ${
                viewMode === 'timeline'
                  ? 'bg-cyan-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
              }`}
            >
              Timeline
            </button>
            <button
              onClick={() => setViewMode('arc')}
              className={`px-4 py-2 rounded transition-all ${
                viewMode === 'arc'
                  ? 'bg-purple-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
              }`}
            >
              Story Arc
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`px-4 py-2 rounded transition-all ${
                viewMode === 'list'
                  ? 'bg-pink-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
              }`}
            >
              List
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm text-gray-400 mb-2">Universe</label>
            <select
              value={universe}
              onChange={(e) => setUniverse(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2"
            >
              <option value="">All Universes</option>
              <option value="engineer">🔧 Engineer</option>
              <option value="ceremony">🟣 Ceremony</option>
              <option value="story_engine">🌸 Story Engine</option>
            </select>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-2">Act</label>
            <select
              value={act}
              onChange={(e) => setAct(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2"
            >
              <option value="">All Acts</option>
              <option value="1">Act 1: Setup</option>
              <option value="2">Act 2: Confrontation</option>
              <option value="3">Act 3: Resolution</option>
            </select>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-2">Time Range</label>
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2"
            >
              <option value="1">Last 24 hours</option>
              <option value="3">Last 3 days</option>
              <option value="7">Last 7 days</option>
              <option value="14">Last 14 days</option>
              <option value="30">Last 30 days</option>
            </select>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="max-w-7xl mx-auto mb-8 bg-red-900/20 border border-red-800 rounded-lg p-4">
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Content */}
      <div className="max-w-7xl mx-auto">
        {loading ? (
          <div className="text-center py-20">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-cyan-500"></div>
            <div className="mt-4 text-gray-400">Loading narrative intelligence...</div>
          </div>
        ) : beats.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            No beats found for selected filters.
          </div>
        ) : (
          <>
            {viewMode === 'timeline' && renderTimeline()}
            {viewMode === 'arc' && renderArc()}
            {viewMode === 'list' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
                {beats.map((beat) => {
                  const colors = universeColors[beat.lead_universe as keyof typeof universeColors];
                  return (
                    <div
                      key={beat.id}
                      onClick={() => setSelectedBeat(beat)}
                      className={`bg-gray-900 border-2 ${colors.border} rounded-lg p-4 cursor-pointer
                        hover:shadow-lg hover:scale-105 transition-all ${
                          selectedBeat?.id === beat.id ? 'ring-2 ring-white' : ''
                        }`}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-2xl">{universeGlyphs[beat.lead_universe as keyof typeof universeGlyphs]}</span>
                        <div className="text-sm">{beat.summary}</div>
                      </div>
                      <div className="text-xs text-gray-400">{beat.content}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Detail Modal */}
      {selectedBeat && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-8 z-50"
          onClick={() => setSelectedBeat(null)}
        >
          <div
            className="bg-gray-900 border-2 border-cyan-500 rounded-lg p-8 max-w-2xl w-full max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-2xl font-bold mb-4">{selectedBeat.content}</h3>

            <div className="space-y-4 mb-6">
              <div className="bg-cyan-900/20 border border-cyan-800/50 rounded p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span>🔧</span>
                  <span className="font-medium text-cyan-300">Engineer</span>
                </div>
                <div className="text-sm">{selectedBeat.perspectives.engineer}</div>
              </div>

              <div className="bg-purple-900/20 border border-purple-800/50 rounded p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span>🟣</span>
                  <span className="font-medium text-purple-300">Ceremony</span>
                </div>
                <div className="text-sm">{selectedBeat.perspectives.ceremony}</div>
              </div>

              <div className="bg-pink-900/20 border border-pink-800/50 rounded p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span>🌸</span>
                  <span className="font-medium text-pink-300">Story Engine</span>
                </div>
                <div className="text-sm">{selectedBeat.perspectives.story_engine}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-gray-400">Coherence</div>
                <div className="text-xl font-bold">{(selectedBeat.coherence * 100).toFixed(0)}%</div>
              </div>
              <div>
                <div className="text-gray-400">Act / Phase</div>
                <div className="text-xl font-bold">
                  {selectedBeat.act} / {selectedBeat.phase}
                </div>
              </div>
            </div>

            <button
              onClick={() => setSelectedBeat(null)}
              className="mt-6 w-full bg-cyan-600 hover:bg-cyan-700 py-2 rounded font-medium"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
