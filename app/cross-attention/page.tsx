'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Brain,
  Plus,
  Search,
  Layers,
  Sparkles,
  ChevronDown,
  ChevronUp,
  BookOpen,
  Code2,
  Feather,
  Zap,
  Trash2,
} from 'lucide-react';

// ---- Types (inline for the page) ----

interface SceneEmbedding {
  id: string;
  sceneId: string;
  timestamp: string;
  semanticSummary: string;
  characters: string[];
  emotionalTone: string;
  act: 1 | 2 | 3;
  motifs?: string[];
  styleDescriptors?: string[];
}

interface MemoryBank {
  id: string;
  name: string;
  embeddings: SceneEmbedding[];
  schedule: {
    type: string;
    initialWeight: number;
    finalWeight: number;
    steps: number;
  };
  maxCapacity: number;
  createdAt: string;
  updatedAt: string;
}

interface AttentionScore {
  embeddingId: string;
  rawScore: number;
  score: number;
  reason: string;
}

interface QueryResult {
  queryId: string;
  textPrompt: string;
  memoryBankId: string;
  effectiveWeight: number;
  attentionScores: AttentionScore[];
  topAttendedScenes: string[];
  blendedContext: string;
  coherence: number;
}

interface ThreeUniverseView {
  engineer: { confidence: number; dependencies: string[]; diagnostics: string };
  ceremony: { relationalThreads: string[]; emotionalPattern: string; keConnection: string };
  storyEngine: { actDistribution: Record<string, number>; activeMotifs: string[]; throughline: string };
}

// ---- Component ----

type Tab = 'banks' | 'add-scene' | 'query' | 'seed';

export default function CrossAttentionWorkbench() {
  const [activeTab, setActiveTab] = useState<Tab>('banks');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Bank state
  const [currentBank, setCurrentBank] = useState<MemoryBank | null>(null);
  const [bankIdInput, setBankIdInput] = useState('');
  const [expandedEmbeddings, setExpandedEmbeddings] = useState<Set<string>>(new Set());

  // Create bank form
  const [newBankName, setNewBankName] = useState('');
  const [newBankCapacity, setNewBankCapacity] = useState(100);
  const [scheduleInitial, setScheduleInitial] = useState(0.1);
  const [scheduleFinal, setScheduleFinal] = useState(0.9);
  const [scheduleSteps, setScheduleSteps] = useState(10);

  // Add embedding form
  const [embBankId, setEmbBankId] = useState('');
  const [embDescription, setEmbDescription] = useState('');
  const [embCharacters, setEmbCharacters] = useState('');
  const [embTone, setEmbTone] = useState('');
  const [embAct, setEmbAct] = useState<1 | 2 | 3>(1);
  const [embMotifs, setEmbMotifs] = useState('');

  // Query form
  const [queryBankId, setQueryBankId] = useState('');
  const [queryPrompt, setQueryPrompt] = useState('');
  const [queryStep, setQueryStep] = useState(5);
  const [queryCharFilter, setQueryCharFilter] = useState('');
  const [includeThreeUniverse, setIncludeThreeUniverse] = useState(true);
  const [queryResult, setQueryResult] = useState<QueryResult | null>(null);
  const [threeUniverseResult, setThreeUniverseResult] = useState<ThreeUniverseView | null>(null);

  // Seed state
  const [seedResult, setSeedResult] = useState<{
    story: { title: string; author: string; logline: string; characters: { name: string; archetype: string; role: string }[]; perspectives: { id: string; label: string; throughline: string }[] };
    memoryBank: { id: string; name: string; embeddingCount: number };
    embeddings: { id: string; characters: string[]; emotionalTone: string; act: number; motifs: string[]; universe: string }[];
  } | null>(null);

  const clearMessages = () => { setError(null); setSuccess(null); };

  // ---- API calls ----

  const loadBank = async (id: string) => {
    clearMessages();
    setLoading(true);
    try {
      const res = await fetch(`/api/narrative-bridge/cross-attention?bankId=${id}`);
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setCurrentBank(data.memoryBank);
      setSuccess(`Loaded bank: ${data.memoryBank.name}`);
    } catch (e) {
      setError(String(e));
      setCurrentBank(null);
    } finally {
      setLoading(false);
    }
  };

  const createBank = async () => {
    clearMessages();
    if (!newBankName.trim()) { setError('Bank name is required'); return; }
    setLoading(true);
    try {
      const res = await fetch('/api/narrative-bridge/cross-attention?action=create-bank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newBankName,
          schedule: { type: 'linear', initialWeight: scheduleInitial, finalWeight: scheduleFinal, steps: scheduleSteps },
          maxCapacity: newBankCapacity,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setCurrentBank(data.memoryBank);
      setSuccess(`Created bank: ${data.memoryBank.name} (${data.memoryBank.id})`);
      setBankIdInput(data.memoryBank.id);
      setEmbBankId(data.memoryBank.id);
      setQueryBankId(data.memoryBank.id);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  const addEmbedding = async () => {
    clearMessages();
    if (!embBankId || !embDescription || !embCharacters || !embTone) {
      setError('All fields are required');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/narrative-bridge/cross-attention?action=add-embedding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memoryBankId: embBankId,
          sceneDescription: embDescription,
          characters: embCharacters.split(',').map(c => c.trim()).filter(Boolean),
          emotionalTone: embTone,
          act: embAct,
          motifs: embMotifs ? embMotifs.split(',').map(m => m.trim()).filter(Boolean) : undefined,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setSuccess(`Added scene embedding: ${data.embedding.id}`);
      setEmbDescription('');
      setEmbCharacters('');
      setEmbTone('');
      setEmbMotifs('');
      // Reload bank
      if (currentBank && currentBank.id === embBankId) {
        loadBank(embBankId);
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  const runQuery = async () => {
    clearMessages();
    if (!queryBankId || !queryPrompt) { setError('Bank ID and prompt are required'); return; }
    setLoading(true);
    setQueryResult(null);
    setThreeUniverseResult(null);
    try {
      const res = await fetch('/api/narrative-bridge/cross-attention?action=query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          textPrompt: queryPrompt,
          memoryBankId: queryBankId,
          currentStep: queryStep,
          characterFilter: queryCharFilter ? queryCharFilter.split(',').map(c => c.trim()).filter(Boolean) : undefined,
          includeThreeUniverse,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setQueryResult(data.result);
      setThreeUniverseResult(data.threeUniverse || null);
      setSuccess('Cross-attention query complete');
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  const seedCatalyst = async () => {
    clearMessages();
    setLoading(true);
    setSeedResult(null);
    try {
      const res = await fetch('/api/narrative-bridge/cross-attention?action=seed-catalyst', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setSeedResult(data);
      setSuccess(`Seeded story "${data.story.title}" → bank ${data.memoryBank.id} with ${data.memoryBank.embeddingCount} embeddings`);
      setBankIdInput(data.memoryBank.id);
      setQueryBankId(data.memoryBank.id);
      setEmbBankId(data.memoryBank.id);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  const toggleEmbedding = (id: string) => {
    setExpandedEmbeddings(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const actColor = (act: number) =>
    act === 1 ? 'text-emerald-400' : act === 2 ? 'text-amber-400' : 'text-rose-400';
  const actLabel = (act: number) =>
    act === 1 ? 'Setup' : act === 2 ? 'Confrontation' : 'Resolution';

  // ---- Render ----
  return (
    <div className="min-h-screen bg-slate-950 text-white p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-cyan-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent flex items-center justify-center gap-3">
            <Brain className="h-8 w-8 text-cyan-400" />
            Cross-Attention Workbench
            <Layers className="h-8 w-8 text-purple-400" />
          </h1>
          <p className="text-slate-400">
            Create, populate, query, and visualize narrative memory banks
          </p>
        </div>

        {/* Status messages */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-300 text-sm">
            {error}
            <button onClick={() => setError(null)} className="ml-2 text-red-400 hover:text-red-200">✕</button>
          </div>
        )}
        {success && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3 text-emerald-300 text-sm">
            {success}
            <button onClick={() => setSuccess(null)} className="ml-2 text-emerald-400 hover:text-emerald-200">✕</button>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex flex-wrap gap-2">
          {([
            { key: 'banks' as Tab, label: 'Memory Banks', icon: <Layers className="h-4 w-4" /> },
            { key: 'add-scene' as Tab, label: 'Add Scene', icon: <Plus className="h-4 w-4" /> },
            { key: 'query' as Tab, label: 'Query', icon: <Search className="h-4 w-4" /> },
            { key: 'seed' as Tab, label: 'Seed Story', icon: <BookOpen className="h-4 w-4" /> },
          ]).map(tab => (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); clearMessages(); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === tab.key
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700 border border-slate-700'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* ===== TAB: Memory Banks ===== */}
        {activeTab === 'banks' && (
          <div className="space-y-4">
            {/* Load existing bank */}
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Search className="h-5 w-5 text-cyan-400" />
                  Load Memory Bank
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-2">
                  <input
                    value={bankIdInput}
                    onChange={e => setBankIdInput(e.target.value)}
                    placeholder="Enter bank ID..."
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                  />
                  <Button onClick={() => loadBank(bankIdInput)} disabled={loading || !bankIdInput} variant="outline">
                    {loading ? 'Loading...' : 'Load'}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Create new bank */}
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Plus className="h-5 w-5 text-emerald-400" />
                  Create New Bank
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Bank Name</label>
                  <input
                    value={newBankName}
                    onChange={e => setNewBankName(e.target.value)}
                    placeholder="e.g. my-story-project"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Max Capacity</label>
                    <input type="number" value={newBankCapacity} onChange={e => setNewBankCapacity(Number(e.target.value))}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">λ Initial</label>
                    <input type="number" step="0.05" min="0" max="1" value={scheduleInitial} onChange={e => setScheduleInitial(Number(e.target.value))}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">λ Final</label>
                    <input type="number" step="0.05" min="0" max="1" value={scheduleFinal} onChange={e => setScheduleFinal(Number(e.target.value))}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Steps</label>
                    <input type="number" value={scheduleSteps} onChange={e => setScheduleSteps(Number(e.target.value))}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500" />
                  </div>
                </div>
                <Button onClick={createBank} disabled={loading} className="bg-emerald-600 hover:bg-emerald-700">
                  {loading ? 'Creating...' : 'Create Memory Bank'}
                </Button>
              </CardContent>
            </Card>

            {/* Current bank view */}
            {currentBank && (
              <Card className="bg-slate-900 border-slate-800">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Layers className="h-5 w-5 text-purple-400" />
                      {currentBank.name}
                    </CardTitle>
                    <Badge variant="outline" className="text-slate-400">
                      {currentBank.embeddings.length}/{currentBank.maxCapacity} scenes
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                    <div className="bg-slate-800 rounded-lg p-2">
                      <span className="text-slate-500">ID</span>
                      <p className="text-cyan-300 font-mono truncate">{currentBank.id}</p>
                    </div>
                    <div className="bg-slate-800 rounded-lg p-2">
                      <span className="text-slate-500">Schedule</span>
                      <p className="text-white">λ {currentBank.schedule.initialWeight}→{currentBank.schedule.finalWeight} ({currentBank.schedule.steps} steps)</p>
                    </div>
                    <div className="bg-slate-800 rounded-lg p-2">
                      <span className="text-slate-500">Created</span>
                      <p className="text-white">{new Date(currentBank.createdAt).toLocaleDateString()}</p>
                    </div>
                    <div className="bg-slate-800 rounded-lg p-2">
                      <span className="text-slate-500">Updated</span>
                      <p className="text-white">{new Date(currentBank.updatedAt).toLocaleDateString()}</p>
                    </div>
                  </div>

                  {/* Embeddings list */}
                  {currentBank.embeddings.length > 0 ? (
                    <div className="space-y-2">
                      <h4 className="text-sm font-semibold text-slate-300">Scene Embeddings</h4>
                      {currentBank.embeddings.map((emb, idx) => (
                        <div key={emb.id} className="bg-slate-800/60 border border-slate-700 rounded-lg">
                          <button
                            onClick={() => toggleEmbedding(emb.id)}
                            className="w-full flex items-center justify-between p-3 text-left hover:bg-slate-700/30 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="text-xs font-mono text-slate-500 shrink-0">#{idx + 1}</span>
                              <span className={`text-xs font-medium shrink-0 ${actColor(emb.act)}`}>
                                Act {emb.act}
                              </span>
                              <span className="text-sm text-white truncate">{emb.semanticSummary.slice(0, 80)}{emb.semanticSummary.length > 80 ? '...' : ''}</span>
                            </div>
                            {expandedEmbeddings.has(emb.id) ? <ChevronUp className="h-4 w-4 text-slate-500 shrink-0" /> : <ChevronDown className="h-4 w-4 text-slate-500 shrink-0" />}
                          </button>
                          {expandedEmbeddings.has(emb.id) && (
                            <div className="px-3 pb-3 space-y-2 border-t border-slate-700">
                              <p className="text-sm text-slate-300 mt-2">{emb.semanticSummary}</p>
                              <div className="flex flex-wrap gap-1.5">
                                {emb.characters.map(c => (
                                  <Badge key={c} variant="secondary" className="bg-cyan-500/10 text-cyan-300 text-xs">{c}</Badge>
                                ))}
                                <Badge variant="secondary" className="bg-purple-500/10 text-purple-300 text-xs">{emb.emotionalTone}</Badge>
                                <Badge variant="secondary" className={`text-xs ${actColor(emb.act)} bg-slate-700`}>
                                  {actLabel(emb.act)}
                                </Badge>
                              </div>
                              {emb.motifs && emb.motifs.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {emb.motifs.map(m => (
                                    <span key={m} className="text-xs text-yellow-400/70">#{m}</span>
                                  ))}
                                </div>
                              )}
                              <div className="text-xs text-slate-500 font-mono">{emb.id}</div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500 italic">No scene embeddings yet. Add scenes or seed a story.</p>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* ===== TAB: Add Scene ===== */}
        {activeTab === 'add-scene' && (
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Plus className="h-5 w-5 text-emerald-400" />
                Add Scene Embedding
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Memory Bank ID *</label>
                <input value={embBankId} onChange={e => setEmbBankId(e.target.value)}
                  placeholder="Bank ID (create one first or seed a story)"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500" />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Scene Description *</label>
                <textarea value={embDescription} onChange={e => setEmbDescription(e.target.value)}
                  placeholder="Describe the scene — what happens, who is there, the mood..."
                  rows={3}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 resize-none" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Characters * <span className="text-slate-600">(comma-separated)</span></label>
                  <input value={embCharacters} onChange={e => setEmbCharacters(e.target.value)}
                    placeholder="Raven, Linka"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500" />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Emotional Tone *</label>
                  <input value={embTone} onChange={e => setEmbTone(e.target.value)}
                    placeholder="e.g. paralyzed, raw, cathartic"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500" />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Act *</label>
                  <select value={embAct} onChange={e => setEmbAct(Number(e.target.value) as 1 | 2 | 3)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500">
                    <option value={1}>Act 1 — Setup</option>
                    <option value={2}>Act 2 — Confrontation</option>
                    <option value={3}>Act 3 — Resolution</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Motifs <span className="text-slate-600">(comma-separated, optional)</span></label>
                <input value={embMotifs} onChange={e => setEmbMotifs(e.target.value)}
                  placeholder="e.g. inheritance, vulnerability, courage"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500" />
              </div>
              <Button onClick={addEmbedding} disabled={loading} className="bg-emerald-600 hover:bg-emerald-700">
                {loading ? 'Adding...' : 'Add Scene Embedding'}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* ===== TAB: Query ===== */}
        {activeTab === 'query' && (
          <div className="space-y-4">
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Zap className="h-5 w-5 text-yellow-400" />
                  Cross-Attention Query
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Memory Bank ID *</label>
                    <input value={queryBankId} onChange={e => setQueryBankId(e.target.value)}
                      placeholder="Bank ID"
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500" />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Current Step</label>
                    <input type="number" value={queryStep} onChange={e => setQueryStep(Number(e.target.value))}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Text Prompt * <span className="text-slate-600">(the new narrative beat to query against the memory bank)</span></label>
                  <textarea value={queryPrompt} onChange={e => setQueryPrompt(e.target.value)}
                    placeholder="e.g. Raven considers showing her raw draft to someone..."
                    rows={3}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 resize-none" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Character Filter <span className="text-slate-600">(comma-separated, optional)</span></label>
                    <input value={queryCharFilter} onChange={e => setQueryCharFilter(e.target.value)}
                      placeholder="e.g. Raven"
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500" />
                  </div>
                  <div className="flex items-end">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={includeThreeUniverse} onChange={e => setIncludeThreeUniverse(e.target.checked)}
                        className="w-4 h-4 rounded bg-slate-800 border-slate-600 text-cyan-500 focus:ring-cyan-500" />
                      <span className="text-sm text-slate-300">Include three-universe analysis</span>
                    </label>
                  </div>
                </div>
                <Button onClick={runQuery} disabled={loading} className="bg-yellow-600 hover:bg-yellow-700">
                  {loading ? 'Querying...' : '⚡ Run Cross-Attention Query'}
                </Button>
              </CardContent>
            </Card>

            {/* Query Results */}
            {queryResult && (
              <Card className="bg-slate-900 border-slate-800">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Query Results</CardTitle>
                    <div className="flex gap-2">
                      <Badge variant="outline" className="text-yellow-300">
                        λ = {queryResult.effectiveWeight.toFixed(2)}
                      </Badge>
                      <Badge variant="outline" className="text-emerald-300">
                        coherence: {queryResult.coherence.toFixed(2)}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Weight bar */}
                  <div>
                    <div className="flex justify-between text-xs text-slate-500 mb-1">
                      <span>Text Prompt ({((1 - queryResult.effectiveWeight) * 100).toFixed(0)}%)</span>
                      <span>Memory Bank ({(queryResult.effectiveWeight * 100).toFixed(0)}%)</span>
                    </div>
                    <div className="h-4 bg-slate-800 rounded-full overflow-hidden flex">
                      <div className="bg-gradient-to-r from-cyan-500 to-cyan-400" style={{ width: `${(1 - queryResult.effectiveWeight) * 100}%` }} />
                      <div className="bg-gradient-to-r from-purple-500 to-purple-400" style={{ width: `${queryResult.effectiveWeight * 100}%` }} />
                    </div>
                  </div>

                  {/* Attention scores */}
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-slate-300">Attention Scores</h4>
                    {queryResult.attentionScores.map((s, idx) => (
                      <div key={s.embeddingId} className={`flex items-center gap-3 p-2 rounded-lg ${idx === 0 ? 'bg-yellow-500/10 border border-yellow-500/30' : 'bg-slate-800/60'}`}>
                        <span className="text-xs font-mono text-slate-500 w-6">#{idx + 1}</span>
                        <div className="flex-1 min-w-0">
                          <div className="h-2.5 bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${idx === 0 ? 'bg-gradient-to-r from-yellow-400 to-amber-500' : 'bg-gradient-to-r from-slate-500 to-slate-400'}`}
                              style={{ width: `${s.score * 100}%` }}
                            />
                          </div>
                        </div>
                        <span className={`text-xs font-mono ${idx === 0 ? 'text-yellow-300' : 'text-slate-400'}`}>
                          {s.score.toFixed(3)}
                        </span>
                        <span className="text-xs text-slate-500 truncate max-w-[200px]">{s.reason}</span>
                      </div>
                    ))}
                  </div>

                  {/* Blended context */}
                  <div>
                    <h4 className="text-sm font-semibold text-slate-300 mb-1">Blended Context</h4>
                    <p className="text-sm text-slate-400 bg-slate-800 rounded-lg p-3">{queryResult.blendedContext}</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Three Universe Analysis */}
            {threeUniverseResult && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="bg-cyan-500/5 border-cyan-500/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2 text-cyan-400">
                      <Code2 className="h-4 w-4" /> Engineer
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs space-y-2">
                    <p className="text-slate-300">{threeUniverseResult.engineer.diagnostics}</p>
                    <p className="text-cyan-300">Confidence: {(threeUniverseResult.engineer.confidence * 100).toFixed(0)}%</p>
                    {threeUniverseResult.engineer.dependencies.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {threeUniverseResult.engineer.dependencies.map(d => (
                          <Badge key={d} variant="secondary" className="text-[10px] bg-cyan-500/10 text-cyan-300">{d}</Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card className="bg-purple-500/5 border-purple-500/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2 text-purple-400">
                      <Feather className="h-4 w-4" /> Ceremony
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs space-y-2">
                    <p className="text-slate-300">{threeUniverseResult.ceremony.emotionalPattern}</p>
                    <p className="text-purple-300">K&apos;é: {threeUniverseResult.ceremony.keConnection}</p>
                    {threeUniverseResult.ceremony.relationalThreads.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {threeUniverseResult.ceremony.relationalThreads.map(t => (
                          <Badge key={t} variant="secondary" className="text-[10px] bg-purple-500/10 text-purple-300">{t}</Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card className="bg-pink-500/5 border-pink-500/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2 text-pink-400">
                      <Sparkles className="h-4 w-4" /> Story Engine
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs space-y-2">
                    <p className="text-slate-300">{threeUniverseResult.storyEngine.throughline}</p>
                    {threeUniverseResult.storyEngine.activeMotifs.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {threeUniverseResult.storyEngine.activeMotifs.map(m => (
                          <span key={m} className="text-yellow-400/70">#{m}</span>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-2 text-[10px]">
                      {Object.entries(threeUniverseResult.storyEngine.actDistribution).map(([act, count]) => (
                        <span key={act} className={actColor(Number(act))}>Act {act}: {String(count)}</span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        )}

        {/* ===== TAB: Seed Story ===== */}
        {activeTab === 'seed' && (
          <div className="space-y-4">
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-amber-400" />
                  Seed: The Catalyst of Change
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-slate-300">
                  Load the Raven &amp; Linka NCP story into a cross-attention memory bank.
                  This creates a bank with all 10 storybeats as scene embeddings, ready for cross-attention queries.
                </p>
                <div className="bg-slate-800/60 rounded-lg p-4 border border-slate-700 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <h4 className="text-sm font-semibold text-white mb-2">Characters</h4>
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <Badge className="bg-cyan-500/20 text-cyan-300">Raven</Badge>
                          <span className="text-xs text-slate-400">The Perfectionist Creator — protagonist</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge className="bg-purple-500/20 text-purple-300">Linka</Badge>
                          <span className="text-xs text-slate-400">The Courageous Elder — mentor spirit</span>
                        </div>
                      </div>
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-white mb-2">Thematic Tensions</h4>
                      <div className="space-y-1 text-xs text-slate-400">
                        <p>• Can art be alive without vulnerability?</p>
                        <p>• How do we honor inheritance while becoming ourselves?</p>
                        <p>• What do we lose when we choose comfort over truth?</p>
                      </div>
                    </div>
                  </div>
                </div>
                <Button onClick={seedCatalyst} disabled={loading} className="bg-amber-600 hover:bg-amber-700">
                  {loading ? 'Seeding story...' : '📖 Seed Catalyst of Change'}
                </Button>
              </CardContent>
            </Card>

            {/* Seed result */}
            {seedResult && (
              <Card className="bg-slate-900 border-slate-800">
                <CardHeader>
                  <CardTitle className="text-lg text-emerald-400">✓ Story Seeded</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-slate-800/60 rounded-lg p-3 text-sm">
                    <p className="text-white font-semibold">{seedResult.story.title}</p>
                    <p className="text-slate-400 text-xs">by {seedResult.story.author}</p>
                    <p className="text-slate-300 mt-1 text-xs">{seedResult.story.logline}</p>
                  </div>
                  <div className="bg-slate-800/60 rounded-lg p-3 text-sm">
                    <p className="text-slate-400 text-xs">Memory Bank</p>
                    <p className="text-cyan-300 font-mono text-xs">{seedResult.memoryBank.id}</p>
                    <p className="text-white">{seedResult.memoryBank.embeddingCount} scene embeddings loaded</p>
                  </div>
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-slate-300">Loaded Beats</h4>
                    {seedResult.embeddings.map((emb, idx) => (
                      <div key={emb.id} className="flex items-center gap-2 text-xs bg-slate-800/40 rounded p-2">
                        <span className="text-slate-500">#{idx + 1}</span>
                        <span className={actColor(emb.act)}>Act {emb.act}</span>
                        <span className="text-slate-400">{emb.universe}</span>
                        <span className="text-white">{emb.characters.join(', ')}</span>
                        <Badge variant="secondary" className="text-[10px] bg-purple-500/10 text-purple-300">{emb.emotionalTone}</Badge>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => { loadBank(seedResult.memoryBank.id); setActiveTab('banks'); }}>
                      View Bank
                    </Button>
                    <Button variant="outline" onClick={() => { setQueryBankId(seedResult.memoryBank.id); setActiveTab('query'); }}>
                      Query It
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Footer nav */}
        <div className="flex flex-wrap gap-2 pt-4 border-t border-slate-800">
          <Button variant="outline" onClick={() => window.location.href = '/docs/kids/cross-attention-narrative'} className="text-xs">
            📚 Interactive Guide
          </Button>
          <Button variant="outline" onClick={() => window.location.href = '/narrative-bridge'} className="text-xs">
            🌉 Narrative Bridge
          </Button>
          <Button variant="outline" onClick={() => window.location.href = '/narrative-beats'} className="text-xs">
            🎵 Narrative Beats
          </Button>
        </div>
      </div>
    </div>
  );
}
