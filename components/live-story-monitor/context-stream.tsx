"use client"

import React, { useState, useRef, useEffect } from 'react';
import { ContextLog } from '@/types/live-story-monitor';
import { Terminal, Activity, GitCommit, Heart, Send, Plus } from 'lucide-react';

interface ContextStreamProps {
  logs: ContextLog[];
  onAddReflection: (text: string) => void;
}

export function ContextStream({ logs, onAddReflection }: ContextStreamProps) {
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

  const getIcon = (source: string) => {
    switch (source) {
      case 'GITHUB': return <GitCommit size={14} />;
      case 'LANGFUSE': return <Activity size={14} />;
      case 'REFLECTION': return <Heart size={14} />;
      default: return <Terminal size={14} />;
    }
  };

  const getColor = (universe: string) => {
    switch (universe) {
      case 'ENGINEER': return 'text-cyan-400 border-cyan-400/20';
      case 'CEREMONY': return 'text-purple-400 border-purple-400/20';
      case 'STORY_ENGINE': return 'text-pink-400 border-pink-400/20';
      default: return 'text-slate-400 border-slate-700';
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-950 rounded-xl border border-slate-800 overflow-hidden shadow-sm flex-1">
      {/* Header */}
      <div className="p-4 border-b border-slate-800 bg-slate-900/50 flex items-center justify-between shrink-0">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
          <Activity size={14} /> Ingestion Stream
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
          <div key={log.id} className="border-l-2 pl-3 py-1 hover:bg-slate-900/50 transition-colors group border-slate-700 hover:border-l-slate-400">
            <div className="flex items-center gap-2 mb-1 opacity-70 group-hover:opacity-100 transition-opacity">
              <span className="text-slate-500 text-[10px]">{log.timestamp}</span>
              <span className={`px-1.5 py-0.5 rounded-sm bg-slate-800 text-[9px] uppercase tracking-wide border ${getColor(log.activeUniverse)}`}>
                {log.source}
              </span>
            </div>
            <p className="text-slate-300 leading-snug break-words opacity-90">{log.content}</p>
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
