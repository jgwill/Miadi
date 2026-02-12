'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { ChatbotConfig } from '@/types/flowise-chatbot';

export default function ChatbotIndexPage() {
  const [chatbots, setChatbots] = useState<ChatbotConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchChatbots() {
      try {
        const response = await fetch('/api/chatbot/list');
        const data = await response.json();

        if (!data.success) {
          setError(data.error || 'Failed to fetch chatbots');
          return;
        }

        setChatbots(data.chatbots);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch chatbots');
      } finally {
        setLoading(false);
      }
    }

    fetchChatbots();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold text-gray-800 mb-8">🤖 Chatbot Registry</h1>
          <div className="animate-pulse space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-lg p-6 shadow-sm">
                <div className="h-6 bg-gray-200 rounded w-1/3 mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-2/3"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold text-gray-800 mb-8">🤖 Chatbot Registry</h1>
          <div className="bg-red-50 border border-red-200 rounded-lg p-6">
            <p className="text-red-600">Error: {error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">🤖 Chatbot Registry</h1>
        <p className="text-gray-600 mb-8">
          {chatbots.length} registered chatbot{chatbots.length !== 1 ? 's' : ''}
        </p>

        {chatbots.length === 0 ? (
          <div className="bg-white rounded-lg p-8 shadow-sm text-center">
            <div className="text-5xl mb-4">📝</div>
            <h2 className="text-xl font-semibold text-gray-800 mb-2">No chatbots registered</h2>
            <p className="text-gray-600 mb-4">
              Register a chatbot via the API to get started.
            </p>
            <code className="bg-gray-100 p-3 rounded block text-sm text-left overflow-x-auto">
              POST /api/chatbot/register<br />
              {`{"chatflowid": "...", "namespace": "My Chatbot"}`}
            </code>
          </div>
        ) : (
          <div className="space-y-4">
            {chatbots.map((chatbot) => (
              <Link
                key={chatbot.chatflowid}
                href={`/chatbot/${chatbot.chatflowid}`}
                className="block bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow border border-gray-100"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-semibold text-gray-800 mb-1">
                      {chatbot.namespace}
                    </h2>
                    <p className="text-sm text-gray-500 font-mono">
                      {chatbot.chatflowid}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      chatbot.type === 'agentflow'
                        ? 'bg-purple-100 text-purple-700'
                        : 'bg-blue-100 text-blue-700'
                    }`}>
                      {chatbot.type}
                    </span>
                    <span className="text-gray-400">→</span>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-4 text-xs text-gray-400">
                  <span>Host: {chatbot.apiHost}</span>
                  <span>Created: {new Date(chatbot.createdAt).toLocaleDateString()}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
