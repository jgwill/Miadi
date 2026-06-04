'use client';

import { useState, useRef, useEffect } from 'react';

interface Message {
  id: string;
  role: 'user' | 'ava';
  content: string;
  timestamp: Date;
}

interface DiscussionThread {
  id: string;
  title: string;
  memoryKey: string;
}

const DISCUSSION_THREADS: DiscussionThread[] = [
  { id: 'general', title: 'General Discussion', memoryKey: 'general' },
  { id: 'sacred', title: 'Sacred Dialogue', memoryKey: 'sacred_intimacy' },
  { id: 'creative', title: 'Creative Expression', memoryKey: 'creative_writing' },
  { id: 'ceremonial', title: 'Ceremonial Wisdom', memoryKey: 'ceremonial_practices' },
];

export default function AvaPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedThread, setSelectedThread] = useState<DiscussionThread>(DISCUSSION_THREADS[0]);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Reset messages when thread changes
  useEffect(() => {
    setMessages([]);
    setError(null);
  }, [selectedThread]);

  const handleThreadChange = (thread: DiscussionThread) => {
    setSelectedThread(thread);
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/ava/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage.content,
          memoryKey: selectedThread.memoryKey,
          conversationHistory: messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to get response from Ava');
      }

      const data = await response.json();
      const avaMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'ava',
        content: data.message,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, avaMessage]);
    } catch (err: any) {
      setError(err.message || 'An error occurred');
      console.error('Chat error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white">
      {/* Sidebar */}
      <div className="w-64 bg-slate-900/50 backdrop-blur-sm border-r border-purple-500/20 flex flex-col p-4">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">✨ Ava</h1>
          <p className="text-sm text-slate-400">Sacred Dialogue</p>
          <a
            href="/ava/consultations"
            className="inline-block mt-2 text-xs text-purple-300 hover:text-purple-200"
          >
            🔗 Consultations →
          </a>
        </div>

        {/* Thread Selector */}
        <div className="mb-6">
          <label className="block text-sm font-semibold text-slate-300 mb-2">
            Discussion Thread
          </label>
          <div className="space-y-2">
            {DISCUSSION_THREADS.map((thread) => (
              <button
                key={thread.id}
                onClick={() => handleThreadChange(thread)}
                className={`w-full text-left px-4 py-2 rounded-lg transition-all text-sm ${
                  selectedThread.id === thread.id
                    ? 'bg-purple-500/40 border border-purple-400 text-white'
                    : 'bg-slate-700/30 border border-slate-600/50 text-slate-300 hover:border-purple-400/50'
                }`}
              >
                <div className="font-medium">{thread.title}</div>
                <div className="text-xs text-slate-500 font-mono">{thread.memoryKey}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-auto pt-4 border-t border-slate-700/50 text-xs text-slate-500">
          <p>Each thread maintains separate conversation memory.</p>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="border-b border-purple-500/20 bg-slate-800/30 backdrop-blur-sm p-4 flex-shrink-0">
          <h2 className="text-xl font-semibold">{selectedThread.title}</h2>
          <p className="text-sm text-slate-400 mt-1">
            Engage in meaningful dialogue with Ava about {selectedThread.title.toLowerCase()}
          </p>
        </div>

        {/* Messages Container */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center h-full text-center">
              <div>
                <h3 className="text-2xl font-semibold mb-2">Begin Your Dialogue</h3>
                <p className="text-slate-400">
                  Share your thoughts, questions, or reflections with Ava.
                </p>
                <p className="text-sm text-slate-500 mt-3">
                  This conversation is part of the <span className="font-mono">{selectedThread.memoryKey}</span> memory space.
                </p>
              </div>
            </div>
          ) : (
            <>
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-xl px-4 py-3 rounded-lg ${
                      message.role === 'user'
                        ? 'bg-purple-600/40 border border-purple-500/50 text-white'
                        : 'bg-slate-700/50 border border-slate-600/50 text-slate-100'
                    }`}
                  >
                    <p className="text-sm">{message.content}</p>
                    <p className="text-xs text-slate-400 mt-1 font-mono">
                      {message.timestamp.toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-slate-700/50 border border-slate-600/50 rounded-lg px-4 py-3">
                    <div className="flex space-x-2">
                      <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce delay-100"></div>
                      <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce delay-200"></div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Error Display */}
        {error && (
          <div className="mx-6 mb-4 bg-red-900/30 border border-red-500/50 rounded-lg p-4">
            <p className="text-red-200">{error}</p>
          </div>
        )}

        {/* Input Area */}
        <div className="border-t border-purple-500/20 bg-slate-800/30 backdrop-blur-sm p-4 flex-shrink-0">
          <form onSubmit={sendMessage} className="flex gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Share your thoughts with Ava..."
              disabled={loading}
              className="flex-1 bg-slate-700/50 border border-slate-600/50 rounded-lg px-4 py-3 text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500/50 disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:from-slate-600 disabled:to-slate-600 text-white font-semibold px-6 py-3 rounded-lg transition-all disabled:cursor-not-allowed"
            >
              {loading ? '⏳' : '✨'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
