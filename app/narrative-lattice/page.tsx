"use client"

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { ContextLog, UniverseType } from '@/types/live-story-monitor';
import { INITIAL_LOGS, STREAM_MESSAGES } from '@/types/live-story-monitor-data';
import { EventDetailModal } from '@/components/live-story-monitor/event-detail-modal';
import { AppMenu, loadMenuConfig, DEFAULT_MENU_CONFIG, type MenuConfig } from '@/components/menu-system';
import {
  Code2,
  Feather,
  Sparkles,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Keyboard,
  X,
  Download,
  Upload,
  Search,
  Zap,
  Wifi,
  WifiOff,
  ChevronRight,
  RefreshCw
} from 'lucide-react';

// ============================================================================
// Configuration Constants
// ============================================================================

const MAX_LOGS = 50;                    // Maximum number of logs to keep in state
const MAX_ECHOES = 10;                  // Maximum echoes to render for performance
const PLAYBACK_INTERVAL_MS = 2000;      // Timeline playback speed (2 seconds per action)
const RECONNECT_DELAY_MS = 5000;        // Delay before reconnecting on stream error

// ============================================================================
// Types for Narrative Lattice Weaver
// ============================================================================

interface UniverseAction {
  id: string;
  timestamp: string;
  description: string;
  type: string;
  tags: string[];
  universe: 'engineer' | 'ceremony' | 'story';
}

interface Echo {
  id: string;
  sourceId: string;
  sourceUniverse: 'engineer' | 'ceremony' | 'story';
  targetId: string;
  targetUniverse: 'engineer' | 'ceremony' | 'story';
  resonance: number;
  description: string;
  echoType: 'temporal' | 'semantic' | 'circular';
}

interface UniverseData {
  universe: 'engineer' | 'ceremony' | 'story';
  resonanceScore: number;
  actions: UniverseAction[];
  markers: string[];
  summary: string;
}

// ============================================================================
// Universe Card Component
// ============================================================================

interface UniverseCardProps {
  data: UniverseData;
  selectedNodeId: string | null;
  onActionClick: (id: string) => void;
  echoes: Echo[];
}

function UniverseCard({ data, selectedNodeId, onActionClick, echoes }: UniverseCardProps) {
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  
  // Auto-scroll to selected action
  useEffect(() => {
    if (selectedNodeId && itemRefs.current[selectedNodeId]) {
      itemRefs.current[selectedNodeId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [selectedNodeId]);

  const getUniverseConfig = () => {
    switch (data.universe) {
      case 'engineer':
        return { color: 'cyan', icon: Code2, label: 'Engineer', bgColor: 'bg-cyan-500/10', borderColor: 'border-cyan-500/30', textColor: 'text-cyan-400' };
      case 'ceremony':
        return { color: 'purple', icon: Feather, label: 'Ceremony', bgColor: 'bg-purple-500/10', borderColor: 'border-purple-500/30', textColor: 'text-purple-400' };
      case 'story':
        return { color: 'pink', icon: Sparkles, label: 'Story', bgColor: 'bg-pink-500/10', borderColor: 'border-pink-500/30', textColor: 'text-pink-400' };
    }
  };

  const config = getUniverseConfig();
  const Icon = config.icon;

  // Count echoes connected to this universe
  const connectedEchoes = echoes.filter(e => e.sourceUniverse === data.universe || e.targetUniverse === data.universe);

  return (
    <div className={`flex flex-col h-full bg-slate-900/70 rounded-xl border ${config.borderColor} overflow-hidden backdrop-blur-sm`}>
      {/* Header */}
      <div className={`p-4 border-b ${config.borderColor} ${config.bgColor}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Icon size={20} className={config.textColor} />
            <span className={`font-bold uppercase tracking-wider text-sm ${config.textColor}`}>{config.label}</span>
          </div>
          {/* Resonance Score */}
          <div className="flex items-center gap-2">
            <div className={`text-xs font-mono ${config.textColor}`}>
              {(data.resonanceScore * 100).toFixed(0)}%
            </div>
            <div className="w-12 h-1.5 bg-slate-700 rounded-full overflow-hidden">
              <div 
                className={`h-full ${data.universe === 'engineer' ? 'bg-cyan-500' : data.universe === 'ceremony' ? 'bg-purple-500' : 'bg-pink-500'}`}
                style={{ width: `${data.resonanceScore * 100}%` }}
              />
            </div>
          </div>
        </div>
        <p className="text-xs text-slate-400 mt-2 line-clamp-2">{data.summary}</p>
      </div>

      {/* Markers */}
      <div className="px-4 py-2 border-b border-slate-800/50 flex flex-wrap gap-1">
        {data.markers.slice(0, 4).map((marker, idx) => (
          <span key={idx} className={`text-[10px] px-2 py-0.5 rounded-full ${config.bgColor} ${config.textColor} border ${config.borderColor}`}>
            {marker}
          </span>
        ))}
        {connectedEchoes.length > 0 && (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
            {connectedEchoes.length} echoes
          </span>
        )}
      </div>

      {/* Actions Timeline */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {data.actions.map((action) => {
          const isSelected = selectedNodeId === action.id;
          const hasEcho = echoes.some(e => e.sourceId === action.id || e.targetId === action.id);
          
          return (
            <div
              key={action.id}
              ref={(el) => { itemRefs.current[action.id] = el; }}
              onClick={() => onActionClick(action.id)}
              className={`p-2 rounded-lg cursor-pointer transition-all border ${
                isSelected 
                  ? `${config.bgColor} ${config.borderColor} shadow-lg` 
                  : 'border-transparent hover:bg-slate-800/50'
              } ${hasEcho ? 'ring-1 ring-amber-500/30' : ''}`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-slate-500 font-mono">{action.timestamp}</span>
                <span className={`text-[9px] px-1.5 py-0.5 rounded ${config.bgColor} ${config.textColor}`}>
                  {action.type}
                </span>
              </div>
              <p className="text-xs text-slate-300 line-clamp-2">{action.description}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// Lattice Visualizer Component
// ============================================================================

interface LatticeVisualizerProps {
  actions: UniverseAction[];
  echoes: Echo[];
  selectedNodeId: string | null;
  onNodeClick: (id: string) => void;
}

function LatticeVisualizer({ actions, echoes, selectedNodeId, onNodeClick }: LatticeVisualizerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 300 });

  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        const { width, height } = containerRef.current.getBoundingClientRect();
        setDimensions({ width: width || 800, height: height || 300 });
      }
    };
    updateDimensions();
    const resizeObserver = new ResizeObserver(updateDimensions);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }
    return () => resizeObserver.disconnect();
  }, []);

  const { width, height } = dimensions;
  const padding = 40;

  // Calculate track positions
  const tracks = useMemo(() => ({
    engineer: { y: height * 0.25, color: '#06b6d4' },
    ceremony: { y: height * 0.5, color: '#a855f7' },
    story: { y: height * 0.75, color: '#ec4899' },
  }), [height]);

  // Calculate node positions
  const nodePositions = useMemo(() => {
    const positions: Record<string, { x: number; y: number; color: string }> = {};
    const actionsByUniverse: Record<string, UniverseAction[]> = {
      engineer: [],
      ceremony: [],
      story: []
    };

    actions.forEach(a => {
      if (actionsByUniverse[a.universe]) {
        actionsByUniverse[a.universe].push(a);
      }
    });

    Object.entries(actionsByUniverse).forEach(([universe, universeActions]) => {
      const track = tracks[universe as keyof typeof tracks];
      universeActions.forEach((action, idx) => {
        const x = padding + (idx / Math.max(universeActions.length - 1, 1)) * (width - padding * 2);
        positions[action.id] = { x, y: track.y, color: track.color };
      });
    });

    return positions;
  }, [actions, tracks, width, padding]);

  // Generate echo paths
  const echoPath = (echo: Echo) => {
    const source = nodePositions[echo.sourceId];
    const target = nodePositions[echo.targetId];
    if (!source || !target) return '';

    const midX = (source.x + target.x) / 2;
    const midY = (source.y + target.y) / 2;
    const curve = Math.abs(source.y - target.y) * 0.5;
    
    return `M ${source.x} ${source.y} Q ${midX} ${midY - curve} ${target.x} ${target.y}`;
  };

  return (
    <div ref={containerRef} className="w-full h-full min-h-[200px] bg-slate-900/50 rounded-xl border border-slate-800 overflow-hidden">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full">
        {/* Track lines */}
        {Object.entries(tracks).map(([universe, track]) => (
          <g key={universe}>
            <line
              x1={padding}
              y1={track.y}
              x2={width - padding}
              y2={track.y}
              stroke={track.color}
              strokeWidth="1"
              opacity="0.2"
              strokeDasharray="4 4"
            />
            <text
              x={12}
              y={track.y + 4}
              fill={track.color}
              fontSize="10"
              fontFamily="monospace"
              opacity="0.6"
            >
              {universe.charAt(0).toUpperCase()}
            </text>
          </g>
        ))}

        {/* Echo connections */}
        {echoes.map((echo) => {
          const isConnected = selectedNodeId === echo.sourceId || selectedNodeId === echo.targetId;
          const source = nodePositions[echo.sourceId];
          return (
            <path
              key={echo.id}
              d={echoPath(echo)}
              fill="none"
              stroke={source?.color || '#fbbf24'}
              strokeWidth={isConnected ? 2 : 1}
              opacity={isConnected ? 0.8 : 0.3}
              className="transition-all duration-300"
            />
          );
        })}

        {/* Nodes */}
        {actions.map((action) => {
          const pos = nodePositions[action.id];
          if (!pos) return null;
          const isSelected = selectedNodeId === action.id;
          
          return (
            <g key={action.id} className="cursor-pointer" onClick={() => onNodeClick(action.id)}>
              <circle
                cx={pos.x}
                cy={pos.y}
                r={isSelected ? 8 : 5}
                fill={pos.color}
                opacity={isSelected ? 1 : 0.7}
                className="transition-all duration-200"
              />
              {isSelected && (
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={12}
                  fill="none"
                  stroke={pos.color}
                  strokeWidth="2"
                  opacity="0.5"
                  className="animate-pulse"
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ============================================================================
// Keyboard Help Modal
// ============================================================================

function KeyboardHelpModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  if (!isOpen) return null;

  const shortcuts = [
    { key: 'Space', label: 'Play / Pause Narrative', icon: <Play size={14} /> },
    { key: '← / →', label: 'Traverse Timeline', icon: <ChevronRight size={14} /> },
    { key: 'Esc', label: 'Reset Selection / Clear', icon: <X size={14} /> },
    { key: '/', label: 'Focus Search', icon: <Search size={14} /> },
    { key: '?', label: 'Toggle Help', icon: <Keyboard size={14} /> },
  ];

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-xl shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="p-4 border-b border-slate-700 flex items-center justify-between bg-slate-800/50">
          <div className="flex items-center gap-2 text-white font-bold">
            <Keyboard size={18} className="text-purple-400" />
            <span>Keyboard Controls</span>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-slate-700 rounded">
            <X size={18} className="text-slate-400" />
          </button>
        </div>
        <div className="p-2">
          {shortcuts.map((s, idx) => (
            <div key={idx} className="flex items-center justify-between p-3 hover:bg-slate-800/50 rounded-lg">
              <div className="flex items-center gap-3 text-sm text-slate-300">
                <div className="p-1.5 bg-slate-800 rounded border border-slate-700">
                  {s.icon}
                </div>
                <span>{s.label}</span>
              </div>
              <div className="px-2 py-1 bg-slate-800 rounded text-xs font-bold font-mono text-slate-300">
                {s.key}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Main Narrative Lattice Weaver Component
// ============================================================================

export default function NarrativeLatticePage() {
  // Menu configuration
  const [menuConfig, setMenuConfig] = useState<MenuConfig>(DEFAULT_MENU_CONFIG);
  
  // Transform webhook events into universe actions for demo
  const [logs, setLogs] = useState<ContextLog[]>(INITIAL_LOGS);
  const [isConnected, setIsConnected] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<ContextLog | null>(null);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  
  const searchInputRef = useRef<HTMLInputElement>(null);
  const playbackIntervalRef = useRef<number | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const logCounter = useRef(INITIAL_LOGS.length);
  
  // Load menu config from localStorage on mount
  useEffect(() => {
    setMenuConfig(loadMenuConfig());
  }, []);

  // Connect to real-time stream
  useEffect(() => {
    const connectStream = () => {
      const eventSource = new EventSource('/api/live-story-monitor/stream');
      eventSourceRef.current = eventSource;

      eventSource.onopen = () => setIsConnected(true);
      eventSource.onmessage = (event) => {
        try {
          const log = JSON.parse(event.data) as ContextLog;
          
          // Filter system events if configured
          if (!menuConfig.showSystemEvents && log.source === 'SYSTEM') {
            return;
          }
          
          setLogs(prev => [log, ...prev.slice(0, MAX_LOGS - 1)]);
        } catch (e) {
          console.error('Failed to parse stream message:', e);
        }
      };
      eventSource.onerror = () => {
        setIsConnected(false);
        setTimeout(connectStream, RECONNECT_DELAY_MS);
      };
    };

    connectStream();
    return () => eventSourceRef.current?.close();
  }, [menuConfig.showSystemEvents]);

  // Transform logs into universe data
  const universeData = useMemo(() => {
    const engineer: UniverseAction[] = [];
    const ceremony: UniverseAction[] = [];
    const story: UniverseAction[] = [];

    logs.forEach((log, idx) => {
      const action: UniverseAction = {
        id: log.id,
        timestamp: log.timestamp,
        description: log.content,
        type: log.eventType || log.source.toLowerCase(),
        tags: log.metadata ? Object.keys(log.metadata) : [],
        universe: log.activeUniverse === 'ENGINEER' ? 'engineer' : 
                  log.activeUniverse === 'CEREMONY' ? 'ceremony' : 'story'
      };

      if (log.activeUniverse === 'ENGINEER') engineer.push(action);
      else if (log.activeUniverse === 'CEREMONY') ceremony.push(action);
      else story.push(action);
    });

    return {
      engineer: {
        universe: 'engineer' as const,
        resonanceScore: 0.85,
        actions: engineer,
        markers: ['code', 'architecture', 'technical'],
        summary: 'Technical precision and structural integrity. Code quality and system patterns.'
      },
      ceremony: {
        universe: 'ceremony' as const,
        resonanceScore: 0.72,
        actions: ceremony,
        markers: ['ritual', 'reflection', 'intention'],
        summary: 'Relational accountability and ceremonial practices. Honoring the work.'
      },
      story: {
        universe: 'story' as const,
        resonanceScore: 0.91,
        actions: story,
        markers: ['narrative', 'arc', 'emergence'],
        summary: 'Narrative arc and meaning-making. How the story unfolds across dimensions.'
      }
    };
  }, [logs]);

  // Generate echoes between actions
  const echoes = useMemo(() => {
    const result: Echo[] = [];
    const allActions = [...universeData.engineer.actions, ...universeData.ceremony.actions, ...universeData.story.actions];
    
    // Create temporal echoes for events close in time
    for (let i = 0; i < allActions.length; i++) {
      for (let j = i + 1; j < Math.min(i + 3, allActions.length); j++) {
        if (allActions[i].universe !== allActions[j].universe) {
          result.push({
            id: `echo-${i}-${j}`,
            sourceId: allActions[i].id,
            sourceUniverse: allActions[i].universe,
            targetId: allActions[j].id,
            targetUniverse: allActions[j].universe,
            resonance: 0.7 + Math.random() * 0.3,
            description: `${allActions[i].type} → ${allActions[j].type}`,
            echoType: 'temporal'
          });
        }
      }
    }
    return result.slice(0, MAX_ECHOES);
  }, [universeData]);

  // All actions flattened for timeline
  const timelineActions = useMemo(() => {
    return [
      ...universeData.engineer.actions,
      ...universeData.ceremony.actions,
      ...universeData.story.actions
    ].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }, [universeData]);

  // Playback logic
  useEffect(() => {
    if (isPlaying && timelineActions.length > 0) {
      playbackIntervalRef.current = window.setInterval(() => {
        setSelectedNodeId((prevId) => {
          const currentIndex = timelineActions.findIndex(a => a.id === prevId);
          const nextIndex = currentIndex + 1;
          if (nextIndex >= timelineActions.length) {
            setIsPlaying(false);
            return prevId;
          }
          return timelineActions[nextIndex].id;
        });
      }, PLAYBACK_INTERVAL_MS);
    } else {
      if (playbackIntervalRef.current) clearInterval(playbackIntervalRef.current);
    }
    return () => {
      if (playbackIntervalRef.current) clearInterval(playbackIntervalRef.current);
    };
  }, [isPlaying, timelineActions]);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isInput = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (isInput && e.key !== 'Escape') return;

      switch (e.key) {
        case 'ArrowRight':
          setIsPlaying(false);
          setSelectedNodeId((prev) => {
            if (!prev && timelineActions.length > 0) return timelineActions[0].id;
            const idx = timelineActions.findIndex(a => a.id === prev);
            return idx < timelineActions.length - 1 ? timelineActions[idx + 1].id : prev;
          });
          break;
        case 'ArrowLeft':
          setIsPlaying(false);
          setSelectedNodeId((prev) => {
            if (!prev) return null;
            const idx = timelineActions.findIndex(a => a.id === prev);
            return idx > 0 ? timelineActions[idx - 1].id : prev;
          });
          break;
        case ' ':
          // Only handle space if not in an input field
          if (!isInput) {
            e.preventDefault();
            setIsPlaying(p => !p);
          }
          break;
        case '/':
          e.preventDefault();
          searchInputRef.current?.focus();
          break;
        case '?':
          setIsHelpOpen(h => !h);
          break;
        case 'Escape':
          if (isHelpOpen) setIsHelpOpen(false);
          else if (isEventModalOpen) {
            setIsEventModalOpen(false);
            setSelectedEvent(null);
          }
          else if (searchQuery) {
            setSearchQuery('');
            searchInputRef.current?.blur();
          }
          else {
            setSelectedNodeId(null);
            setIsPlaying(false);
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [timelineActions, isHelpOpen, isEventModalOpen, searchQuery]);

  const handleActionClick = (id: string) => {
    setSelectedNodeId(id);
    // Find the corresponding log and open modal
    const log = logs.find(l => l.id === id);
    if (log) {
      setSelectedEvent(log);
      setIsEventModalOpen(true);
    }
  };

  const togglePlayback = () => setIsPlaying(p => !p);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col">
      {/* Header */}
      <header className="h-16 border-b border-slate-800 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-[1800px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <Sparkles className="text-pink-400" size={24} />
            <span className="font-bold text-lg tracking-tight hidden sm:block">Narrative Lattice Weaver</span>
            <div className="flex items-center gap-1.5 ml-2" title={isConnected ? 'Connected' : 'Connecting...'}>
              {isConnected ? <Wifi size={14} className="text-emerald-400" /> : <WifiOff size={14} className="text-slate-500 animate-pulse" />}
              <span className="flex h-2 w-2 relative">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${isConnected ? 'bg-emerald-400' : 'bg-yellow-400'} opacity-75`}></span>
                <span className={`relative inline-flex rounded-full h-2 w-2 ${isConnected ? 'bg-emerald-500' : 'bg-yellow-500'}`}></span>
              </span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2">
            {/* Search */}
            <div className="relative hidden md:block">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search... (/)"
                className="bg-slate-800 border border-slate-700 rounded-lg py-1.5 pl-9 pr-3 text-sm w-48 focus:outline-none focus:border-purple-500/50"
              />
            </div>

            {/* Playback Controls */}
            <div className="flex items-center gap-1 bg-slate-800 rounded-lg p-1">
              <button 
                onClick={() => {
                  setIsPlaying(false);
                  setSelectedNodeId(timelineActions.length > 0 ? timelineActions[0].id : null);
                }}
                className="p-2 hover:bg-slate-700 rounded transition-colors"
                title="Restart"
              >
                <SkipBack size={16} />
              </button>
              <button 
                onClick={togglePlayback}
                className="p-2 hover:bg-slate-700 rounded transition-colors"
                title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              >
                {isPlaying ? <Pause size={16} /> : <Play size={16} />}
              </button>
              <button 
                onClick={() => {
                  setIsPlaying(false);
                  setSelectedNodeId((prev) => {
                    const idx = timelineActions.findIndex(a => a.id === prev);
                    return idx < timelineActions.length - 1 ? timelineActions[idx + 1].id : prev;
                  });
                }}
                className="p-2 hover:bg-slate-700 rounded transition-colors"
                title="Next (→)"
              >
                <SkipForward size={16} />
              </button>
            </div>

            {/* Help */}
            <button
              onClick={() => setIsHelpOpen(true)}
              className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
              title="Keyboard shortcuts (?)"
            >
              <Keyboard size={18} className="text-slate-400" />
            </button>
            
            {/* Menu */}
            <div className="ml-2 border-l border-slate-700 pl-2">
              <AppMenu 
                config={menuConfig} 
                onConfigChange={setMenuConfig}
                currentPage="narrative-lattice"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6">
        <div className="max-w-[1800px] mx-auto space-y-6">
          {/* Universe Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4" style={{ minHeight: '400px' }}>
            <UniverseCard
              data={universeData.engineer}
              selectedNodeId={selectedNodeId}
              onActionClick={handleActionClick}
              echoes={echoes}
            />
            <UniverseCard
              data={universeData.ceremony}
              selectedNodeId={selectedNodeId}
              onActionClick={handleActionClick}
              echoes={echoes}
            />
            <UniverseCard
              data={universeData.story}
              selectedNodeId={selectedNodeId}
              onActionClick={handleActionClick}
              echoes={echoes}
            />
          </div>

          {/* Lattice Visualizer */}
          <div className="h-[250px]">
            <LatticeVisualizer
              actions={timelineActions}
              echoes={echoes}
              selectedNodeId={selectedNodeId}
              onNodeClick={handleActionClick}
            />
          </div>

          {/* Status Bar */}
          <div className="flex items-center justify-between text-xs text-slate-500 px-2">
            <div className="flex items-center gap-4">
              <span>{logs.length} events</span>
              <span>{echoes.length} echoes detected</span>
              <span>{isPlaying ? 'Playing...' : selectedNodeId ? `Selected: ${selectedNodeId.slice(0, 8)}...` : 'Ready'}</span>
            </div>
            <div className="flex items-center gap-2">
              <span>Press ? for keyboard shortcuts</span>
            </div>
          </div>
        </div>
      </main>

      {/* Modals */}
      <KeyboardHelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
      <EventDetailModal
        event={selectedEvent}
        isOpen={isEventModalOpen}
        onClose={() => {
          setIsEventModalOpen(false);
          setSelectedEvent(null);
        }}
      />
    </div>
  );
}
