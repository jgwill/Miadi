"use client";

import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Message, AgentId } from '../types';
import { useAgents } from '../contexts/AgentContext';
import SparklesIcon from './icons/SparklesIcon';
import CheckIcon from './icons/CheckIcon';
import CheckCheckIcon from './icons/CheckCheckIcon';

interface MessageDisplayProps {
  message: Message;
  currentAgentId: AgentId; 
}

const MessageDisplay: React.FC<MessageDisplayProps> = ({ message, currentAgentId }) => {
  const { getAgentById } = useAgents();
  const sender = getAgentById(message.sourceAgentId);
  const isOwnMessage = message.sourceAgentId === currentAgentId;

  const baseBubbleClasses = "px-3 py-2 rounded-xl max-w-lg break-words shadow";
  const ownMessageClasses = `bg-primary-600 text-white ml-auto ${baseBubbleClasses}`;
  const otherMessageClasses = `bg-neutral-700 text-neutral-100 ${baseBubbleClasses}`;

  const poeticBorder = message.type === 'POETIC' ? 'border-2 border-yellow-400 shadow-yellow-500/50' : '';
  
  const renderReadReceipt = () => {
    if (!isOwnMessage) return null;

    const singleTargetId = (!message.isBroadcast && message.targetAgentId && !Array.isArray(message.targetAgentId)) ? message.targetAgentId as AgentId : null;

    if (singleTargetId && message.readBy?.includes(singleTargetId)) {
        const readerName = getAgentById(singleTargetId)?.name.split(',')[0] || singleTargetId;
        return (
            <div className="text-xs mt-0.5 text-green-300 flex justify-end items-center" title={`Read by ${readerName}`}>
                Read <CheckCheckIcon className="w-4 h-4 ml-1" />
            </div>
        );
    } else if (message.readBy && message.readBy.length > 0) {
        const readers = message.readBy.map(id => getAgentById(id)?.name.split(',')[0] || id);
        return (
            <div className="text-xs mt-0.5 text-primary-200 flex justify-end items-center" title={`Seen by ${readers.join(', ')}`}>
                Seen <CheckIcon className="w-4 h-4 ml-1" />
            </div>
        );
    } else {
        return (
            <div className="text-xs mt-0.5 text-neutral-300 opacity-70 flex justify-end items-center">
                Sent <CheckIcon className="w-4 h-4 ml-1" />
            </div>
        );
    }
  };

  return (
    <div className={`flex mb-3 ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
      <div className={`${isOwnMessage ? ownMessageClasses : otherMessageClasses} ${poeticBorder}`}>
        {!isOwnMessage && (
          <p className="text-xs font-semibold text-primary-400 mb-0.5">{sender?.name || message.sourceAgentId}</p>
        )}
        {message.type === 'POETIC' && message.expressiveMetadata && (
            <div className="mb-1 p-1.5 bg-black bg-opacity-20 rounded-md text-xs text-yellow-300 border border-yellow-500 border-opacity-50">
                <div className="flex items-center gap-1">
                    <SparklesIcon className="w-4 h-4 text-yellow-400" />
                    <span className="font-semibold">Poetic Message</span>
                </div>
                {message.expressiveMetadata.tone && <p>Tone: {message.expressiveMetadata.tone}</p>}
                {message.expressiveMetadata.emotion && <p>Emotion: {message.expressiveMetadata.emotion}</p>}
                {message.expressiveMetadata.creativeIntent && <p>Intent: {message.expressiveMetadata.creativeIntent}</p>}
            </div>
        )}
        <div className="prose prose-sm dark:prose-invert max-w-none">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
        </div>
        <div className="flex justify-end items-center space-x-2">
            <p className={`text-xs mt-1 ${isOwnMessage ? 'text-primary-200 opacity-90' : 'text-neutral-400'}`}>
            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
            {renderReadReceipt()}
        </div>
      </div>
    </div>
  );
};

export default MessageDisplay;