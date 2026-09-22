"use client"

import React from 'react';
import { StoryScene, THEME_STYLES } from '@/types/live-story-monitor';
import { RefreshCw, Sparkles, Send, Archive, Download } from 'lucide-react';

interface NarrativeMirrorProps {
  scene: StoryScene;
  isGenerating: boolean;
  onRefresh: () => void;
  onArchive: () => void;
  colorClass: string;
}

export function NarrativeMirror({ 
  scene, 
  isGenerating, 
  onRefresh,
  onArchive,
  colorClass
}: NarrativeMirrorProps) {
  const styles = THEME_STYLES[colorClass] || THEME_STYLES.cyan;

  const handleExport = () => {
    const jsonString = JSON.stringify(scene, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `story-scene-${scene.id}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-slate-800/40 backdrop-blur-md rounded-2xl border border-slate-700/50 shadow-xl overflow-hidden flex flex-col h-full relative group">
      {/* Background Decorator */}
      <div className={`absolute top-0 left-0 w-full h-1 opacity-50 ${styles.barColor}`}></div>
      <div className={`absolute -top-20 -right-20 w-64 h-64 blur-3xl rounded-full pointer-events-none transition-all duration-1000 ${styles.glowColor}`}></div>

      {/* Header */}
      <div className="p-6 flex justify-between items-start border-b border-slate-700/50 relative z-10">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className={`px-2 py-0.5 rounded text-xs font-bold tracking-wider uppercase border transition-colors duration-300 ${styles.accentBg} ${styles.accentText} ${styles.accentBorder}`}>
              {scene.perspectiveType}
            </span>
            <span className="text-slate-500 text-xs tracking-widest font-mono uppercase">
              Archetype: {scene.archetype}
            </span>
          </div>
          <h2 className="text-2xl font-serif text-white font-medium">
            {scene.title}
          </h2>
        </div>
        
        <div className="flex items-center gap-2">
           <button 
            onClick={handleExport}
            className={`p-2 rounded-full transition-colors text-slate-400 hover:text-white ${styles.buttonHover}`}
            title="Export JSON"
          >
            <Download size={20} />
          </button>
           <button 
            onClick={onArchive}
            className={`p-2 rounded-full transition-colors text-slate-400 hover:text-white ${styles.buttonHover}`}
            title="Archive to Walkmemory™"
          >
            <Archive size={20} />
          </button>
          <button 
            onClick={onRefresh}
            disabled={isGenerating}
            className={`p-2 rounded-full hover:bg-slate-700/50 transition-colors ${isGenerating ? 'animate-spin text-slate-500' : 'text-slate-400 hover:text-white'}`}
            title="Remix Narrative"
          >
            <RefreshCw size={20} />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-8 flex-grow flex flex-col justify-center relative z-10">
        {isGenerating ? (
           <div className="absolute inset-0 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm z-20 rounded-lg">
             <div className="flex flex-col items-center gap-4">
               <Sparkles className={`${styles.iconColor} animate-pulse`} size={48} />
               <p className="text-slate-300 font-mono text-sm animate-pulse">Weaving narrative lattice...</p>
             </div>
           </div>
        ) : null}
        
        <div className={`prose prose-invert max-w-none transition-opacity duration-500 ${isGenerating ? 'opacity-30' : 'opacity-100'}`}>
          <p className="text-lg md:text-xl font-serif leading-relaxed text-slate-200">
            {scene.narrativeText}
          </p>
        </div>

        {/* Tension Meter */}
        <div className="mt-8">
           <div className="flex justify-between text-xs text-slate-500 mb-1 uppercase tracking-wider font-mono">
             <span>Narrative Tension</span>
             <span>{scene.tensionLevel}%</span>
           </div>
           <div className="h-1 bg-slate-700 rounded-full overflow-hidden">
             <div 
               className={`h-full transition-all duration-1000 ease-out ${styles.barColor}`} 
               style={{ width: `${scene.tensionLevel}%` }}
             ></div>
           </div>
        </div>
      </div>

      {/* Reflection Footer */}
      <div className="bg-slate-900/30 p-6 border-t border-slate-700/50 relative z-10">
        <h3 className={`text-sm font-bold uppercase tracking-widest mb-3 flex items-center gap-2 ${styles.iconColor}`}>
          <Send size={14} /> Reflection Seeds
        </h3>
        <div className="grid md:grid-cols-2 gap-4">
          {scene.reflections.map((ref, idx) => (
            <div key={idx} className="bg-slate-800/50 border border-slate-700/50 p-3 rounded-lg hover:border-slate-500 hover:bg-slate-800 transition-all cursor-pointer group/card">
              <p className="text-sm text-slate-300 italic group-hover/card:text-white transition-colors">&ldquo;{ref}&rdquo;</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
