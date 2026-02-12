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
  const [viewMode, setViewMode] = useState<'story' | 'conflict' | 'timeline'>('story');
  const [autoPlay, setAutoPlay] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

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

  // Auto-play story progression
  useEffect(() => {
    if (!autoPlay || beats.length === 0) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % beats.length);
    }, 4000);

    return () => clearInterval(interval);
  }, [autoPlay, beats.length]);

  // Calculate stats
  const stats = beats.reduce(
    (acc, beat) => {
      acc.universes[beat.lead_universe] = (acc.universes[beat.lead_universe] || 0) + 1;
      acc.totalCoherence += beat.coherence;
      if (beat.coherence > 0.8) acc.highCoherence++;
      if (beat.coherence < 0.5) acc.lowCoherence++;
      return acc;
    },
    {
      universes: {} as Record<string, number>,
      totalCoherence: 0,
      highCoherence: 0,
      lowCoherence: 0
    }
  );

  const avgCoherence = beats.length > 0 ? stats.totalCoherence / beats.length : 0;

  // Find conflicts (low coherence beats where universes disagree)
  const conflicts = beats.filter(b => b.coherence < 0.6).sort((a, b) => a.coherence - b.coherence);

  // Story Unfolding View - Shows the actual narrative
  const renderStoryUnfolding = () => {
    if (beats.length === 0) return <div className="text-center text-gray-400 py-12">No beats found</div>;

    const currentBeat = beats[currentIndex] || beats[0];
    const universeColors = {
      engineer: { bg: 'bg-cyan-500', text: 'text-cyan-400', border: 'border-cyan-500' },
      ceremony: { bg: 'bg-purple-500', text: 'text-purple-400', border: 'border-purple-500' },
      story_engine: { bg: 'bg-pink-500', text: 'text-pink-400', border: 'border-pink-500' }
    };

    return (
      <div className="space-y-6">
        {/* Story Header */}
        <div className="bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 border border-gray-700 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-sm text-gray-400">GitHub Event</div>
              <div className="text-xl font-mono text-gray-300">{currentBeat.event_id}</div>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setAutoPlay(!autoPlay)}
                className={`px-4 py-2 rounded transition-all ${
                  autoPlay ? 'bg-pink-600 text-white' : 'bg-gray-700 text-gray-300'
                }`}
              >
                {autoPlay ? '⏸ Pause Story' : '▶ Auto-Play Story'}
              </button>
              <div className="text-sm text-gray-400">
                Beat {currentIndex + 1} of {beats.length}
              </div>
            </div>
          </div>

          {/* Story progression controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
              disabled={currentIndex === 0}
              className="px-3 py-1 bg-gray-700 rounded disabled:opacity-30 hover:bg-gray-600 transition-colors"
            >
              ← Prev
            </button>
            <div className="flex-1 bg-gray-800 rounded-full h-2 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 via-purple-500 to-pink-500 transition-all duration-300"
                style={{ width: `${((currentIndex + 1) / beats.length) * 100}%` }}
              />
            </div>
            <button
              onClick={() => setCurrentIndex(Math.min(beats.length - 1, currentIndex + 1))}
              disabled={currentIndex === beats.length - 1}
              className="px-3 py-1 bg-gray-700 rounded disabled:opacity-30 hover:bg-gray-600 transition-colors"
            >
              Next →
            </button>
          </div>
        </div>

        {/* What Actually Happened */}
        <div className="bg-gray-900 border border-gray-700 rounded-lg p-6">
          <div className="text-sm font-semibold text-gray-400 mb-2">What Actually Happened</div>
          <div className="text-lg text-gray-200 mb-4">{currentBeat.content}</div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-gray-400">
              Act {currentBeat.act} · {currentBeat.phase}
            </span>
            <span className="text-gray-400">
              {currentBeat.narrative_function.replace(/_/g, ' ')}
            </span>
            <span className={`px-2 py-1 rounded ${
              currentBeat.coherence > 0.8 ? 'bg-green-900/30 text-green-400' :
              currentBeat.coherence > 0.5 ? 'bg-yellow-900/30 text-yellow-400' :
              'bg-red-900/30 text-red-400'
            }`}>
              {currentBeat.coherence > 0.8 ? '✓ High Agreement' :
               currentBeat.coherence > 0.5 ? '⚠ Some Divergence' :
               '⚡ Major Conflict'}
            </span>
          </div>
        </div>

        {/* Three Universe Interpretations */}
        <div className="grid md:grid-cols-3 gap-4">
          {/* Engineer's World */}
          <div className="bg-gradient-to-br from-cyan-900/20 to-gray-900 border-2 border-cyan-800/50 rounded-lg p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-2xl">🔧</span>
              <div>
                <div className="font-semibold text-cyan-400">Engineer's World</div>
                <div className="text-xs text-gray-400">Mia: Technical Precision</div>
              </div>
            </div>
            <div className="text-gray-300 text-sm leading-relaxed">
              {currentBeat.perspectives.engineer}
            </div>
            {currentBeat.lead_universe === 'engineer' && (
              <div className="mt-3 text-xs text-cyan-400 font-semibold">
                ⭐ Lead Universe
              </div>
            )}
          </div>

          {/* Ceremony World */}
          <div className="bg-gradient-to-br from-purple-900/20 to-gray-900 border-2 border-purple-800/50 rounded-lg p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-2xl">🟣</span>
              <div>
                <div className="font-semibold text-purple-400">Ceremony World</div>
                <div className="text-xs text-gray-400">Ava8: Relational Wisdom</div>
              </div>
            </div>
            <div className="text-gray-300 text-sm leading-relaxed">
              {currentBeat.perspectives.ceremony}
            </div>
            {currentBeat.lead_universe === 'ceremony' && (
              <div className="mt-3 text-xs text-purple-400 font-semibold">
                ⭐ Lead Universe
              </div>
            )}
          </div>

          {/* Story Engine World */}
          <div className="bg-gradient-to-br from-pink-900/20 to-gray-900 border-2 border-pink-800/50 rounded-lg p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-2xl">🌸</span>
              <div>
                <div className="font-semibold text-pink-400">Story Engine World</div>
                <div className="text-xs text-gray-400">Miette: Narrative Flow</div>
              </div>
            </div>
            <div className="text-gray-300 text-sm leading-relaxed">
              {currentBeat.perspectives.story_engine}
            </div>
            {currentBeat.lead_universe === 'story_engine' && (
              <div className="mt-3 text-xs text-pink-400 font-semibold">
                ⭐ Lead Universe
              </div>
            )}
          </div>
        </div>

        {/* Coherence Breakdown */}
        <div className="bg-gray-900 border border-gray-700 rounded-lg p-6">
          <div className="text-sm font-semibold text-gray-400 mb-3">Universe Coherence</div>
          <div className="relative">
            <div className="h-8 bg-gray-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  currentBeat.coherence > 0.8 ? 'bg-gradient-to-r from-green-500 to-emerald-500' :
                  currentBeat.coherence > 0.5 ? 'bg-gradient-to-r from-yellow-500 to-orange-500' :
                  'bg-gradient-to-r from-red-500 to-rose-500'
                }`}
                style={{ width: `${currentBeat.coherence * 100}%` }}
              />
            </div>
            <div className="absolute inset-0 flex items-center justify-center text-sm font-semibold">
              {(currentBeat.coherence * 100).toFixed(0)}% Agreement
            </div>
          </div>
          <div className="mt-3 text-sm text-gray-400">
            {currentBeat.coherence > 0.8 && "All three universes see this event the same way - strong narrative alignment."}
            {currentBeat.coherence > 0.5 && currentBeat.coherence <= 0.8 && "Universes interpret this event differently - moderate divergence in perspective."}
            {currentBeat.coherence <= 0.5 && "Major disagreement between universes - each sees a completely different story."}
          </div>
        </div>

        {/* Characters & Tones */}
        {(currentBeat.characters.length > 0 || currentBeat.tones.length > 0) && (
          <div className="grid md:grid-cols-2 gap-4">
            {currentBeat.characters.length > 0 && (
              <div className="bg-gray-900 border border-gray-700 rounded-lg p-4">
                <div className="text-sm font-semibold text-gray-400 mb-2">Characters</div>
                <div className="flex flex-wrap gap-2">
                  {currentBeat.characters.map(char => (
                    <span key={char} className="px-3 py-1 bg-gray-800 rounded-full text-sm">
                      {char}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {currentBeat.tones.length > 0 && (
              <div className="bg-gray-900 border border-gray-700 rounded-lg p-4">
                <div className="text-sm font-semibold text-gray-400 mb-2">Narrative Tones</div>
                <div className="flex flex-wrap gap-2">
                  {currentBeat.tones.map(tone => (
                    <span key={tone} className="px-3 py-1 bg-gray-800 rounded-full text-sm">
                      {tone}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // Conflict View - Shows where universes disagree
  const renderConflictView = () => {
    if (conflicts.length === 0) {
      return (
        <div className="text-center py-12">
          <div className="text-4xl mb-4">✨</div>
          <div className="text-xl text-gray-300 mb-2">Perfect Harmony</div>
          <div className="text-gray-400">All beats have high coherence - universes are in agreement</div>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="bg-red-900/20 border border-red-800/50 rounded-lg p-6">
          <div className="text-sm font-semibold text-red-400 mb-2">⚡ Narrative Conflicts Detected</div>
          <div className="text-gray-300">
            {conflicts.length} beats show divergent interpretations across universes.
            These moments reveal where technical, ceremonial, and narrative perspectives conflict.
          </div>
        </div>

        {conflicts.slice(0, 10).map((beat) => (
          <div key={beat.id} className="bg-gray-900 border-2 border-red-800/30 rounded-lg p-6 hover:border-red-600/50 transition-colors">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="text-sm text-gray-400 mb-1">GitHub Event</div>
                <div className="font-mono text-gray-300">{beat.event_id}</div>
              </div>
              <div className="text-right">
                <div className="text-sm text-red-400 mb-1">Coherence</div>
                <div className="text-2xl font-bold text-red-400">{(beat.coherence * 100).toFixed(0)}%</div>
              </div>
            </div>

            <div className="bg-gray-800 rounded p-4 mb-4">
              <div className="text-sm text-gray-400 mb-2">The Event</div>
              <div className="text-gray-200">{beat.content}</div>
            </div>

            {/* Show conflicting perspectives side by side */}
            <div className="grid md:grid-cols-3 gap-3">
              <div className="bg-cyan-900/10 border border-cyan-800/30 rounded p-3">
                <div className="text-xs text-cyan-400 mb-2">🔧 Engineer sees:</div>
                <div className="text-sm text-gray-300 line-clamp-3">{beat.perspectives.engineer}</div>
              </div>
              <div className="bg-purple-900/10 border border-purple-800/30 rounded p-3">
                <div className="text-xs text-purple-400 mb-2">🟣 Ceremony sees:</div>
                <div className="text-sm text-gray-300 line-clamp-3">{beat.perspectives.ceremony}</div>
              </div>
              <div className="bg-pink-900/10 border border-pink-800/30 rounded p-3">
                <div className="text-xs text-pink-400 mb-2">🌸 Story sees:</div>
                <div className="text-sm text-gray-300 line-clamp-3">{beat.perspectives.story_engine}</div>
              </div>
            </div>

            <button
              onClick={() => setSelectedBeat(beat)}
              className="mt-4 text-sm text-gray-400 hover:text-gray-200 transition-colors"
            >
              View full analysis →
            </button>
          </div>
        ))}
      </div>
    );
  };

  // Timeline View - Compact chronological list
  const renderTimeline = () => {
    const sortedBeats = [...beats].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    return (
      <div className="space-y-4">
        {sortedBeats.map((beat, idx) => {
          const colors = {
            engineer: 'border-cyan-500 bg-cyan-900/10',
            ceremony: 'border-purple-500 bg-purple-900/10',
            story_engine: 'border-pink-500 bg-pink-900/10'
          };

          return (
            <div
              key={beat.id}
              className={`border-l-4 ${colors[beat.lead_universe as keyof typeof colors]} bg-gray-900 rounded-r-lg p-4 cursor-pointer hover:bg-gray-800 transition-all`}
              onClick={() => {
                setCurrentIndex(idx);
                setViewMode('story');
              }}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="text-sm text-gray-400 mb-1">
                    {new Date(beat.timestamp).toLocaleString()}
                  </div>
                  <div className="font-mono text-sm text-gray-300 mb-2">{beat.event_id}</div>
                  <div className="text-gray-200">{beat.summary}</div>
                </div>
                <div className="text-right ml-4">
                  <div className={`text-xs px-2 py-1 rounded ${
                    beat.coherence > 0.8 ? 'bg-green-900/30 text-green-400' :
                    beat.coherence > 0.5 ? 'bg-yellow-900/30 text-yellow-400' :
                    'bg-red-900/30 text-red-400'
                  }`}>
                    {(beat.coherence * 100).toFixed(0)}%
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 p-8">
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-8">
        <h1 className="text-5xl font-bold mb-2 bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
          🌌 Three-Universe Narrative Intelligence
        </h1>
        <p className="text-gray-400 text-lg">
          Watch how Engineer, Ceremony, and Story Engine interpret the same reality differently
        </p>
      </div>

      {/* Intelligence Stats */}
      <div className="max-w-7xl mx-auto mb-8 grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-gradient-to-br from-gray-900 to-gray-800 border border-gray-700 rounded-lg p-4">
          <div className="text-sm text-gray-400 mb-1">Story Beats</div>
          <div className="text-4xl font-bold">{total}</div>
        </div>

        <div className="bg-gradient-to-br from-cyan-900/20 to-gray-900 border border-cyan-800/50 rounded-lg p-4">
          <div className="text-sm text-cyan-400 mb-1 flex items-center gap-2">
            <span>🔧</span>
            <span>Engineer-Led</span>
          </div>
          <div className="text-4xl font-bold text-cyan-400">{stats.universes.engineer || 0}</div>
        </div>

        <div className="bg-gradient-to-br from-purple-900/20 to-gray-900 border border-purple-800/50 rounded-lg p-4">
          <div className="text-sm text-purple-400 mb-1 flex items-center gap-2">
            <span>🟣</span>
            <span>Ceremony-Led</span>
          </div>
          <div className="text-4xl font-bold text-purple-400">{stats.universes.ceremony || 0}</div>
        </div>

        <div className="bg-gradient-to-br from-pink-900/20 to-gray-900 border border-pink-800/50 rounded-lg p-4">
          <div className="text-sm text-pink-400 mb-1 flex items-center gap-2">
            <span>🌸</span>
            <span>Story-Led</span>
          </div>
          <div className="text-4xl font-bold text-pink-400">{stats.universes.story_engine || 0}</div>
        </div>

        <div className="bg-gradient-to-br from-gray-900 to-gray-800 border border-gray-700 rounded-lg p-4">
          <div className="text-sm text-gray-400 mb-1">Avg Coherence</div>
          <div className="text-4xl font-bold">{(avgCoherence * 100).toFixed(0)}%</div>
          <div className="text-xs text-gray-500 mt-1">
            {stats.lowCoherence > 0 ? `${stats.lowCoherence} conflicts` : 'High harmony'}
          </div>
        </div>
      </div>

      {/* View Mode Controls */}
      <div className="max-w-7xl mx-auto mb-8 bg-gray-900 border border-gray-800 rounded-lg p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold">Narrative Views</h2>
          <div className="flex gap-2">
            <button
              onClick={() => setViewMode('story')}
              className={`px-4 py-2 rounded transition-all ${
                viewMode === 'story'
                  ? 'bg-gradient-to-r from-cyan-600 to-purple-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
              }`}
            >
              📖 Story Unfolding
            </button>
            <button
              onClick={() => setViewMode('conflict')}
              className={`px-4 py-2 rounded transition-all ${
                viewMode === 'conflict'
                  ? 'bg-gradient-to-r from-red-600 to-orange-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
              }`}
            >
              ⚡ Conflicts ({conflicts.length})
            </button>
            <button
              onClick={() => setViewMode('timeline')}
              className={`px-4 py-2 rounded transition-all ${
                viewMode === 'timeline'
                  ? 'bg-gradient-to-r from-pink-600 to-purple-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
              }`}
            >
              ⏱ Timeline
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm text-gray-400 mb-2">Lead Universe</label>
            <select
              value={universe}
              onChange={(e) => setUniverse(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-gray-200"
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
              className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-gray-200"
            >
              <option value="">All Acts</option>
              <option value="1">Act 1: Setup</option>
              <option value="2">Act 2: Confrontation</option>
              <option value="3">Act 3: Resolution</option>
            </select>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-2">Date Range</label>
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-gray-200"
            >
              <option value={1}>Last 24 hours</option>
              <option value={3}>Last 3 days</option>
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
            </select>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto">
        {loading && (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
            <div className="mt-4 text-gray-400">Loading narrative intelligence...</div>
          </div>
        )}

        {error && (
          <div className="bg-red-900/20 border border-red-800 rounded-lg p-6">
            <div className="text-red-400 font-semibold mb-2">Error</div>
            <div className="text-gray-300">{error}</div>
          </div>
        )}

        {!loading && !error && beats.length === 0 && (
          <div className="text-center py-12">
            <div className="text-4xl mb-4">📭</div>
            <div className="text-xl text-gray-300 mb-2">No Beats Found</div>
            <div className="text-gray-400">Try adjusting your filters or date range</div>
          </div>
        )}

        {!loading && !error && beats.length > 0 && (
          <>
            {viewMode === 'story' && renderStoryUnfolding()}
            {viewMode === 'conflict' && renderConflictView()}
            {viewMode === 'timeline' && renderTimeline()}
          </>
        )}
      </div>

      {/* Beat Detail Modal */}
      {selectedBeat && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-8 z-50"
          onClick={() => setSelectedBeat(null)}
        >
          <div
            className="bg-gray-900 border border-gray-700 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-start justify-between mb-6">
                <div>
                  <div className="text-sm text-gray-400 mb-1">Beat Analysis</div>
                  <div className="font-mono text-xl text-gray-200">{selectedBeat.event_id}</div>
                </div>
                <button
                  onClick={() => setSelectedBeat(null)}
                  className="text-gray-400 hover:text-gray-200 text-2xl"
                >
                  ×
                </button>
              </div>

              <div className="bg-gray-800 rounded p-4 mb-6">
                <div className="text-gray-200">{selectedBeat.content}</div>
              </div>

              <div className="space-y-4">
                <div className="bg-cyan-900/20 border border-cyan-800/50 rounded-lg p-4">
                  <div className="text-cyan-400 font-semibold mb-2">🔧 Engineer Perspective</div>
                  <div className="text-gray-300">{selectedBeat.perspectives.engineer}</div>
                </div>

                <div className="bg-purple-900/20 border border-purple-800/50 rounded-lg p-4">
                  <div className="text-purple-400 font-semibold mb-2">🟣 Ceremony Perspective</div>
                  <div className="text-gray-300">{selectedBeat.perspectives.ceremony}</div>
                </div>

                <div className="bg-pink-900/20 border border-pink-800/50 rounded-lg p-4">
                  <div className="text-pink-400 font-semibold mb-2">🌸 Story Engine Perspective</div>
                  <div className="text-gray-300">{selectedBeat.perspectives.story_engine}</div>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-400">Coherence:</span>
                  <span className="ml-2 text-gray-200">{(selectedBeat.coherence * 100).toFixed(0)}%</span>
                </div>
                <div>
                  <span className="text-gray-400">Lead Universe:</span>
                  <span className="ml-2 text-gray-200 capitalize">{selectedBeat.lead_universe.replace(/_/g, ' ')}</span>
                </div>
                <div>
                  <span className="text-gray-400">Narrative Function:</span>
                  <span className="ml-2 text-gray-200 capitalize">{selectedBeat.narrative_function.replace(/_/g, ' ')}</span>
                </div>
                <div>
                  <span className="text-gray-400">Act:</span>
                  <span className="ml-2 text-gray-200">Act {selectedBeat.act} · {selectedBeat.phase}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
