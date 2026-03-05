"use client"

import React, { useState, useEffect, useRef } from 'react';
import { 
  Menu,
  X,
  Settings,
  Eye,
  Play,
  Pause,
  LayoutGrid,
  Sparkles,
  Activity,
  ChevronRight,
  ExternalLink,
  RefreshCw
} from 'lucide-react';
import Link from 'next/link';

export interface MenuConfig {
  /** Whether replay mode is enabled */
  replayMode: boolean;
  /** Whether to show system events */
  showSystemEvents: boolean;
  /** Auto-refresh interval in seconds (0 = disabled) */
  autoRefreshInterval: number;
}

interface AppMenuProps {
  /** Current menu configuration */
  config: MenuConfig;
  /** Callback when config changes */
  onConfigChange: (config: MenuConfig) => void;
  /** Current page for highlighting */
  currentPage?: 'live-story-monitor' | 'narrative-lattice' | 'other';
}

const STORAGE_KEY = 'miadi_menu_config';

// Default configuration
export const DEFAULT_MENU_CONFIG: MenuConfig = {
  replayMode: false,
  showSystemEvents: true,
  autoRefreshInterval: 0,
};

// Load config from localStorage
export function loadMenuConfig(): MenuConfig {
  if (typeof window === 'undefined') return DEFAULT_MENU_CONFIG;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? { ...DEFAULT_MENU_CONFIG, ...JSON.parse(saved) } : DEFAULT_MENU_CONFIG;
  } catch {
    return DEFAULT_MENU_CONFIG;
  }
}

// Save config to localStorage
export function saveMenuConfig(config: MenuConfig): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export function AppMenu({ config, onConfigChange, currentPage }: AppMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
      // Cmd/Ctrl + M to toggle menu
      if ((e.metaKey || e.ctrlKey) && e.key === 'm') {
        e.preventDefault();
        setIsOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const updateConfig = (updates: Partial<MenuConfig>) => {
    const newConfig = { ...config, ...updates };
    onConfigChange(newConfig);
    saveMenuConfig(newConfig);
  };

  return (
    <div ref={menuRef} className="relative z-50">
      {/* Menu Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 hover:bg-slate-800 rounded-lg transition-colors group"
        title="Menu (⌘M)"
      >
        {isOpen ? (
          <X size={20} className="text-slate-400 group-hover:text-white transition-colors" />
        ) : (
          <Menu size={20} className="text-slate-400 group-hover:text-white transition-colors" />
        )}
      </button>

      {/* Menu Panel */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-72 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
          {/* Navigation Section */}
          <div className="p-2 border-b border-slate-800">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-widest px-3 py-2">
              Navigation
            </div>
            <Link 
              href="/live-story-monitor"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                currentPage === 'live-story-monitor' 
                  ? 'bg-cyan-500/20 text-cyan-400' 
                  : 'hover:bg-slate-800 text-slate-300'
              }`}
              onClick={() => setIsOpen(false)}
            >
              <Activity size={16} />
              <span className="flex-1">Live Story Monitor</span>
              {currentPage === 'live-story-monitor' && (
                <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
              )}
            </Link>
            <Link 
              href="/narrative-lattice"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                currentPage === 'narrative-lattice' 
                  ? 'bg-pink-500/20 text-pink-400' 
                  : 'hover:bg-slate-800 text-slate-300'
              }`}
              onClick={() => setIsOpen(false)}
            >
              <Sparkles size={16} />
              <span className="flex-1">Narrative Lattice Weaver</span>
              {currentPage === 'narrative-lattice' && (
                <span className="w-2 h-2 rounded-full bg-pink-400"></span>
              )}
            </Link>
          </div>

          {/* Settings Section */}
          <div className="p-2 border-b border-slate-800">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-widest px-3 py-2">
              Stream Settings
            </div>
            
            {/* Replay Mode Toggle */}
            <button
              onClick={() => updateConfig({ replayMode: !config.replayMode })}
              className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-slate-800 rounded-lg transition-colors"
            >
              {config.replayMode ? (
                <Play size={16} className="text-green-400" />
              ) : (
                <Pause size={16} className="text-slate-400" />
              )}
              <span className="flex-1 text-left text-slate-300">Replay Mode</span>
              <span className={`text-xs px-2 py-0.5 rounded-full ${
                config.replayMode 
                  ? 'bg-green-500/20 text-green-400' 
                  : 'bg-slate-700 text-slate-400'
              }`}>
                {config.replayMode ? 'ON' : 'OFF'}
              </span>
            </button>

            {/* Show System Events Toggle */}
            <button
              onClick={() => updateConfig({ showSystemEvents: !config.showSystemEvents })}
              className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-slate-800 rounded-lg transition-colors"
            >
              <Eye size={16} className={config.showSystemEvents ? 'text-blue-400' : 'text-slate-400'} />
              <span className="flex-1 text-left text-slate-300">System Events</span>
              <span className={`text-xs px-2 py-0.5 rounded-full ${
                config.showSystemEvents 
                  ? 'bg-blue-500/20 text-blue-400' 
                  : 'bg-slate-700 text-slate-400'
              }`}>
                {config.showSystemEvents ? 'SHOW' : 'HIDE'}
              </span>
            </button>

            {/* Auto Refresh */}
            <div className="flex items-center gap-3 px-3 py-2.5">
              <RefreshCw size={16} className={config.autoRefreshInterval > 0 ? 'text-purple-400' : 'text-slate-400'} />
              <span className="flex-1 text-slate-300">Auto Refresh</span>
              <select
                value={config.autoRefreshInterval}
                onChange={(e) => updateConfig({ autoRefreshInterval: Number(e.target.value) })}
                className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-300 focus:outline-none focus:border-purple-500"
              >
                <option value={0}>Off</option>
                <option value={5}>5s</option>
                <option value={10}>10s</option>
                <option value={30}>30s</option>
                <option value={60}>60s</option>
              </select>
            </div>
          </div>

          {/* Footer */}
          <div className="p-3 bg-slate-800/50">
            <p className="text-xs text-slate-500 text-center">
              Press <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-slate-300">⌘M</kbd> to toggle menu
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default AppMenu;
