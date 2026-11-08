"use client"

import React, { useState, useRef, useEffect } from 'react';
import { ContextLog, WebhookEventType } from '@/types/live-story-monitor';
import { 
  Terminal, 
  Activity, 
  GitCommit, 
  Heart, 
  Send, 
  Plus,
  GitBranch,
  MessageSquare,
  GitPullRequest,
  Link,
  Zap,
  Radio
} from 'lucide-react';

interface ContextStreamProps {
  logs: ContextLog[];
  onAddReflection: (text: string) => void;
  onEventClick?: (event: ContextLog) => void;
}

export function ContextStream({ logs, onAddReflection, onEventClick }: ContextStreamProps) {
  const [inputValue, setInputValue] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when logs change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputValue.trim()) {
      onAddReflection(inputValue);
      setInputValue('');
    }
  };

  // Get icon based on event type or source
  const getIcon = (log: ContextLog) => {
    // If it's a GitHub event with specific type
    if (log.source === 'GITHUB' && log.eventType) {
      switch (log.eventType) {
        case 'push': return <GitBranch size={14} />;
        case 'issue': return <Activity size={14} />;
        case 'issue_comment': return <MessageSquare size={14} />;
        case 'pull_request': return <GitPullRequest size={14} />;
        case 'sub_issues': return <Link size={14} />;
        case 'ping': return <Radio size={14} />;
        default: return <GitCommit size={14} />;
      }
    }
    
    // Fallback to source-based icon
    switch (log.source) {
      case 'GITHUB': return <GitCommit size={14} />;
      case 'LANGFUSE': return <Activity size={14} />;
      case 'REFLECTION': return <Heart size={14} />;
      default: return <Terminal size={14} />;
    }
  };

  // Get event type badge color
  const getEventTypeColor = (eventType?: WebhookEventType) => {
    switch (eventType) {
      case 'push': return 'bg-green-500/20 text-green-400 border-green-500/30';
      case 'issue': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
      case 'issue_comment': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      case 'pull_request': return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
      case 'sub_issues': return 'bg-pink-500/20 text-pink-400 border-pink-500/30';
      case 'ping': return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
      default: return 'bg-slate-700/50 text-slate-400 border-slate-600/30';
    }
  };

  const getColor = (perspective: string) => {
    switch (perspective) {
      case 'ENGINEER': return 'text-cyan-400 border-cyan-400/20';
      case 'CEREMONY': return 'text-purple-400 border-purple-400/20';
      case 'STORY_ENGINE': return 'text-pink-400 border-pink-400/20';
      default: return 'text-slate-400 border-slate-700';
    }
  };

  const getBorderColor = (perspective: string) => {
    switch (perspective) {
      case 'ENGINEER': return 'border-l-cyan-500/50 hover:border-l-cyan-400';
      case 'CEREMONY': return 'border-l-purple-500/50 hover:border-l-purple-400';
      case 'STORY_ENGINE': return 'border-l-pink-500/50 hover:border-l-pink-400';
      default: return 'border-l-slate-700 hover:border-l-slate-400';
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-950 rounded-xl border border-slate-800 overflow-hidden shadow-sm flex-1">
      {/* Header */}
      <div className="p-4 border-b border-slate-800 bg-slate-900/50 flex items-center justify-between shrink-0">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
          <Zap size={14} className="text-emerald-400" /> Webhook Stream
        </h3>
        <span className="flex h-2 w-2 relative" title="Live Connection">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
        </span>
      </div>
      
      {/* Log Feed */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-3 font-mono text-xs md:text-sm custom-scrollbar scroll-smooth"
      >
        {logs.map((log) => (
          <div 
            key={log.id} 
            className={`border-l-2 pl-3 py-1.5 hover:bg-slate-900/50 transition-colors group cursor-pointer ${getBorderColor(log.activePerspective)}`}
            onClick={() => onEventClick?.(log)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onEventClick?.(log)}
          >
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-slate-500 text-[10px]">{log.timestamp}</span>
              
              {/* Source badge */}
              <span className={`px-1.5 py-0.5 rounded-sm text-[9px] uppercase tracking-wide border flex items-center gap-1 ${getColor(log.activePerspective)}`}>
                {getIcon(log)}
                {log.source}
              </span>
              
              {/* Event type badge for GitHub events */}
              {log.source === 'GITHUB' && log.eventType && (
                <span className={`px-1.5 py-0.5 rounded-sm text-[9px] uppercase tracking-wide border ${getEventTypeColor(log.eventType)}`}>
                  {log.eventType.replace('_', ' ')}
                </span>
              )}
              
              {/* Repository badge */}
              {log.repository && log.repository.length > 0 && (
                <span className="text-[9px] text-slate-500 truncate max-w-[150px]" title={log.repository}>
                  {log.repository.split('/').pop() ?? log.repository}
                </span>
              )}
            </div>
            <p className="text-slate-300 leading-snug break-words opacity-90 group-hover:opacity-100 transition-opacity">
              {log.content}
            </p>
            
            {/* Show metadata if available */}
            {log.metadata && Object.keys(log.metadata).length > 0 && (
              <div className="flex gap-2 mt-1 flex-wrap">
                {log.metadata.branch && (
                  <span className="text-[9px] text-slate-500 bg-slate-800/50 px-1.5 py-0.5 rounded">
                    📂 {log.metadata.branch}
                  </span>
                )}
                {log.metadata.commits !== undefined && log.metadata.commits > 0 && (
                  <span className="text-[9px] text-slate-500 bg-slate-800/50 px-1.5 py-0.5 rounded">
                    📝 {log.metadata.commits} commit{log.metadata.commits !== 1 ? 's' : ''}
                  </span>
                )}
                {log.metadata.pusher && (
                  <span className="text-[9px] text-slate-500 bg-slate-800/50 px-1.5 py-0.5 rounded">
                    👤 {log.metadata.pusher}
                  </span>
                )}
                {log.metadata.author && (
                  <span className="text-[9px] text-slate-500 bg-slate-800/50 px-1.5 py-0.5 rounded">
                    👤 {log.metadata.author}
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
        {/* Faux terminal cursor */}
        <div className="flex items-center gap-2 opacity-50 ml-3 mt-4">
           <span className="text-emerald-500">➜</span>
           <div className="h-4 w-2 bg-slate-500 animate-pulse"></div>
        </div>
      </div>

      {/* Manual Input Area */}
      <div className="p-3 border-t border-slate-800 bg-slate-900/30 shrink-0">
        <form onSubmit={handleSubmit} className="relative group">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Ingest walking reflection..."
            className="w-full bg-slate-950 border border-slate-700 rounded-lg py-2.5 pl-3 pr-10 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20 transition-all font-mono"
          />
          <button 
            type="submit"
            disabled={!inputValue.trim()}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-purple-400 disabled:opacity-30 disabled:hover:text-slate-500 transition-colors"
          >
            {inputValue.trim() ? <Send size={14} /> : <Plus size={14} />}
          </button>
        </form>
      </div>
    </div>
  );
}
