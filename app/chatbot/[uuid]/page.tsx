'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import type { ChatbotConfig, FlowiseTheme } from '@/types/flowise-chatbot';

const FullPageChat = dynamic(
  () => import('flowise-embed-react').then((mod) => mod.FullPageChat),
  { ssr: false }
);

const DEFAULT_THEME: FlowiseTheme = {
  chatWindow: {
    showTitle: true,
    showAgentMessages: true,
    title: 'AI Assistant',
    welcomeMessage: 'Hello! How can I help you today?',
    backgroundColor: '#ffffff',
    height: '100%',
    width: '100%',
    fontSize: 16,
    clearChatOnReload: false,
    renderHTML: true,
    botMessage: {
      backgroundColor: '#f7f8ff',
      textColor: '#303235',
      showAvatar: true,
    },
    userMessage: {
      backgroundColor: '#3B81F6',
      textColor: '#ffffff',
      showAvatar: true,
    },
    textInput: {
      placeholder: 'Type your message...',
      backgroundColor: '#ffffff',
      textColor: '#303235',
      sendButtonColor: '#3B81F6',
      autoFocus: true,
    },
    footer: {
      textColor: '#303235',
      text: 'Powered by',
      company: 'Flowise',
      companyLink: 'https://flowiseai.com',
    },
  },
};

type LoadState = 'loading' | 'not_found' | 'ready' | 'error';

export default function ChatbotPage() {
  const params = useParams();
  const uuid = params?.uuid as string;

  const [state, setState] = useState<LoadState>('loading');
  const [chatbot, setChatbot] = useState<ChatbotConfig | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uuid) return;

    async function fetchChatbot() {
      try {
        const response = await fetch(`/api/chatbot/register?chatflowid=${uuid}`);
        const data = await response.json();

        if (!data.success || !data.chatbot) {
          setState('not_found');
          return;
        }

        setChatbot(data.chatbot);
        setState('ready');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load chatbot');
        setState('error');
      }
    }

    fetchChatbot();
  }, [uuid]);

  if (state === 'loading') {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading chatbot...</p>
        </div>
      </div>
    );
  }

  if (state === 'not_found') {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center max-w-md p-8">
          <div className="text-6xl mb-4">🤖</div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">Chatbot Not Found</h1>
          <p className="text-gray-600 mb-4">
            The chatbot with ID <code className="bg-gray-200 px-2 py-1 rounded text-sm">{uuid}</code> has not been registered.
          </p>
          <p className="text-sm text-gray-500">
            Register it via <code className="bg-gray-200 px-1 rounded">POST /api/chatbot/register</code>
          </p>
        </div>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center max-w-md p-8">
          <div className="text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-bold text-red-600 mb-2">Error</h1>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    );
  }

  if (!chatbot) return null;

  const theme = chatbot.theme || DEFAULT_THEME;

  // Merge with default title from namespace
  if (theme.chatWindow && !theme.chatWindow.title) {
    theme.chatWindow.title = chatbot.namespace;
  }

  // Use proxy endpoint to avoid CORS issues
  const proxyApiHost = typeof window !== 'undefined'
    ? `${window.location.origin}/api/chatbot/proxy/${chatbot.chatflowid}`
    : '/api/chatbot/proxy/' + chatbot.chatflowid;

  return (
    <div className="h-screen w-full">
      <FullPageChat
        chatflowid={chatbot.chatflowid}
        apiHost={proxyApiHost}
        chatflowConfig={chatbot.chatflowConfig || {}}
        observersConfig={chatbot.observersConfig || {}}
        theme={theme}
      />
    </div>
  );
}
