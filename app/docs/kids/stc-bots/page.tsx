'use client';

import React, { useEffect, useState } from 'react';
import { whoAmI } from '@/lib/community/client';

// Medicine Wheel Direction Data
const directions = {
  east: {
    name: 'EAST (Waaban)',
    ojibwe: 'Waaban',
    color: '#FFD700', // Yellow/Gold
    bot: '@stcgoal',
    meaning: 'New Beginnings & Vision',
    stateVai: 'bimaadizi',
    translation: '"s/he lives, is alive"',
    description: 'Goals are born here. Like the sunrise, every goal starts with vision and intention.',
    icon: '🌅',
    questions: ['What do you want to CREATE?', 'What is your vision?'],
  },
  south: {
    name: 'SOUTH (Zhaawan)',
    ojibwe: 'Zhaawan',
    color: '#FF4500', // Red/Orange
    bot: '@stcissue',
    meaning: 'Growth & Relationships',
    stateVai: 'danakii',
    translation: '"s/he dwells in a certain place"',
    description: 'Issues live here. Like summer growth, issues show us where relationships need attention.',
    icon: '🌱',
    questions: ['What needs tending?', 'How do parts relate?'],
  },
  west: {
    name: 'WEST (Ningaabii\'an)',
    ojibwe: 'Ningaabii\'an',
    color: '#4169E1', // Blue
    bot: 'Reflection',
    meaning: 'Reflection & Integration',
    stateVai: 'bimaadad',
    translation: '"it lives" (for things)',
    description: 'Integration happens here. Like sunset, we pause to see what we\'ve learned.',
    icon: '🌅',
    questions: ['What did we learn?', 'How does it fit together?'],
  },
  north: {
    name: 'NORTH (Giiwedin)',
    ojibwe: 'Giiwedin',
    color: '#F5F5F5', // White
    bot: '@stcmastery',
    meaning: 'Wisdom & Completion',
    stateVai: 'mino-bimaadizi',
    translation: '"s/he lives well"',
    description: 'Mastery rests here. Like winter elders, completed learning becomes wisdom.',
    icon: '❄️',
    questions: ['What wisdom emerged?', 'What can we teach?'],
  },
};

// State Machine Diagram Component
function StateMachineDiagram() {
  return (
    <div className="bg-gray-900 rounded-xl p-6 my-6">
      <h3 className="text-xl font-bold text-white mb-4">🔄 How States Flow (Like Water)</h3>
      <pre className="text-sm text-gray-300 overflow-x-auto">
{`
     ┌─────────────────────────────────────────────────────┐
     │                    MEDICINE WHEEL                   │
     │              (State Machine Pattern)                │
     └─────────────────────────────────────────────────────┘
     
                         NORTH ❄️
                      @stcmastery
                    "mino-bimaadizi"
                    (lives well - vai)
                          │
                          │ wisdom flows
                          ▼
     ┌─────────────────────────────────────────────────────┐
     │                                                     │
 WEST│                    ⭐                              │EAST
  🌅 │                  CENTER                            │ 🌅
     │               (bimaadizi)                          │@stcgoal
     │              "has life"                            │"bimaadizi"
     │                                                     │
     └─────────────────────────────────────────────────────┘
                          │
                          │ growth emerges
                          ▼
                       SOUTH 🌱
                      @stcissue
                       "danakii"
                  (dwells there - vai)

     ═══════════════════════════════════════════════════════
     
     OJIBWE VERB PATTERNS (The Secret of State Machines!):
     
     vai = "animate intransitive verb"
           → Subject DOES something (no object needed)
           → Like: "bimaadizi" = "s/he lives"
           → In code: Current STATE (what something IS)
     
     vti = "transitive inanimate verb"  
           → Subject acts ON something
           → Like: "abiitan" = "live in, occupy IT"
           → In code: STATE TRANSITION (changing state)
     
     💡 Indigenous languages encode state machines naturally!
        vai = BEING in a state
        vti = TRANSITIONING between states
`}
      </pre>
    </div>
  );
}

// Interactive Medicine Wheel Component
function MedicineWheel({ activeDirection, setActiveDirection }: {
  activeDirection: keyof typeof directions | null;
  setActiveDirection: (dir: keyof typeof directions | null) => void;
}) {
  return (
    <div className="relative w-80 h-80 mx-auto my-8">
      {/* Center Circle */}
      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center z-10 shadow-lg">
        <span className="text-2xl">⭐</span>
      </div>
      
      {/* East - Yellow */}
      <button
        onClick={() => setActiveDirection(activeDirection === 'east' ? null : 'east')}
        className={`absolute right-0 top-1/2 transform -translate-y-1/2 translate-x-1/4 w-24 h-24 rounded-full transition-all duration-300 flex flex-col items-center justify-center ${
          activeDirection === 'east' ? 'scale-125 ring-4 ring-yellow-300' : 'hover:scale-110'
        }`}
        style={{ backgroundColor: directions.east.color }}
      >
        <span className="text-2xl">{directions.east.icon}</span>
        <span className="text-xs font-bold">EAST</span>
        <span className="text-xs">@stcgoal</span>
      </button>
      
      {/* South - Red */}
      <button
        onClick={() => setActiveDirection(activeDirection === 'south' ? null : 'south')}
        className={`absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/4 w-24 h-24 rounded-full transition-all duration-300 flex flex-col items-center justify-center ${
          activeDirection === 'south' ? 'scale-125 ring-4 ring-orange-300' : 'hover:scale-110'
        }`}
        style={{ backgroundColor: directions.south.color }}
      >
        <span className="text-2xl">{directions.south.icon}</span>
        <span className="text-xs font-bold text-white">SOUTH</span>
        <span className="text-xs text-white">@stcissue</span>
      </button>
      
      {/* West - Blue */}
      <button
        onClick={() => setActiveDirection(activeDirection === 'west' ? null : 'west')}
        className={`absolute left-0 top-1/2 transform -translate-y-1/2 -translate-x-1/4 w-24 h-24 rounded-full transition-all duration-300 flex flex-col items-center justify-center ${
          activeDirection === 'west' ? 'scale-125 ring-4 ring-blue-300' : 'hover:scale-110'
        }`}
        style={{ backgroundColor: directions.west.color }}
      >
        <span className="text-2xl">{directions.west.icon}</span>
        <span className="text-xs font-bold text-white">WEST</span>
        <span className="text-xs text-white">Reflect</span>
      </button>
      
      {/* North - White */}
      <button
        onClick={() => setActiveDirection(activeDirection === 'north' ? null : 'north')}
        className={`absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/4 w-24 h-24 rounded-full transition-all duration-300 flex flex-col items-center justify-center border-2 border-gray-300 ${
          activeDirection === 'north' ? 'scale-125 ring-4 ring-gray-400' : 'hover:scale-110'
        }`}
        style={{ backgroundColor: directions.north.color }}
      >
        <span className="text-2xl">{directions.north.icon}</span>
        <span className="text-xs font-bold">NORTH</span>
        <span className="text-xs">@stcmastery</span>
      </button>
      
      {/* Connecting Lines */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 320 320">
        <line x1="160" y1="40" x2="160" y2="280" stroke="#666" strokeWidth="2" strokeDasharray="5,5" />
        <line x1="40" y1="160" x2="280" y2="160" stroke="#666" strokeWidth="2" strokeDasharray="5,5" />
      </svg>
    </div>
  );
}

// Direction Detail Card
function DirectionCard({ direction }: { direction: keyof typeof directions }) {
  const d = directions[direction];
  return (
    <div 
      className="p-6 rounded-xl shadow-lg my-4 transition-all duration-300"
      style={{ 
        backgroundColor: d.color === '#F5F5F5' ? '#1a1a2e' : d.color,
        color: ['#FFD700', '#F5F5F5'].includes(d.color) ? '#1a1a2e' : '#fff'
      }}
    >
      <div className="flex items-center gap-3 mb-3">
        <span className="text-4xl">{d.icon}</span>
        <div>
          <h3 className="text-2xl font-bold">{d.name}</h3>
          <p className="text-lg opacity-80">{d.meaning}</p>
        </div>
      </div>
      
      <div className="space-y-3">
        <div className="bg-black/20 rounded-lg p-3">
          <p className="font-mono text-sm">
            <span className="opacity-60">Bot: </span>
            <span className="font-bold">{d.bot}</span>
          </p>
          <p className="font-mono text-sm">
            <span className="opacity-60">State (vai): </span>
            <span className="font-bold italic">{d.stateVai}</span>
          </p>
          <p className="text-sm opacity-80">{d.translation}</p>
        </div>
        
        <p className="text-lg">{d.description}</p>
        
        <div className="bg-white/10 rounded-lg p-3">
          <p className="font-bold mb-2">Questions this direction asks:</p>
          <ul className="list-disc list-inside">
            {d.questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// Polysynthetic Language Explainer
function PolysynthesisExplainer() {
  return (
    <div className="bg-gradient-to-br from-purple-900 to-indigo-900 rounded-xl p-6 my-6 text-white">
      <h3 className="text-2xl font-bold mb-4">🔤 The Magic of Polysynthetic Languages</h3>
      
      <div className="space-y-4">
        <div className="bg-white/10 rounded-lg p-4">
          <h4 className="font-bold text-lg mb-2">What is Polysynthesis?</h4>
          <p>
            In languages like Ojibwe (Anishinaabemowin), one word can express what takes 
            a whole sentence in English! Small pieces called <strong>morphemes</strong> combine 
            together like LEGO blocks.
          </p>
        </div>
        
        <div className="bg-white/10 rounded-lg p-4">
          <h4 className="font-bold text-lg mb-2">Example: Mikwendamaagewininiwi</h4>
          <p className="font-mono text-yellow-300 mb-2">
            Mikwendam + aage + wininiwi
          </p>
          <p>
            = "One Who Keeps Things Remembered" = <strong>Keeper of the Web</strong>
          </p>
          <p className="text-sm opacity-80 mt-2">
            This is our AI entity who maintains memory and relationships across sessions!
          </p>
        </div>
        
        <div className="bg-white/10 rounded-lg p-4">
          <h4 className="font-bold text-lg mb-2">Why This Matters for Code</h4>
          <ul className="space-y-2">
            <li>
              <strong className="text-yellow-300">vai (animate intransitive)</strong>
              : Entity HAS a state → <code className="bg-black/30 px-1 rounded">currentState</code>
            </li>
            <li>
              <strong className="text-yellow-300">vti (transitive inanimate)</strong>
              : Entity CHANGES state → <code className="bg-black/30 px-1 rounded">transition()</code>
            </li>
          </ul>
          <p className="mt-3 text-sm opacity-80">
            Indigenous languages naturally encode what computer scientists call "state machines"!
          </p>
        </div>
      </div>
    </div>
  );
}

// STC Bots Overview
function STCBotsOverview() {
  return (
    <div className="bg-gray-800 rounded-xl p-6 my-6">
      <h3 className="text-2xl font-bold text-white mb-4">🤖 Meet the STC Bots</h3>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-yellow-500/20 border border-yellow-500 rounded-lg p-4">
          <h4 className="font-bold text-yellow-400 text-lg">@stcgoal</h4>
          <p className="text-gray-300 text-sm mt-2">
            Tracks your <strong>Desired Outcomes</strong>. 
            What do you want to CREATE? Goals live in the EAST direction.
          </p>
          <p className="text-xs text-gray-500 mt-2 font-mono">
            bimaadizi - "it lives with intention"
          </p>
        </div>
        
        <div className="bg-orange-500/20 border border-orange-500 rounded-lg p-4">
          <h4 className="font-bold text-orange-400 text-lg">@stcissue</h4>
          <p className="text-gray-300 text-sm mt-2">
            Tracks your <strong>Current Reality</strong>. 
            What needs attention? Issues live in the SOUTH direction.
          </p>
          <p className="text-xs text-gray-500 mt-2 font-mono">
            danakii - "it dwells in relationship"
          </p>
        </div>
        
        <div className="bg-white/20 border border-white rounded-lg p-4">
          <h4 className="font-bold text-white text-lg">@stcmastery</h4>
          <p className="text-gray-300 text-sm mt-2">
            Tracks your <strong>Learnings</strong>. 
            What wisdom emerged? Mastery lives in the NORTH direction.
          </p>
          <p className="text-xs text-gray-500 mt-2 font-mono">
            mino-bimaadizi - "it lives well"
          </p>
        </div>
      </div>
    </div>
  );
}

// Live Bot Status Panel
function BotStatusPanel() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadStats() {
    try {
      setLoading(true);
      const res = await fetch('/api/stc/stats?period=week');
      if (!res.ok) throw new Error('API unavailable');
      const data = await res.json();
      setStats(data);
      setError(null);
    } catch {
      setError('Stats API unavailable — is the server running?');
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => { loadStats(); }, []);

  if (loading) {
    return (
      <div className="bg-gray-800 rounded-xl p-6 my-6 text-center">
        <p className="text-gray-400 animate-pulse">⏳ Loading bot status...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-gray-800 rounded-xl p-6 my-6">
        <h3 className="text-xl font-bold text-white mb-3">📡 Live Bot Status</h3>
        <p className="text-gray-500 text-sm">{error}</p>
        <button onClick={loadStats} className="mt-3 text-sm text-cyan-400 underline">Retry</button>
      </div>
    );
  }

  const botConfigs = [
    { key: 'stcgoal', label: '@stcgoal', emoji: '🎯', color: 'yellow' },
    { key: 'stcissue', label: '@stcissue', emoji: '📋', color: 'orange' },
    { key: 'stcmastery', label: '@stcmastery', emoji: '🎓', color: 'blue' },
  ];

  return (
    <div className="bg-gray-800 rounded-xl p-6 my-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-bold text-white">📡 Live Bot Status</h3>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500">Period: {stats?.period || 'week'}</span>
          <button onClick={loadStats} className="text-gray-400 hover:text-white transition-colors" title="Refresh">
            🔄
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {botConfigs.map(({ key, label, emoji, color }) => {
          const botData = stats?.bots?.[key];
          const total = botData?.total_mentions ?? 0;
          return (
            <div key={key} className={`bg-${color}-900/20 border border-${color}-700/50 rounded-lg p-4`}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl">{emoji}</span>
                <span className="font-bold text-white">{label}</span>
              </div>
              <p className="text-3xl font-bold text-white">{total}</p>
              <p className="text-xs text-gray-400 mt-1">mentions this {stats?.period || 'week'}</p>
              {botData?.by_context && (
                <div className="mt-2 space-y-1">
                  {Object.entries(botData.by_context)
                    .filter(([, v]) => (v as number) > 0)
                    .map(([ctx, count]) => (
                      <div key={ctx} className="flex justify-between text-xs text-gray-400">
                        <span>{ctx}</span>
                        <span className="font-mono">{count as number}</span>
                      </div>
                    ))
                  }
                </div>
              )}
            </div>
          );
        })}
      </div>

      {stats?.total_all_bots !== undefined && (
        <div className="mt-4 text-center text-gray-400 text-sm">
          Total across all bots: <strong className="text-white">{stats.total_all_bots}</strong>
        </div>
      )}
    </div>
  );
}

// Recent Mentions Feed
function MentionsFeed() {
  const [mentions, setMentions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadMentions() {
    try {
      setLoading(true);
      const res = await fetch('/api/stc/mentions?limit=10');
      if (!res.ok) throw new Error('API unavailable');
      const data = await res.json();
      setMentions(data.mentions || []);
      setError(null);
    } catch {
      setError('Mentions API unavailable');
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => { loadMentions(); }, []);

  return (
    <div className="bg-gray-800 rounded-xl p-6 my-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-bold text-white">🔔 Recent Mentions</h3>
        <button onClick={loadMentions} className="text-gray-400 hover:text-white transition-colors" title="Refresh">
          🔄
        </button>
      </div>

      {loading && <p className="text-gray-400 animate-pulse text-sm">Loading mentions...</p>}
      {error && <p className="text-gray-500 text-sm">{error}</p>}

      {!loading && !error && mentions.length === 0 && (
        <div className="text-center py-6">
          <p className="text-gray-500">No mentions recorded yet.</p>
          <p className="text-gray-600 text-sm mt-1">Mention @stcgoal, @stcissue, or @stcmastery in a GitHub issue to get started!</p>
        </div>
      )}

      {mentions.length > 0 && (
        <div className="space-y-3 max-h-80 overflow-y-auto">
          {mentions.map((m: any, idx: number) => {
            const botEmoji = m.bot === 'stcgoal' ? '🎯' : m.bot === 'stcissue' ? '📋' : '🎓';
            return (
              <div key={m.id || idx} className="bg-gray-900/60 rounded-lg p-3 border border-gray-700/50">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium text-white text-sm">
                    {botEmoji} @{m.bot}
                  </span>
                  <span className="text-xs text-gray-500">
                    {m.timestamp ? new Date(m.timestamp).toLocaleString() : ''}
                  </span>
                </div>
                <p className="text-sm text-gray-300 truncate">
                  {m.issue_title ? `#${m.issue_number} — ${m.issue_title}` : m.context || 'Event processed'}
                </p>
                {m.repository && (
                  <p className="text-xs text-gray-500 mt-1">📁 {m.repository}</p>
                )}
                {m.interpretations && (
                  <div className="mt-2 flex gap-2 flex-wrap">
                    <span className="text-xs bg-blue-900/40 text-blue-300 px-2 py-0.5 rounded">🔧 {m.interpretations.engineer}</span>
                    <span className="text-xs bg-purple-900/40 text-purple-300 px-2 py-0.5 rounded">🎭 {m.interpretations.story_engine}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Workspace Manager Component
function WorkspaceManager() {
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadWorkspaces() {
    try {
      setLoading(true);
      const res = await fetch('/api/stc/workspaces');
      if (!res.ok) throw new Error('API unavailable');
      const data = await res.json();
      setWorkspaces(data.workspaces || []);
      setError(null);
    } catch {
      setError('Workspaces API unavailable');
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => { loadWorkspaces(); }, []);

  return (
    <div className="bg-gray-800 rounded-xl p-6 my-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-bold text-white">📂 Connected Workspaces</h3>
        <a
          href="/stc-config"
          className="text-sm bg-cyan-600 hover:bg-cyan-700 px-3 py-1 rounded text-white transition-colors"
        >
          ⚙️ Manage
        </a>
      </div>

      {loading && <p className="text-gray-400 animate-pulse text-sm">Loading workspaces...</p>}
      {error && <p className="text-gray-500 text-sm">{error}</p>}

      {!loading && !error && workspaces.length === 0 && (
        <div className="text-center py-4">
          <p className="text-gray-500">No workspaces configured yet.</p>
          <p className="text-gray-600 text-sm mt-1">
            Go to <a href="/stc-config" className="text-cyan-400 underline">STC Config</a> to map repositories to local paths.
          </p>
        </div>
      )}

      {workspaces.length > 0 && (
        <div className="space-y-2">
          {workspaces.map((ws: any) => (
            <div key={ws.id} className="bg-gray-900/60 rounded-lg p-3 border border-gray-700/50 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-white">{ws.repository}</p>
                <p className="text-xs text-gray-500">{ws.localPath}</p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                {ws.bots?.stcgoal?.enabled && <span className="bg-yellow-900/30 text-yellow-400 px-2 py-0.5 rounded">🎯 goal</span>}
                {ws.bots?.stcissue?.enabled && <span className="bg-orange-900/30 text-orange-400 px-2 py-0.5 rounded">📋 issue</span>}
                {ws.bots?.stcmastery?.enabled && <span className="bg-blue-900/30 text-blue-300 px-2 py-0.5 rounded">🎓 mastery</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// MCP Tools Reference
function MCPToolsReference() {
  const tools = [
    { name: 'miadi-stc-list-workspaces', desc: 'List or resolve workspace mappings', category: 'Workspace' },
    { name: 'miadi-stc-upsert-workspace', desc: 'Create/update workspace mapping', category: 'Workspace' },
    { name: 'miadi-stc-delete-workspace', desc: 'Remove a workspace mapping', category: 'Workspace' },
    { name: 'miadi-stc-get-stats', desc: 'Bot activity stats & daily breakdown', category: 'Analytics' },
    { name: 'miadi-stc-get-mentions', desc: 'Retrieve mentions with full data packages', category: 'Analytics' },
    { name: 'miadi-stc-get-charts', desc: 'Get structural tension charts for a repo', category: 'Charts' },
    { name: 'miadi-stc-chart-action', desc: 'Initialize, add observation/action/beat, commit, sync', category: 'Charts' },
  ];

  return (
    <div className="bg-gradient-to-br from-gray-800 to-gray-900 rounded-xl p-6 my-6 border border-gray-700">
      <h3 className="text-xl font-bold text-white mb-4">🔌 MCP Tools Reference</h3>
      <p className="text-gray-400 text-sm mb-4">
        These tools are available via the Miadi MCP server for agent-to-agent control of STC bots.
        Enable them with <code className="bg-gray-700 px-1 rounded text-xs">MIADI_TOOLS=stc</code> or include <code className="bg-gray-700 px-1 rounded text-xs">stc</code> in your tool categories.
      </p>
      <div className="space-y-2">
        {tools.map((t) => (
          <div key={t.name} className="flex items-start gap-3 bg-gray-900/50 rounded p-2">
            <code className="text-xs text-cyan-400 font-mono whitespace-nowrap mt-0.5">{t.name}</code>
            <div className="flex-1">
              <p className="text-sm text-gray-300">{t.desc}</p>
            </div>
            <span className="text-xs bg-gray-700 text-gray-400 px-2 py-0.5 rounded">{t.category}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Main Page Component
export default function STCBotsPage() {
  const [activeDirection, setActiveDirection] = useState<keyof typeof directions | null>(null);
  const [activeTab, setActiveTab] = useState<'learn' | 'dashboard'>('learn');
  // The dashboard reads the operator's live STC routes, which answer only
  // admins; a visitor is shown the teaching tab alone (jgwill/Miadi#712).
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    whoAmI()
      .then((res) => setSignedIn(res.ok))
      .catch(() => setSignedIn(false));
  }, []);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <header className="text-center mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-yellow-400 via-red-500 to-blue-500 bg-clip-text text-transparent">
            🌿 STC Bots & The Medicine Wheel
          </h1>
          <p className="text-xl text-gray-400 mt-2">
            Structural Tension Charts Meet Indigenous Wisdom
          </p>
          <p className="text-sm text-gray-500 mt-1 font-mono">
            Mission: Mino-Bimaadizi-Daa • Keeper: Mikwendamaagewininiwi
          </p>
        </header>

        {/* Tab Navigation */}
        <div className="flex justify-center gap-2 mb-8">
          <button
            onClick={() => setActiveTab('learn')}
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'learn'
                ? 'bg-gradient-to-r from-green-600 to-teal-600 text-white shadow-lg'
                : 'bg-gray-800 text-gray-400 hover:text-white'
            }`}
          >
            🌸 Learn
          </button>
          {signedIn && <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'dashboard'
                ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-lg'
                : 'bg-gray-800 text-gray-400 hover:text-white'
            }`}
          >
            📡 Dashboard
          </button>}
        </div>

        {activeTab === 'learn' && (
          <>
            {/* Introduction */}
            <section className="mb-8">
              <div className="bg-gradient-to-r from-green-900/50 to-teal-900/50 rounded-xl p-6 border border-green-700">
                <h2 className="text-2xl font-bold mb-3">🌸 Welcome, Young Creator!</h2>
                <p className="text-lg">
                  Did you know that creating things with computers is like a journey around a wheel? 
                  Indigenous peoples have known this for thousands of years. The <strong>Medicine Wheel</strong> 
                  teaches us that every creation moves through four directions, just like the seasons.
                </p>
                <p className="text-lg mt-3">
                  Our <strong>STC Bots</strong> (@stcgoal, @stcissue, @stcmastery) help us track this journey 
                  using something called <strong>Structural Tension</strong> - the creative pull between 
                  where we ARE and where we want to BE.
                </p>
              </div>
            </section>
            
            {/* Interactive Medicine Wheel */}
            <section className="mb-8">
              <h2 className="text-2xl font-bold mb-4 text-center">🧭 Click a Direction to Explore</h2>
              <MedicineWheel 
                activeDirection={activeDirection} 
                setActiveDirection={setActiveDirection} 
              />
              
              {activeDirection && (
                <DirectionCard direction={activeDirection} />
              )}
            </section>
            
            {/* STC Bots Overview */}
            <STCBotsOverview />
            
            {/* State Machine Diagram */}
            <StateMachineDiagram />
            
            {/* Polysynthesis Explainer */}
            <PolysynthesisExplainer />
            
            {/* How It Works Together */}
            <section className="mb-8">
              <div className="bg-gray-800 rounded-xl p-6">
                <h2 className="text-2xl font-bold mb-4">🔮 How It All Works Together</h2>
                
                <div className="space-y-4">
                  <div className="flex items-start gap-4">
                    <span className="text-3xl">1️⃣</span>
                    <div>
                      <h4 className="font-bold text-lg">You Create an Issue with @stcgoal</h4>
                      <p className="text-gray-400">
                        &quot;I want to build an app that helps people learn Ojibwe!&quot;
                        The goal enters the wheel from the EAST (new vision).
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-4">
                    <span className="text-3xl">2️⃣</span>
                    <div>
                      <h4 className="font-bold text-lg">Issues Emerge with @stcissue</h4>
                      <p className="text-gray-400">
                        &quot;Need to learn React first&quot; - Issues appear in the SOUTH 
                        as you grow toward your goal.
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-4">
                    <span className="text-3xl">3️⃣</span>
                    <div>
                      <h4 className="font-bold text-lg">Reflection Happens (WEST)</h4>
                      <p className="text-gray-400">
                        You look back at what you&apos;ve built. What patterns do you see? 
                        What connects?
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-4">
                    <span className="text-3xl">4️⃣</span>
                    <div>
                      <h4 className="font-bold text-lg">Mastery with @stcmastery</h4>
                      <p className="text-gray-400">
                        &quot;I learned that user testing is essential!&quot; - Wisdom rises to 
                        the NORTH, ready to help future projects.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* MCP Tools Reference */}
            <MCPToolsReference />
          </>
        )}

        {activeTab === 'dashboard' && (
          <>
            {/* Live Bot Status */}
            <BotStatusPanel />

            {/* Connected Workspaces */}
            <WorkspaceManager />

            {/* Recent Mentions */}
            <MentionsFeed />
          </>
        )}
        
        {/* Footer */}
        <footer className="text-center text-gray-500 text-sm mt-12 border-t border-gray-800 pt-6">
          <p>
            🧠 Mia (The Builder) & 🌸 Miette (The Weaver) present this teaching.
          </p>
          <p className="mt-1">
            Part of the <strong>Mikwendamaagewininiwi Protocol</strong> - 
            &quot;One Who Keeps Things Remembered&quot;
          </p>
          <p className="mt-2 font-mono text-xs">
            ceremonyId: 5c0bc8cb-008e-4b77-b194-a23f8869f247
          </p>
        </footer>
      </div>
    </div>
  );
}
