"use client";
"use client";

import React, { createContext, useState, useContext, useCallback, ReactNode, useEffect } from 'react';
import { Message, Conversation, AgentId, MessageType, ExpressiveMetadata } from '../types';
import { BROADCAST_CHANNEL_ID } from '../constants';

interface MessageContextType {
  conversations: Map<string, Conversation>;
  notifications: string[];
  sendMessage: (sourceAgentId: AgentId, targetAgentId: AgentId, content: string, type?: MessageType, expressiveMetadata?: ExpressiveMetadata) => Message | { error: string };
  broadcastMessage: (sourceAgentId: AgentId, content: string, type?: MessageType, expressiveMetadata?: ExpressiveMetadata) => Message | { error: string };
  addNotification: (message: string) => void;
  clearNotifications: () => void;
  getConversation: (conversationId: string) => Conversation | undefined;
  getConversationKey: (agentId1: AgentId, agentId2: AgentId) => string;
  setTypingStatus: (conversationId: string, agentId: AgentId, isTyping: boolean) => void;
  markMessagesAsRead: (conversationId: string, readingAgentId: AgentId) => void;
}

const MessageContext = createContext<MessageContextType | undefined>(undefined);

// Rate limiting state
let messageTimestamps: number[] = [];
const RATE_LIMIT_COUNT = 5; // Max 5 messages
const RATE_LIMIT_WINDOW = 10000; // Per 10 seconds (10000 ms)

export const MessageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [conversations, setConversations] = useState<Map<string, Conversation>>(new Map());
  const [notifications, setNotifications] = useState<string[]>([]);

  // Load conversations from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = window.localStorage.getItem('agent_conversations');
      if (stored) {
        try {
          const arr: [string, Conversation][] = JSON.parse(stored);
          setConversations(new Map(arr));
        } catch {
          console.warn('[MessageProvider] Failed to parse stored conversations');
        }
      }
    }
  }, []);

  // Persist conversations to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const arr = Array.from(conversations.entries());
      window.localStorage.setItem('agent_conversations', JSON.stringify(arr));
    }
  }, [conversations]);

  const addNotification = useCallback((message: string) => {
    setNotifications(prev => [...prev, message]);
    setTimeout(() => {
      setNotifications(prev => prev.slice(1));
    }, 5000); // Auto-clear notification after 5 seconds
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const getConversationKey = useCallback((agentId1: AgentId, agentId2: AgentId): string => {
    return [agentId1, agentId2].sort().join('-');
  }, []);

  const createMessage = (sourceAgentId: AgentId, content: string, targetAgentId?: AgentId | AgentId[], type: MessageType = MessageType.TEXT, expressiveMetadata?: ExpressiveMetadata, isBroadcast: boolean = false): Message => {
    return {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      sourceAgentId,
      targetAgentId,
      type: expressiveMetadata ? MessageType.POETIC : type,
      content,
      expressiveMetadata,
      isBroadcast,
      readBy: [], // Initialize readBy for new messages
    };
  };

  const checkRateLimit = (sourceAgentId: AgentId): boolean => {
    const now = Date.now();
    messageTimestamps = messageTimestamps.filter(timestamp => now - timestamp < RATE_LIMIT_WINDOW);
    if (messageTimestamps.length >= RATE_LIMIT_COUNT) {
      addNotification(`Rate limit exceeded for ${sourceAgentId}. Please wait.`);
      return true; // Rate limit exceeded
    }
    messageTimestamps.push(now);
    return false; // Not rate limited
  };

  const sendMessage = useCallback((sourceAgentId: AgentId, targetAgentId: AgentId, content: string, type: MessageType = MessageType.TEXT, expressiveMetadata?: ExpressiveMetadata): Message | { error: string } => {
    if (checkRateLimit(sourceAgentId)) return { error: "Rate limit exceeded." };
    if (!content.trim()) return { error: "Message content cannot be empty." };

    const message = createMessage(sourceAgentId, content, targetAgentId, type, expressiveMetadata);
    const conversationId = getConversationKey(sourceAgentId, targetAgentId);

    setConversations(prev => {
      const newConversations = new Map(prev);
      const currentConversation = newConversations.get(conversationId) || {
        id: conversationId,
        participants: [sourceAgentId, targetAgentId],
        messages: [],
        lastUpdated: Date.now(),
        typingAgentIds: [],
      };
      currentConversation.messages.push(message);
      currentConversation.lastUpdated = Date.now();
      newConversations.set(conversationId, currentConversation);
      return newConversations;
    });
    return message;
  }, [getConversationKey, addNotification]);

  const broadcastMessage = useCallback((sourceAgentId: AgentId, content: string, type: MessageType = MessageType.NOTIFICATION, expressiveMetadata?: ExpressiveMetadata): Message | { error: string } => {
    if (checkRateLimit(sourceAgentId)) return { error: "Rate limit exceeded." };
    if (!content.trim()) return { error: "Broadcast content cannot be empty." };
    
    const message = createMessage(sourceAgentId, content, undefined, type, expressiveMetadata, true);
    const conversationId = BROADCAST_CHANNEL_ID;

    setConversations(prev => {
      const newConversations = new Map(prev);
      const currentConversation = newConversations.get(conversationId) || {
        id: conversationId,
        participants: [sourceAgentId], 
        messages: [],
        lastUpdated: Date.now(),
        typingAgentIds: [],
      };
      currentConversation.messages.push(message);
      currentConversation.lastUpdated = Date.now();
      newConversations.set(conversationId, currentConversation);
      return newConversations;
    });
    addNotification(`${sourceAgentId} broadcasted: "${content.substring(0,30)}..."`);
    return message;
  }, [addNotification]);

  const getConversation = useCallback((conversationId: string): Conversation | undefined => {
    return conversations.get(conversationId);
  }, [conversations]);

  const setTypingStatus = useCallback((conversationId: string, agentId: AgentId, isTyping: boolean) => {
    setConversations(prev => {
      const newConversations = new Map(prev);
      const conversation = newConversations.get(conversationId);
      if (conversation) {
        let typingIds = conversation.typingAgentIds || [];
        if (isTyping) {
          if (!typingIds.includes(agentId)) {
            typingIds = [...typingIds, agentId];
          }
        } else {
          typingIds = typingIds.filter(id => id !== agentId);
        }
        newConversations.set(conversationId, { ...conversation, typingAgentIds: typingIds });
      }
      return newConversations;
    });
  }, []);

  const markMessagesAsRead = useCallback((conversationId: string, readingAgentId: AgentId) => {
    setConversations(prev => {
      const newConversations = new Map(prev);
      const conversation = newConversations.get(conversationId);
      if (conversation) {
        const updatedMessages = conversation.messages.map(msg => {
          if (msg.sourceAgentId !== readingAgentId && (!msg.readBy || !msg.readBy.includes(readingAgentId))) {
            return { ...msg, readBy: [...(msg.readBy || []), readingAgentId] };
          }
          return msg;
        });
        newConversations.set(conversationId, { ...conversation, messages: updatedMessages });
      }
      return newConversations;
    });
  }, []);

  return (
    <MessageContext.Provider value={{ conversations, notifications, sendMessage, broadcastMessage, addNotification, clearNotifications, getConversation, getConversationKey, setTypingStatus, markMessagesAsRead }}>
      {children}
    </MessageContext.Provider>
  );
};

export const useMessages = (): MessageContextType => {
  const context = useContext(MessageContext);
  if (!context) {
    throw new Error('useMessages must be used within a MessageProvider');
  }
  return context;
};