"use client";

import React, { useEffect, useRef } from 'react';
import { Conversation, AgentId } from '../types';
import MessageDisplay from './MessageDisplay';
import { useMessages } from '../contexts/MessageContext';
import { useAgents } from '../contexts/AgentContext';

interface ConversationViewProps {
  conversation: Conversation | undefined;
  currentAgentId: AgentId; // ID of the agent perspective from which messages are viewed
}

const ConversationView: React.FC<ConversationViewProps> = ({ conversation, currentAgentId }) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { markMessagesAsRead } = useMessages();
  const { getAgentById } = useAgents();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(scrollToBottom, [conversation?.messages]);

  useEffect(() => {
    if (conversation && currentAgentId) {
      markMessagesAsRead(conversation.id, currentAgentId);
    }
  }, [conversation, currentAgentId, markMessagesAsRead]);

  if (!conversation || conversation.messages.length === 0) {
    // Check for typing indicators even if no messages
    const activeTypingAgents = conversation?.typingAgentIds?.filter(id => id !== currentAgentId) || [];
    if(activeTypingAgents.length > 0){
        // Render typing indicator
    } else {
        return <div className="flex-grow flex items-center justify-center text-neutral-500 p-4">No messages yet. Start the conversation!</div>;
    }
  }
  
  const activeTypingAgents = conversation?.typingAgentIds?.filter(id => id !== currentAgentId) || [];

  return (
    <div className="flex-grow p-4 space-y-0.5 overflow-y-auto bg-neutral-800 rounded-t-lg relative">
      {conversation?.messages.map(msg => (
        <MessageDisplay key={msg.id} message={msg} currentAgentId={currentAgentId} />
      ))}
      <div ref={messagesEndRef} className="h-1"/> {/* Small spacer for scroll target */}
      
      {activeTypingAgents.length > 0 && (
          <div className="sticky bottom-0 left-0 right-0 p-2 bg-neutral-800 bg-opacity-80 backdrop-blur-sm">
            <p className="text-xs text-neutral-400 italic">
                {activeTypingAgents.map(id => getAgentById(id)?.name.split(',')[0] || id).join(', ')}
                {activeTypingAgents.length === 1 ? ' is' : ' are'} typing...
            </p>
          </div>
        )}
    </div>
  );
};

export default ConversationView;