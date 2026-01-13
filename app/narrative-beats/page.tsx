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

  // Filters
  const [universe, setUniverse] = useState<string>('');
  const [act, setAct] = useState<string>('');
  const [narrativeFunction, setNarrativeFunction] = useState<string>('');
  const [days, setDays] = useState<number>(7);
  const [limit] = useState(50);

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
      if (narrativeFunction) params.append('narrativeFunction', narrativeFunction);
      params.append('limit', limit.toString());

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
  }, [universe, act, narrativeFunction, days]);

  // Calculate universe distribution
  const universeDistribution = beats.reduce(
    (acc, beat) => {
      acc[beat.lead_universe] = (acc[beat.lead_universe] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const universeColors = {
    engineer: 'bg-cyan-500',
    ceremony: 'bg-purple-500',
    story_engine: 'bg-pink-500',
  };

  const universeGlyphs = {
    engineer: '🔧',
    ceremony: '🟣',
    story_engine: '🌸',
  };

  const universeNames = {
    engineer: 'Engineer (Mia)',
    ceremony: 'Ceremony (Ava8)',
    story_engine: 'Story Engine (Miette)',
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 p-8">
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-8">
        <h1 className="text-4xl font-bold mb-2">🌌 Narrative Beats Explorer</h1>
        <p className="text-gray-400">
          Real-time narrative intelligence from GitHub webhooks → three-universe story structure
        </p>
      </div>

      {/* Stats Bar */}
      <div className="max-w-7xl mx-auto mb-8 grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <div className="text-sm text-gray-400 mb-1">Total Beats</div>
          <div className="text-3xl font-bold">{total}</div>
        </div>

        {(['engineer', 'ceremony', 'story_engine'] as const).map((u) => (
          <div key={u} className="bg-gray-900 border border-gray-800 rounded-lg p-4">
            <div className="text-sm text-gray-400 mb-1 flex items-center gap-2">
              <span>{universeGlyphs[u]}</span>
              <span>{universeNames[u]}</span>
            </div>
            <div className="text-3xl font-bold">{universeDistribution[u] || 0}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="max-w-7xl mx-auto mb-8 bg-gray-900 border border-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-4">Filters</h2>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Universe Filter */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">Universe</label>
            <select
              value={universe}
              onChange={(e) => setUniverse(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-gray-100"
            >
              <option value="">All Universes</option>
              <option value="engineer">🔧 Engineer (Mia)</option>
              <option value="ceremony">🟣 Ceremony (Ava8)</option>
              <option value="story_engine">🌸 Story Engine (Miette)</option>
            </select>
          </div>

          {/* Act Filter */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">Act</label>
            <select
              value={act}
              onChange={(e) => setAct(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-gray-100"
            >
              <option value="">All Acts</option>
              <option value="1">Act 1: Setup</option>
              <option value="2">Act 2: Confrontation</option>
              <option value="3">Act 3: Resolution</option>
            </select>
          </div>

          {/* Narrative Function Filter */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">Function</label>
            <select
              value={narrativeFunction}
              onChange={(e) => setNarrativeFunction(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-gray-100"
            >
              <option value="">All Functions</option>
              <option value="inciting_incident">Inciting Incident</option>
              <option value="rising_action">Rising Action</option>
              <option value="turning_point">Turning Point</option>
              <option value="climax">Climax</option>
              <option value="resolution">Resolution</option>
            </select>
          </div>

          {/* Date Range */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">Date Range</label>
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-gray-100"
            >
              <option value="1">Last 24 hours</option>
              <option value="3">Last 3 days</option>
              <option value="7">Last 7 days</option>
              <option value="14">Last 14 days</option>
              <option value="30">Last 30 days</option>
            </select>
          </div>
        </div>

        <div className="mt-4">
          <button
            onClick={fetchBeats}
            disabled={loading}
            className="bg-cyan-600 hover:bg-cyan-700 disabled:bg-gray-700 px-6 py-2 rounded font-medium transition-colors"
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="max-w-7xl mx-auto mb-8 bg-red-900/20 border border-red-900 rounded-lg p-4 text-red-400">
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Content */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Beat List */}
        <div className="lg:col-span-2">
          <h2 className="text-2xl font-bold mb-4">
            Beats ({beats.length} of {total})
          </h2>

          {loading ? (
            <div className="text-center py-12 text-gray-400">Loading beats...</div>
          ) : beats.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              No beats found for the selected filters.
            </div>
          ) : (
            <div className="space-y-4">
              {beats.map((beat) => (
                <div
                  key={beat.id}
                  onClick={() => setSelectedBeat(beat)}
                  className={`bg-gray-900 border rounded-lg p-4 cursor-pointer transition-all ${
                    selectedBeat?.id === beat.id
                      ? 'border-cyan-500 shadow-lg shadow-cyan-500/20'
                      : 'border-gray-800 hover:border-gray-700'
                  }`}
                >
                  {/* Beat Header */}
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">
                        {universeGlyphs[beat.lead_universe as keyof typeof universeGlyphs]}
                      </span>
                      <div>
                        <div className="font-semibold">Beat {beat.sequence}</div>
                        <div className="text-sm text-gray-400">
                          {new Date(beat.timestamp).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs bg-gray-800 px-2 py-1 rounded">
                        Act {beat.act}
                      </span>
                      <span className="text-xs bg-gray-800 px-2 py-1 rounded">
                        {beat.phase}
                      </span>
                    </div>
                  </div>

                  {/* Beat Content */}
                  <div className="mb-2">
                    <div className="font-medium mb-1">{beat.summary}</div>
                    <div className="text-sm text-gray-400">{beat.content}</div>
                  </div>

                  {/* Beat Metadata */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs bg-purple-900/30 text-purple-300 px-2 py-1 rounded">
                      {beat.narrative_function}
                    </span>
                    {beat.tones.map((tone) => (
                      <span
                        key={tone}
                        className="text-xs bg-gray-800 text-gray-300 px-2 py-1 rounded"
                      >
                        {tone}
                      </span>
                    ))}
                    <span className="text-xs text-gray-500">
                      Coherence: {(beat.coherence * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Beat Detail Panel */}
        <div className="lg:col-span-1">
          <h2 className="text-2xl font-bold mb-4">Beat Detail</h2>

          {selectedBeat ? (
            <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 sticky top-8">
              {/* Beat ID */}
              <div className="mb-4">
                <div className="text-sm text-gray-400 mb-1">Beat ID</div>
                <div className="text-xs font-mono bg-gray-800 p-2 rounded break-all">
                  {selectedBeat.id}
                </div>
              </div>

              {/* Three-Universe Perspectives */}
              <div className="mb-4">
                <div className="text-sm text-gray-400 mb-2">Three-Universe Perspectives</div>
                <div className="space-y-2">
                  <div className="bg-cyan-900/20 border border-cyan-800/50 rounded p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span>🔧</span>
                      <span className="font-medium text-cyan-300">Engineer (Mia)</span>
                    </div>
                    <div className="text-sm text-gray-300">
                      {selectedBeat.perspectives.engineer}
                    </div>
                  </div>

                  <div className="bg-purple-900/20 border border-purple-800/50 rounded p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span>🟣</span>
                      <span className="font-medium text-purple-300">Ceremony (Ava8)</span>
                    </div>
                    <div className="text-sm text-gray-300">
                      {selectedBeat.perspectives.ceremony}
                    </div>
                  </div>

                  <div className="bg-pink-900/20 border border-pink-800/50 rounded p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span>🌸</span>
                      <span className="font-medium text-pink-300">Story Engine (Miette)</span>
                    </div>
                    <div className="text-sm text-gray-300">
                      {selectedBeat.perspectives.story_engine}
                    </div>
                  </div>
                </div>
              </div>

              {/* Characters */}
              <div className="mb-4">
                <div className="text-sm text-gray-400 mb-1">Characters</div>
                <div className="flex gap-2">
                  {selectedBeat.characters.map((char) => (
                    <span key={char} className="text-sm bg-gray-800 px-2 py-1 rounded">
                      {char}
                    </span>
                  ))}
                </div>
              </div>

              {/* Coherence */}
              <div className="mb-4">
                <div className="text-sm text-gray-400 mb-1">Coherence Score</div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-gray-800 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-cyan-500 h-full transition-all"
                      style={{ width: `${selectedBeat.coherence * 100}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium">
                    {(selectedBeat.coherence * 100).toFixed(0)}%
                  </span>
                </div>
              </div>

              {/* Event ID */}
              <div>
                <div className="text-sm text-gray-400 mb-1">Event ID</div>
                <div className="text-xs font-mono bg-gray-800 p-2 rounded break-all">
                  {selectedBeat.event_id}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 text-center text-gray-400">
              Select a beat to view details
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
