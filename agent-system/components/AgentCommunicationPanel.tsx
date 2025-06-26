"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { AgentId, MessageType, ExpressiveMetadata, Agent } from '../types';
import { useMessages } from '../contexts/MessageContext';
import { useAgents } from '../contexts/AgentContext';
import ConversationView from './ConversationView';
import MessageInput from './MessageInput';
import { BROADCAST_CHANNEL_ID } from '../constants';

interface AgentCommunicationPanelProps {
  currentAgentId: AgentId; // The agent sending messages (user's perspective)
  selectedRecipientId: AgentId | null; // For direct messages
}

const AgentCommunicationPanel: React.FC<AgentCommunicationPanelProps> = ({ currentAgentId, selectedRecipientId }) => {
  const { sendMessage, broadcastMessage, getConversation, getConversationKey } = useMessages();
  const { getAgentById } = useAgents(); // Removed unused 'agents'
  const [mode, setMode] = useState<'direct' | 'broadcast'>('direct');
  
  useEffect(() => {
    if (selectedRecipientId) {
      setMode('direct');
    }
  }, [selectedRecipientId]);

  const activeConversationId = useMemo(() => {
    if (mode === 'direct' && selectedRecipientId) {
      return getConversationKey(currentAgentId, selectedRecipientId);
    }
    if (mode === 'broadcast') {
      return BROADCAST_CHANNEL_ID;
    }
    return undefined;
  }, [mode, currentAgentId, selectedRecipientId, getConversationKey]);

  const conversation = activeConversationId ? getConversation(activeConversationId) : undefined;
  const recipientAgent = selectedRecipientId ? getAgentById(selectedRecipientId) : null;

  const handleSendMessage = (content: string, expressiveMetadata?: ExpressiveMetadata) => {
    if (mode === 'direct' && selectedRecipientId) {
      const result = sendMessage(currentAgentId, selectedRecipientId, content, MessageType.TEXT, expressiveMetadata);
      if ('error' in result) {
        console.error("Failed to send message:", result.error);
      }
    } else if (mode === 'broadcast') {
      const result = broadcastMessage(currentAgentId, content, MessageType.NOTIFICATION, expressiveMetadata);
       if ('error' in result) {
        console.error("Failed to broadcast message:", result.error);
      }
    }
  };
  
  const targetAgentForInput = mode === 'direct' ? selectedRecipientId ?? undefined : undefined;

  const renderChat = () => (
    <>
      <ConversationView
        conversation={conversation}
        currentAgentId={currentAgentId}
      />

      <MessageInput
        onSendMessage={handleSendMessage}
        currentAgentId={currentAgentId}
        targetAgentId={targetAgentForInput}
        isBroadcast={mode === 'broadcast'}
        activeConversationId={activeConversationId}
      />
    </>
  );

  return (
    <div className="bg-neutral-800 shadow-xl rounded-lg flex flex-col h-full">
      <div className="p-3 border-b border-neutral-700">
        <div className="flex items-center justify-between mb-2">
            <h2 className="text-lg font-semibold text-primary-400">
            {mode === 'direct' ? 
                (recipientAgent ? `Chat with ${recipientAgent.name}` : 'Select an Agent to Chat') : 
                'Broadcast Channel'}
            </h2>
            <div className="flex space-x-1">
            <button
                onClick={() => setMode('direct')}
                disabled={!selectedRecipientId}
                className={`px-3 py-1 text-xs rounded-md ${mode === 'direct' ? 'bg-primary-600 text-white' : 'bg-neutral-700 hover:bg-neutral-600 text-neutral-300'} disabled:opacity-50 disabled:cursor-not-allowed`}
            >
                Direct
            </button>
            <button
                onClick={() => setMode('broadcast')}
                className={`px-3 py-1 text-xs rounded-md ${mode === 'broadcast' ? 'bg-primary-600 text-white' : 'bg-neutral-700 hover:bg-neutral-600 text-neutral-300'}`}
            >
                Broadcast
            </button>
            </div>
        </div>
        {mode === 'direct' && recipientAgent && (
            <div className="text-xs text-neutral-400">
                <p>Capabilities: {recipientAgent.capabilities.join(', ') || 'None listed'}</p>
            </div>
        )}
         {mode === 'broadcast' && (
             <div className="text-xs text-neutral-400">
                <p>Broadcasting to all agents.</p>
            </div>
        )}
      </div>

      {mode === 'direct' && !selectedRecipientId ? (
        <div className="flex flex-col items-center justify-center flex-1 p-6 text-neutral-400">
          <p className="text-center">Select an agent from the list to start chatting or switch to Broadcast.</p>
        </div>
      ) : (
        renderChat()
      )}
    </div>
  );
};

export default AgentCommunicationPanel;