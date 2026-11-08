"use client"

import React from 'react';
import { ContextLog } from '@/types/live-story-monitor';
import { 
  X, 
  GitBranch, 
  Activity, 
  MessageSquare, 
  GitPullRequest, 
  Link, 
  Radio,
  GitCommit,
  Terminal,
  Heart,
  Database,
  Clock,
  User,
  FileText,
  Hash,
  ExternalLink,
  Copy,
  Check
} from 'lucide-react';

interface EventDetailModalProps {
  event: ContextLog | null;
  isOpen: boolean;
  onClose: () => void;
}

export function EventDetailModal({ event, isOpen, onClose }: EventDetailModalProps) {
  const [copied, setCopied] = React.useState(false);
  
  if (!isOpen || !event) return null;
  
  // Build GitHub URL based on event type
  const getGitHubUrl = () => {
    if (!event.repository) return null;
    const baseUrl = `https://github.com/${event.repository}`;
    
    if (event.eventType === 'issue' || event.eventType === 'issue_comment') {
      if (event.metadata?.issueNumber) {
        return `${baseUrl}/issues/${event.metadata.issueNumber}`;
      }
    }
    if (event.eventType === 'pull_request') {
      if (event.metadata?.prNumber) {
        return `${baseUrl}/pull/${event.metadata.prNumber}`;
      }
    }
    if (event.eventType === 'push') {
      if (event.metadata?.branch) {
        return `${baseUrl}/tree/${event.metadata.branch}`;
      }
    }
    return baseUrl;
  };
  
  // Copy Redis key to clipboard
  const copyRedisKey = async () => {
    if (event.redisKey) {
      await navigator.clipboard.writeText(event.redisKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  
  const githubUrl = getGitHubUrl();

  // Get icon based on event type
  const getEventIcon = () => {
    if (event.source === 'GITHUB' && event.eventType) {
      switch (event.eventType) {
        case 'push': return <GitBranch size={24} className="text-green-400" />;
        case 'issue': return <Activity size={24} className="text-yellow-400" />;
        case 'issue_comment': return <MessageSquare size={24} className="text-blue-400" />;
        case 'pull_request': return <GitPullRequest size={24} className="text-purple-400" />;
        case 'sub_issues': return <Link size={24} className="text-pink-400" />;
        case 'ping': return <Radio size={24} className="text-cyan-400" />;
        default: return <GitCommit size={24} className="text-slate-400" />;
      }
    }
    switch (event.source) {
      case 'GITHUB': return <GitCommit size={24} className="text-slate-400" />;
      case 'LANGFUSE': return <Activity size={24} className="text-orange-400" />;
      case 'REFLECTION': return <Heart size={24} className="text-pink-400" />;
      default: return <Terminal size={24} className="text-emerald-400" />;
    }
  };

  // Get perspective color
  const getPerspectiveColor = () => {
    switch (event.activePerspective) {
      case 'ENGINEER': return 'border-cyan-500/50 bg-cyan-500/10';
      case 'CEREMONY': return 'border-purple-500/50 bg-purple-500/10';
      case 'STORY_ENGINE': return 'border-pink-500/50 bg-pink-500/10';
      default: return 'border-slate-500/50 bg-slate-500/10';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div 
        className={`w-full max-w-2xl mx-4 bg-slate-900 border rounded-xl shadow-2xl overflow-hidden ${getPerspectiveColor()}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-700/50 flex items-center justify-between bg-slate-800/50">
          <div className="flex items-center gap-3">
            {getEventIcon()}
            <div>
              <h2 className="text-lg font-bold text-white">Event Details</h2>
              <p className="text-sm text-slate-400">{event.source} • {event.eventType?.replace('_', ' ').toUpperCase() || 'Event'}</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <X size={20} className="text-slate-400" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
          {/* Message */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
              <FileText size={12} /> Message
            </label>
            <p className="text-slate-200 bg-slate-800/50 p-4 rounded-lg border border-slate-700/50 font-mono text-sm">
              {event.content}
            </p>
          </div>

          {/* Timestamp & Perspective */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                <Clock size={12} /> Timestamp
              </label>
              <p className="text-slate-300 font-mono">{event.timestamp}</p>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                <Hash size={12} /> Perspective
              </label>
              <p className="text-slate-300">{event.activePerspective}</p>
            </div>
          </div>

          {/* Repository */}
          {event.repository && (
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                <GitCommit size={12} /> Repository
              </label>
              <p className="text-slate-300 font-mono">{event.repository}</p>
            </div>
          )}

          {/* Redis Key */}
          {event.redisKey && (
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                <Database size={12} /> Redis Key
              </label>
              <code className="block text-slate-300 bg-slate-800/50 p-3 rounded-lg border border-slate-700/50 font-mono text-xs break-all">
                {event.redisKey}
              </code>
            </div>
          )}

          {/* Metadata */}
          {event.metadata && Object.keys(event.metadata).length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                <User size={12} /> Metadata
              </label>
              <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700/50 space-y-3">
                {event.metadata.branch && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-sm">Branch</span>
                    <span className="text-slate-200 font-mono text-sm">{event.metadata.branch}</span>
                  </div>
                )}
                {event.metadata.commits !== undefined && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-sm">Commits</span>
                    <span className="text-slate-200 font-mono text-sm">{event.metadata.commits}</span>
                  </div>
                )}
                {event.metadata.pusher && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-sm">Pusher</span>
                    <span className="text-slate-200 font-mono text-sm">{event.metadata.pusher}</span>
                  </div>
                )}
                {event.metadata.author && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-sm">Author</span>
                    <span className="text-slate-200 font-mono text-sm">{event.metadata.author}</span>
                  </div>
                )}
                {event.metadata.issueNumber !== undefined && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-sm">Issue #</span>
                    <span className="text-slate-200 font-mono text-sm">{event.metadata.issueNumber}</span>
                  </div>
                )}
                {event.metadata.issueTitle && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-sm">Issue Title</span>
                    <span 
                      className="text-slate-200 font-mono text-sm truncate max-w-[200px]"
                      title={event.metadata.issueTitle}
                    >
                      {event.metadata.issueTitle}
                    </span>
                  </div>
                )}
                {event.metadata.prNumber !== undefined && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-sm">PR #</span>
                    <span className="text-slate-200 font-mono text-sm">{event.metadata.prNumber}</span>
                  </div>
                )}
                {event.metadata.action && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-sm">Action</span>
                    <span className="text-slate-200 font-mono text-sm">{event.metadata.action}</span>
                  </div>
                )}
                {event.metadata.parentIssue !== undefined && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-sm">Parent Issue</span>
                    <span className="text-slate-200 font-mono text-sm">#{event.metadata.parentIssue}</span>
                  </div>
                )}
                {event.metadata.subIssue !== undefined && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-sm">Sub Issue</span>
                    <span className="text-slate-200 font-mono text-sm">#{event.metadata.subIssue}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Raw JSON */}
          <details className="space-y-2">
            <summary className="text-xs font-bold text-slate-500 uppercase tracking-widest cursor-pointer hover:text-slate-300 transition-colors">
              Raw Event Data
            </summary>
            <pre className="text-slate-300 bg-slate-800/50 p-4 rounded-lg border border-slate-700/50 font-mono text-xs overflow-x-auto">
              {JSON.stringify(event, null, 2)}
            </pre>
          </details>
        </div>

        {/* Footer with Action Buttons */}
        <div className="p-4 border-t border-slate-700/50 bg-slate-800/30 flex items-center justify-between gap-3">
          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            {/* Open in GitHub */}
            {githubUrl && (
              <a
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-medium transition-colors"
              >
                <ExternalLink size={14} />
                Open in GitHub
              </a>
            )}
            
            {/* Copy Redis Key */}
            {event.redisKey && (
              <button
                onClick={copyRedisKey}
                className="flex items-center gap-2 px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-medium transition-colors"
              >
                {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
                {copied ? 'Copied!' : 'Copy Key'}
              </button>
            )}
          </div>
          
          {/* Close Button */}
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
