"use client";

import React, { useState } from 'react';
import AgentList from './components/AgentList';
import AgentCommunicationPanel from './components/AgentCommunicationPanel';
import NotificationArea from './components/NotificationArea';
import StoryDisplay from './components/StoryDisplay';
import AudioFeaturesPanel from './components/AudioFeaturesPanel'; // Import new panel
import { AgentId } from './types';
import { useAgents } from './contexts/AgentContext'; 

const App: React.FC = () => {
  const { agents } = useAgents();
  const [currentAgentId, setCurrentAgentId] = useState<AgentId>(agents.length > 0 ? agents[0].id : AgentId.MIA);
  const [selectedRecipientId, setSelectedRecipientId] = useState<AgentId | null>(null);
  const [activeTab, setActiveTab] = useState<'communication' | 'stories' | 'rituals'>('communication');


  const handleSelectAgentForChat = (agentId: AgentId | null) => {
    setSelectedRecipientId(agentId);
    if (agentId) setActiveTab('communication'); 
  };
  
  const handleSelectCurrentUser = (agentId: AgentId) => {
    setCurrentAgentId(agentId);
    if (selectedRecipientId === agentId) {
        setSelectedRecipientId(null);
    }
  }

  const tabDisplayNames: Record<typeof activeTab, string> = {
    communication: 'Communication',
    stories: 'Stories',
    rituals: 'Rituals & Audio'
  };


  return (
    <div className="flex flex-col min-h-screen antialiased bg-gradient-to-b from-gray-50 to-indigo-100 dark:from-neutral-900 dark:to-neutral-950 text-neutral-800 dark:text-neutral-200">
      <header className="p-4 bg-white dark:bg-gray-800 shadow-md">
        <h1 className="text-2xl font-bold text-primary-600 dark:text-primary-400 text-center">Agent Communication System</h1>
        <div className="mt-2 text-center text-sm text-neutral-400">
            Acting as:
            <select 
                value={currentAgentId} 
                onChange={(e) => handleSelectCurrentUser(e.target.value as AgentId)}
                className="ml-2 bg-neutral-700 text-primary-300 p-1 rounded border border-neutral-600 focus:ring-primary-500 focus:border-primary-500"
                aria-label="Select current acting agent"
            >
                {agents.map(agent => (
                    <option key={agent.id} value={agent.id}>{agent.name}</option>
                ))}
            </select>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-1/3 min-w-[380px] max-w-[450px] bg-white dark:bg-gray-800 border-r border-gray-300 dark:border-gray-700 overflow-y-auto p-4 scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-neutral-800">
          <AgentList 
            selectedAgentId={selectedRecipientId}
            onSelectAgent={handleSelectAgentForChat} 
          />
        </aside>

        <main className="flex-1 flex flex-col p-4 overflow-hidden">
          <div className="mb-4 border-b border-gray-300 dark:border-gray-700">
            <nav className="flex space-x-1" role="tablist">
              {(Object.keys(tabDisplayNames) as Array<typeof activeTab>).map((tabName) => (
                <button
                  key={tabName}
                  onClick={() => setActiveTab(tabName)}
                  role="tab"
                  aria-selected={activeTab === tabName}
                  aria-controls={`${tabName}-panel`}
                  className={`px-4 py-2 text-sm font-medium rounded-t-lg focus:outline-none focus:ring-2 focus:ring-primary-500
                    ${activeTab === tabName
                      ? 'bg-gray-200 dark:bg-gray-800 text-primary-700 dark:text-primary-400 border-gray-300 dark:border-gray-700 border-t border-l border-r'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-primary-600 dark:hover:text-primary-300 hover:bg-gray-100 dark:hover:bg-neutral-700'}`}
                >
                  {tabDisplayNames[tabName]}
                </button>
              ))}
            </nav>
          </div>
          
          <div className="flex-1 overflow-hidden">
            {activeTab === 'communication' && (
              <div id="communication-panel" role="tabpanel" className="h-full">
                   <AgentCommunicationPanel 
                      currentAgentId={currentAgentId} 
                      selectedRecipientId={selectedRecipientId}
                  />
              </div>
            )}
            {activeTab === 'stories' && (
              <div id="stories-panel" role="tabpanel" className="h-full overflow-y-auto scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-neutral-800">
                  <StoryDisplay />
              </div>
            )}
            {activeTab === 'rituals' && (
              <div id="rituals-panel" role="tabpanel" className="h-full overflow-y-auto scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-neutral-800 p-1">
                  <AudioFeaturesPanel />
              </div>
            )}
          </div>
        </main>
      </div>
      <NotificationArea />
    </div>
  );
};

export default App;