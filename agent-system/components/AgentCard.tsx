"use client";

import React, { useState } from 'react';
import { Agent, AgentId, VoiceProfile } from '../types';
import CapabilityManager from './CapabilityManager';
import SpeakerWaveIcon from './icons/SpeakerWaveIcon';
import PencilIcon from './icons/PencilIcon'; // New icon for editing
import VoiceProfileEditor from './VoiceProfileEditor'; // New editor component
import { useAgents } from '../contexts/AgentContext'; // To update voice profile

interface AgentCardProps {
  agent: Agent;
  isSelected: boolean;
  onSelect: (agentId: AgentId | null) => void;
}

const AgentCard: React.FC<AgentCardProps> = ({ agent, isSelected, onSelect }) => {
  const [showCapabilitiesManager, setShowCapabilitiesManager] = useState(false);
  const [showVoiceProfileEditor, setShowVoiceProfileEditor] = useState(false);
  const { updateAgentVoiceProfile } = useAgents();

  const handleSaveVoiceProfile = (updatedProfile: VoiceProfile) => {
    updateAgentVoiceProfile(agent.id, updatedProfile);
    setShowVoiceProfileEditor(false);
  };

  const currentVoiceProfile = agent.voiceProfile;

  return (
    <div className={`p-3 rounded-lg shadow-md transition-all duration-200 ease-in-out hover:shadow-xl ${isSelected ? 'bg-primary-700 ring-2 ring-primary-400' : 'bg-neutral-800 hover:bg-neutral-700'}`}>
      <div className="flex items-start space-x-3">
        <img 
            src={agent.avatar} 
            alt={agent.name} 
            className="w-12 h-12 rounded-full border-2 border-neutral-600 flex-shrink-0 mt-1 cursor-pointer"
            onClick={() => onSelect(isSelected ? null : agent.id)}
        />
        <div className="flex-grow">
          <h3 
            className="text-base font-semibold text-primary-300 cursor-pointer"
            onClick={() => onSelect(isSelected ? null : agent.id)}
          >
            {agent.name}
          </h3>
          <p className="text-xs text-neutral-400 mb-1">{agent.description}</p>
          
          {currentVoiceProfile ? (
            <div className="text-xs text-secondary-400 mt-1.5 p-2 bg-neutral-700 rounded">
              <div className="flex justify-between items-center mb-1">
                <div className="flex items-center">
                  <SpeakerWaveIcon className="w-4 h-4 mr-1.5 text-secondary-500 flex-shrink-0" />
                  <span className="font-semibold">Voice Profile</span>
                </div>
                <button 
                    onClick={() => setShowVoiceProfileEditor(true)} 
                    className="text-xs text-primary-400 hover:text-primary-300 p-0.5 rounded hover:bg-neutral-600"
                    title="Edit Voice Profile"
                >
                    <PencilIcon className="w-3.5 h-3.5" />
                </button>
              </div>
              <p>ID: {currentVoiceProfile.voiceId}</p>
              <p>Lang: {currentVoiceProfile.defaultLanguage || 'N/A'}, Speed: {currentVoiceProfile.defaultSpeed.toFixed(2)}, Pitch: {currentVoiceProfile.defaultPitch}, Vol: {currentVoiceProfile.defaultVolume.toFixed(2)}</p>
            </div>
          ) : (
             <div className="mt-1.5">
                <button 
                    onClick={() => setShowVoiceProfileEditor(true)} 
                    className="flex items-center text-xs text-primary-400 hover:text-primary-300 py-1 px-2 rounded bg-neutral-700 hover:bg-neutral-600"
                >
                    <PencilIcon className="w-3.5 h-3.5 mr-1" /> Set Voice Profile
                </button>
            </div>
          )}
        </div>
      </div>
      <div className="mt-2.5">
          <p className="text-xs text-neutral-400 mb-1">Capabilities ({agent.capabilities.length}):</p>
          <div className="flex flex-wrap gap-1 mb-2">
            {agent.capabilities.slice(0,3).map(cap => (
              <span key={cap} className="text-xs bg-secondary-700 text-secondary-100 px-1.5 py-0.5 rounded-full">{cap}</span>
            ))}
            {agent.capabilities.length > 3 && <span className="text-xs bg-neutral-600 text-neutral-300 px-1.5 py-0.5 rounded-full">+{agent.capabilities.length - 3} more</span>}
          </div>
        <button
            onClick={() => setShowCapabilitiesManager(!showCapabilitiesManager)}
            className="text-xs text-primary-400 hover:text-primary-300 py-1 w-full text-left"
        >
            {showCapabilitiesManager ? 'Hide' : 'Manage'} Capabilities
        </button>
        {showCapabilitiesManager && <CapabilityManager agentId={agent.id} currentCapabilities={agent.capabilities} />}
      </div>
      {showVoiceProfileEditor && (
        <VoiceProfileEditor 
            agent={agent}
            onSave={handleSaveVoiceProfile}
            onCancel={() => setShowVoiceProfileEditor(false)}
        />
      )}
    </div>
  );
};

export default AgentCard;