"use client";
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { AgentId, ExpressiveMetadata, Agent } from '../types';
import { TONES, EMOTIONS, CREATIVE_INTENTS, COMMAND_CAPABILITY_MAP } from '../constants';
import SendIcon from './icons/SendIcon';
import SparklesIcon from './icons/SparklesIcon';
import WarningIcon from './icons/WarningIcon';
import MicrophoneIcon from './icons/MicrophoneIcon';
import { useMessages } from '../contexts/MessageContext';
import { useAgents } from '../contexts/AgentContext';

interface MessageInputProps {
  onSendMessage: (content: string, expressiveMetadata?: ExpressiveMetadata) => void;
  currentAgentId: AgentId;
  targetAgentId?: AgentId;
  isBroadcast?: boolean;
  activeConversationId?: string;
}

const MessageInput: React.FC<MessageInputProps> = ({ onSendMessage, currentAgentId, targetAgentId, isBroadcast, activeConversationId }) => {
  const [content, setContent] = useState('');
  const [showExpressiveOptions, setShowExpressiveOptions] = useState(false);
  const [tone, setTone] = useState<string>('');
  const [emotion, setEmotion] = useState<string>('');
  const [creativeIntent, setCreativeIntent] = useState<string>('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const { setTypingStatus } = useMessages();
  const { getAgentById } = useAgents();
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [capabilityWarning, setCapabilityWarning] = useState<string | null>(null);

  const targetAgent: Agent | undefined = useMemo(() => {
    return targetAgentId ? getAgentById(targetAgentId) : undefined;
  }, [targetAgentId, getAgentById]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    recognition.onresult = (e: any) => {
      const transcript = Array.from(e.results)
        .map((r: any) => r[0].transcript)
        .join(' ')
        .replace(/\bperiod\b/gi, '.')
        .replace(/\bcomma\b/gi, ',')
        .replace(/\bquestion mark\b/gi, '?')
        .replace(/\bexclamation (?:mark|point)\b/gi, '!');
      setContent((prev) => prev + (prev && !prev.endsWith(' ') ? ' ' : '') + transcript.trim());
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
  }, []);

  useEffect(() => {
    if (!activeConversationId || !currentAgentId) return;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    if (content.trim() !== '') {
      setTypingStatus(activeConversationId, currentAgentId, true);
      typingTimeoutRef.current = setTimeout(() => {
        setTypingStatus(activeConversationId, currentAgentId, false);
      }, 2000);
    } else {
      setTypingStatus(activeConversationId, currentAgentId, false);
    }

    setCapabilityWarning(null);
    if (targetAgent && !isBroadcast && content.trim()) {
      const lowerContent = content.toLowerCase();
      for (const keyword in COMMAND_CAPABILITY_MAP) {
        if (lowerContent.includes(keyword)) {
          const requiredCapabilities = COMMAND_CAPABILITY_MAP[keyword];
          const missingCapability = requiredCapabilities.find(
            (cap) => !targetAgent.capabilities.includes(cap)
          );
          if (missingCapability) {
            setCapabilityWarning(
              `${targetAgent.name.split(',')[0]} may lack '${missingCapability}' for this.`
            );
            break;
          }
        }
      }
    }

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [content, activeConversationId, currentAgentId, setTypingStatus, targetAgent, isBroadcast]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (content.trim() === '') return;

    let expressiveMetadata: ExpressiveMetadata | undefined = undefined;
    if (showExpressiveOptions && (tone || emotion || creativeIntent)) {
        expressiveMetadata = {
            tone: tone || undefined,
            emotion: emotion || undefined,
            creativeIntent: creativeIntent || undefined,
        };
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    if (activeConversationId && currentAgentId) {
      setTypingStatus(activeConversationId, currentAgentId, false);
    }

    onSendMessage(content, expressiveMetadata);
    setContent('');
    setTone('');
    setEmotion('');
    setCreativeIntent('');
    setCapabilityWarning(null);
  };

  const toggleListening = () => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const placeholderText = isBroadcast
    ? `Broadcast as ${currentAgentId}...`
    : targetAgentId
      ? `Message ${targetAgent?.name.split(',')[0] || targetAgentId} as ${currentAgentId}...`
      : 'Select an agent to message...';

  const isExpressiveSendActive = showExpressiveOptions && (tone || emotion || creativeIntent);

  let sendButtonClasses = "p-2.5 rounded-lg disabled:opacity-50 self-end ";
  let sendButtonTitle = "Send message";
  let SendButtonIconComponent = <SendIcon className="w-5 h-5" />;

  if (capabilityWarning) {
    sendButtonClasses += "bg-yellow-500 hover:bg-yellow-600 text-neutral-900";
    sendButtonTitle = capabilityWarning;
    SendButtonIconComponent = <WarningIcon className="w-5 h-5" />;
  } else if (isExpressiveSendActive) {
    sendButtonClasses += "bg-purple-600 hover:bg-purple-700 text-white";
    sendButtonTitle = "Send with expressive metadata";
    SendButtonIconComponent = <SparklesIcon className="w-5 h-5" />;
  } else {
    sendButtonClasses += "bg-primary-600 hover:bg-primary-700 text-white";
  }

  return (
    <form onSubmit={handleSubmit} className="p-3 border-t border-neutral-700 bg-neutral-800 rounded-b-lg">
      {showExpressiveOptions && (
        <div className="grid grid-cols-3 gap-2 mb-2 p-2 border border-neutral-700 rounded-md bg-neutral-900">
          <div>
            <label htmlFor="tone" className="block text-xs font-medium text-neutral-400">Tone</label>
            <select id="tone" value={tone} onChange={e => setTone(e.target.value)} className="mt-1 block w-full text-xs bg-neutral-700 border-neutral-600 rounded-md shadow-sm p-1.5 focus:border-primary-500 focus:ring-primary-500">
              <option value="">Default</option>
              {TONES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="emotion" className="block text-xs font-medium text-neutral-400">Emotion</label>
            <select id="emotion" value={emotion} onChange={e => setEmotion(e.target.value)} className="mt-1 block w-full text-xs bg-neutral-700 border-neutral-600 rounded-md shadow-sm p-1.5 focus:border-primary-500 focus:ring-primary-500">
              <option value="">Default</option>
              {EMOTIONS.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="creativeIntent" className="block text-xs font-medium text-neutral-400">Intent</label>
            <select id="creativeIntent" value={creativeIntent} onChange={e => setCreativeIntent(e.target.value)} className="mt-1 block w-full text-xs bg-neutral-700 border-neutral-600 rounded-md shadow-sm p-1.5 focus:border-primary-500 focus:ring-primary-500">
              <option value="">Default</option>
              {CREATIVE_INTENTS.map(ci => <option key={ci} value={ci}>{ci}</option>)}
            </select>
          </div>
        </div>
      )}
      <div className="flex items-start space-x-2">
        <button
            type="button"
            onClick={() => setShowExpressiveOptions(!showExpressiveOptions)}
            className={`p-2 rounded-full hover:bg-neutral-700 ${showExpressiveOptions ? 'bg-yellow-500 text-neutral-900 hover:bg-yellow-600' : 'text-neutral-400'}`}
            title="Toggle Expressive Metadata"
        >
            <SparklesIcon className="w-5 h-5" />
        </button>
        <button
            type="button"
            onClick={toggleListening}
            className={`p-2 rounded-full hover:bg-neutral-700 ${isListening ? 'bg-red-500 text-white' : 'text-neutral-400'}`}
            title="Voice Input"
            disabled={!recognitionRef.current}
        >
            <MicrophoneIcon className="w-5 h-5" />
        </button>
        <div className="flex-grow">
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={placeholderText}
              rows={2}
              className="w-full bg-neutral-700 border border-neutral-600 text-neutral-100 rounded-lg p-2.5 text-sm focus:ring-primary-500 focus:border-primary-500 resize-none scrollbar-thin scrollbar-thumb-neutral-600 scrollbar-track-neutral-700"
              disabled={!isBroadcast && !targetAgentId}
              aria-describedby={capabilityWarning ? "capability-warning" : undefined}
            />
            {capabilityWarning && (
              <div id="capability-warning" className="mt-1 flex items-center text-xs text-yellow-400" role="alert">
                <WarningIcon className="w-4 h-4 mr-1.5 flex-shrink-0" />
                {capabilityWarning}
              </div>
            )}
        </div>
        <button
          type="submit"
          className={sendButtonClasses}
          disabled={(!isBroadcast && !targetAgentId) || content.trim() === ''}
          title={sendButtonTitle}
        >
          {SendButtonIconComponent}
        </button>
      </div>
    </form>
  );
};

export default MessageInput;