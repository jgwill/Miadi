"use client"

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  StoryScene, 
  ContextLog, 
  PerspectiveType, 
  ToastMessage,
  normalizeContextLog,
  normalizeStoryScene
} from '@/types/live-story-monitor';
import { SCENE_VARIATIONS, INITIAL_LOGS, STREAM_MESSAGES } from '@/types/live-story-monitor-data';
import { ContextStream } from '@/components/live-story-monitor/context-stream';
import { NarrativeMirror } from '@/components/live-story-monitor/narrative-mirror';
import { EventDetailModal } from '@/components/live-story-monitor/event-detail-modal';
import { AppMenu, loadMenuConfig, DEFAULT_MENU_CONFIG, type MenuConfig } from '@/components/menu-system';
import { 
  Activity, 
  Code2, 
  Feather, 
  Sparkles, 
  BookOpen,
  CheckCircle,
  Info,
  Wifi,
  WifiOff
} from 'lucide-react';

// Theme mapping
const getTheme = (perspective: PerspectiveType) => {
  switch (perspective) {
    case 'ENGINEER': return { color: 'cyan' as const, icon: Code2, label: 'Engineer' };
    case 'CEREMONY': return { color: 'purple' as const, icon: Feather, label: 'Ceremony' };
    case 'STORY_ENGINE': return { color: 'pink' as const, icon: Sparkles, label: 'Weaver' };
  }
};

export function LiveStoryMonitor() {
  // Menu configuration
  const [menuConfig, setMenuConfig] = useState<MenuConfig>(DEFAULT_MENU_CONFIG);
  
  // Core State
  const [activePerspective, setActivePerspective] = useState<PerspectiveType>('ENGINEER');
  const [currentScene, setCurrentScene] = useState<StoryScene>(SCENE_VARIATIONS['ENGINEER'][0]);
  const [lastArchivedSceneId, setLastArchivedSceneId] = useState<string | null>(null);
  const [logs, setLogs] = useState<ContextLog[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isBooting, setIsBooting] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [historicalLoaded, setHistoricalLoaded] = useState(false);
  
  // Event detail modal state
  const [selectedEvent, setSelectedEvent] = useState<ContextLog | null>(null);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);

  // Refs
  const logCounter = useRef(0);
  const eventSourceRef = useRef<EventSource | null>(null);

  const theme = getTheme(activePerspective);
  
  // Load menu config from localStorage on mount
  useEffect(() => {
    setMenuConfig(loadMenuConfig());
  }, []);

  // Boot sequence
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsBooting(false);
      addToast('System Online', 'Narrative lattice initialized', 'success');
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  // Load historical events first, then start streaming
  useEffect(() => {
    if (isBooting || historicalLoaded) return;
    
    // If in replay mode, use INITIAL_LOGS as starting point
    if (menuConfig.replayMode) {
      setLogs(INITIAL_LOGS);
      setHistoricalLoaded(true);
      logCounter.current = INITIAL_LOGS.length;
      return;
    }
    
    // Otherwise, start with empty logs - the stream will populate them
    setLogs([]);
    setHistoricalLoaded(true);
  }, [isBooting, historicalLoaded, menuConfig.replayMode]);

  // Real-time SSE stream connection
  useEffect(() => {
    if (isBooting || !historicalLoaded) return;

    const connectStream = () => {
      const eventSource = new EventSource('/api/live-story-monitor/stream');
      eventSourceRef.current = eventSource;

      eventSource.onopen = () => {
        setIsConnected(true);
      };

      eventSource.onmessage = (event) => {
        try {
          // Entries sent before jgwill/Miadi#676 carry activePerspective; read both.
          const log = normalizeContextLog(JSON.parse(event.data));
          
          // Filter system events if configured
          if (!menuConfig.showSystemEvents && log.source === 'SYSTEM') {
            return;
          }
          
          setLogs(prev => [log, ...prev.slice(0, 49)]);
        } catch (e) {
          console.error('Failed to parse stream message:', e);
        }
      };

      eventSource.onerror = () => {
        setIsConnected(false);
        // Attempt reconnection after 5 seconds
        setTimeout(connectStream, 5000);
      };
    };

    connectStream();

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, [isBooting, historicalLoaded, menuConfig.showSystemEvents]);

  // Replay mode simulation (only when replay mode is enabled)
  useEffect(() => {
    if (!menuConfig.replayMode || isBooting || !historicalLoaded) return;

    const interval = setInterval(() => {
      if (Math.random() > 0.7) {
        const randomMsg = STREAM_MESSAGES[Math.floor(Math.random() * STREAM_MESSAGES.length)];
        const newLog: ContextLog = {
          id: `stream-${logCounter.current++}`,
          timestamp: new Date().toLocaleTimeString('en-US', { 
            hour: 'numeric', 
            minute: '2-digit',
            hour12: true 
          }),
          source: randomMsg.source,
          content: randomMsg.content,
          activePerspective: randomMsg.perspectiveType,
          eventType: randomMsg.eventType,
          repository: randomMsg.repository,
          metadata: randomMsg.metadata
        };
        
        // Filter system events if configured
        if (!menuConfig.showSystemEvents && newLog.source === 'SYSTEM') {
          return;
        }
        
        setLogs(prev => [newLog, ...prev.slice(0, 49)]);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [menuConfig.replayMode, menuConfig.showSystemEvents, isBooting, historicalLoaded]);

  // Toast management
  const addToast = (title: string, description: string, type: 'success' | 'info') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, title, description, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // Scene selection logic
  const selectNextScene = (perspective: PerspectiveType): StoryScene => {
    const variations = SCENE_VARIATIONS[perspective];
    let candidates = variations.filter(s => 
      s.id !== currentScene.id && s.id !== lastArchivedSceneId
    );
    if (candidates.length === 0) {
      candidates = variations.filter(s => s.id !== currentScene.id);
    }
    if (candidates.length === 0) {
      candidates = variations;
    }
    return candidates[Math.floor(Math.random() * candidates.length)];
  };

  // Handlers
  const handleTabChange = (perspective: PerspectiveType) => {
    if (perspective === activePerspective) return;
    setActivePerspective(perspective);
    setIsGenerating(true);
    
    setTimeout(() => {
      setCurrentScene(selectNextScene(perspective));
      setIsGenerating(false);
      
      const newLog: ContextLog = {
        id: `system-${logCounter.current++}`,
        timestamp: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
        source: 'SYSTEM',
        content: `Perspective shifted to ${perspective}. Recalibrating...`,
        activePerspective: perspective
      };
      setLogs(prev => [newLog, ...prev.slice(0, 49)]);
    }, 800);
  };

  const handleRefresh = async () => {
    setIsGenerating(true);
    
    try {
      // Call real scene generation API
      const response = await fetch('/api/live-story-monitor/scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          perspective: activePerspective,
          context: logs.slice(0, 5),
          previousSceneId: currentScene.id
        })
      });
      
      const data = await response.json();
      
      if (data.success && data.scene) {
        setCurrentScene(normalizeStoryScene(data.scene));
        addToast('Scene Remixed', 'New narrative woven from context', 'success');
      } else {
        // Fallback to local selection
        setCurrentScene(selectNextScene(activePerspective));
        addToast('Scene Generated', 'Using local narrative cache', 'info');
      }
    } catch (error) {
      console.error('Scene generation failed:', error);
      setCurrentScene(selectNextScene(activePerspective));
      addToast('Fallback Scene', 'Using cached narrative', 'info');
    }
    
    setIsGenerating(false);
    
    const newLog: ContextLog = {
      id: `lf-${logCounter.current++}`,
      timestamp: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
      source: 'LANGFUSE',
      content: `Trace: Scene regeneration complete. Tension: ${currentScene.tensionLevel}%`,
      activePerspective: activePerspective
    };
    setLogs(prev => [newLog, ...prev.slice(0, 49)]);
  };

  const handleManualReflection = (text: string) => {
    const newLog: ContextLog = {
      id: `reflect-${logCounter.current++}`,
      timestamp: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
      source: 'REFLECTION',
      content: text,
      activePerspective: activePerspective
    };
    setLogs(prev => [newLog, ...prev.slice(0, 49)]);
    addToast('Context Ingested', 'Walking reflection captured', 'success');
  };

  const handleArchive = async () => {
    try {
      const response = await fetch('/api/live-story-monitor/archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scene: currentScene,
          reflection: null // Could add reflection input later
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        setLastArchivedSceneId(currentScene.id);
        addToast('Scene Archived', `Saved to Walkmemory™: ${data.spiralKey?.slice(-20) || 'memory spiral'}`, 'success');
      } else {
        addToast('Archive Failed', data.error || 'Could not save to memory spiral', 'info');
      }
    } catch (error) {
      console.error('Archive failed:', error);
      // Still mark as archived locally
      setLastArchivedSceneId(currentScene.id);
      addToast('Local Archive', 'Saved to local cache', 'info');
    }
    
    const newLog: ContextLog = {
      id: `system-${logCounter.current++}`,
      timestamp: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
      source: 'SYSTEM',
      content: `Scene archived: "${currentScene.title}" → Memory Spiral`,
      activePerspective: activePerspective
    };
    setLogs(prev => [newLog, ...prev.slice(0, 49)]);
  };

  // Boot sequence render
  if (isBooting) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-6 p-4">
        <Activity size={48} className="text-emerald-500 animate-pulse" />
        <div className="space-y-2 text-center">
          <div className="text-lg text-slate-200 font-bold tracking-widest uppercase">
            Initializing Narrative Lattice
          </div>
          <div className="text-xs text-slate-500 animate-pulse">Connecting to redis stream... [OK]</div>
          <div className="text-xs text-slate-500 animate-pulse delay-300">Calibrating tension sensors... [OK]</div>
          <div className="text-xs text-slate-500 animate-pulse delay-500">Loading archetype definitions... [OK]</div>
        </div>
        <div className="w-64 h-1 bg-slate-800 rounded-full overflow-hidden">
          <div className="h-full bg-emerald-500 animate-pulse" style={{ width: '80%' }}></div>
        </div>
      </div>
    );
  }

  // Main render
  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col">
      {/* Header */}
      <header className="h-16 border-b border-slate-800 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-[1600px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <BookOpen className="text-emerald-400" size={24} />
            <span className="font-bold text-lg tracking-tight hidden sm:block">Live Story Monitor</span>
            {/* Connection status indicator */}
            <div className="flex items-center gap-1.5 ml-2" title={isConnected ? 'Connected to webhook stream' : 'Connecting...'}>
              {isConnected ? (
                <Wifi size={14} className="text-emerald-400" />
              ) : (
                <WifiOff size={14} className="text-slate-500 animate-pulse" />
              )}
              <span className="flex h-2 w-2 relative">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${isConnected ? 'bg-emerald-400' : 'bg-yellow-400'} opacity-75`}></span>
                <span className={`relative inline-flex rounded-full h-2 w-2 ${isConnected ? 'bg-emerald-500' : 'bg-yellow-500'}`}></span>
              </span>
            </div>
          </div>

          {/* Perspective Tabs */}
          <nav className="flex items-center gap-1">
            {(['ENGINEER', 'CEREMONY', 'STORY_ENGINE'] as PerspectiveType[]).map(perspective => {
              const t = getTheme(perspective);
              const isActive = activePerspective === perspective;
              const Icon = t.icon;
              
              return (
                <button
                  key={perspective}
                  onClick={() => handleTabChange(perspective)}
                  className={`px-3 py-2 rounded-lg font-medium text-sm transition-all flex items-center gap-2 ${
                    isActive 
                      ? `bg-${t.color}-500/20 text-${t.color}-300` 
                      : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/50'
                  }`}
                  style={isActive ? {
                    backgroundColor: t.color === 'cyan' ? 'rgba(6, 182, 212, 0.2)' : 
                                     t.color === 'purple' ? 'rgba(168, 85, 247, 0.2)' :
                                     'rgba(236, 72, 153, 0.2)',
                    color: t.color === 'cyan' ? 'rgb(103, 232, 249)' :
                           t.color === 'purple' ? 'rgb(216, 180, 254)' :
                           'rgb(249, 168, 212)'
                  } : {}}
                >
                  <Icon size={16} />
                  <span className="hidden md:inline">{t.label}</span>
                </button>
              );
            })}
            
            {/* Menu */}
            <div className="ml-2 border-l border-slate-700 pl-2">
              <AppMenu 
                config={menuConfig} 
                onConfigChange={setMenuConfig}
                currentPage="live-story-monitor"
              />
            </div>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6">
        <div className="max-w-[1600px] mx-auto h-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full" style={{ minHeight: 'calc(100vh - 8rem)' }}>
            {/* Left Column - Context Stream */}
            <div className="lg:col-span-3 flex flex-col gap-4">
              <ContextStream 
                logs={logs} 
                onAddReflection={handleManualReflection}
                onEventClick={(event) => {
                  setSelectedEvent(event);
                  setIsEventModalOpen(true);
                }}
              />
              
              {/* Mini Status */}
              <div className="bg-slate-900/50 rounded-lg border border-slate-800 p-4 hidden lg:block">
                <div className="text-xs text-slate-500 uppercase tracking-widest mb-2">Active Context</div>
                <div className="text-sm text-slate-300">{logs.length} events ingested</div>
                <div className="text-xs text-slate-500 mt-1">Perspective: {activePerspective}</div>
              </div>
            </div>

            {/* Right Column - Narrative Mirror */}
            <div className="lg:col-span-9">
              <NarrativeMirror 
                scene={currentScene} 
                isGenerating={isGenerating} 
                onRefresh={handleRefresh}
                onArchive={handleArchive}
                colorClass={theme.color}
              />
            </div>
          </div>
        </div>
      </main>

      {/* Event Detail Modal */}
      <EventDetailModal
        event={selectedEvent}
        isOpen={isEventModalOpen}
        onClose={() => {
          setIsEventModalOpen(false);
          setSelectedEvent(null);
        }}
      />

      {/* Toast Container */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map(toast => (
          <div 
            key={toast.id}
            className="bg-slate-800 border border-slate-700 rounded-lg p-4 shadow-xl flex items-start gap-3 animate-in slide-in-from-bottom-2 duration-300 max-w-sm"
          >
            {toast.type === 'success' ? (
              <CheckCircle className="text-emerald-400 shrink-0" size={20} />
            ) : (
              <Info className="text-blue-400 shrink-0" size={20} />
            )}
            <div>
              <div className="font-medium text-slate-200">{toast.title}</div>
              <div className="text-sm text-slate-400">{toast.description}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
