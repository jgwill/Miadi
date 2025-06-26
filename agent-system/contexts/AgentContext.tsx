"use client";
"use client";

import React, { createContext, useState, useContext, useCallback, ReactNode, useEffect } from 'react';
import { Agent, Capability, AgentId, VoiceProfile } from '../types';
import { INITIAL_AGENTS } from '../constants';
import { saveAgentVoiceProfile } from '../services/voiceProfileService'; // Import the mock service
import { useMessages } from './MessageContext'; // For notifications

interface AgentContextType {
  agents: Agent[];
  getAgentById: (id: AgentId) => Agent | undefined;
  updateAgentCapabilities: (agentId: AgentId, capabilities: Capability[]) => void;
  addAgentCapability: (agentId: AgentId, capability: Capability) => void;
  removeAgentCapability: (agentId: AgentId, capability: Capability) => void;
  findAgentsWithCapabilities: (capabilities: Capability[]) => Agent[];
  notifyAgentsOfCapabilityChange: (agentId: AgentId, capability: Capability, added: boolean) => void; // Simulated notification
  updateAgentVoiceProfile: (agentId: AgentId, voiceProfileData: Partial<VoiceProfile>) => Promise<void>;
}

const AgentContext = createContext<AgentContextType | undefined>(undefined);

const getDefaultVoiceProfile = (): VoiceProfile => ({
  voiceId: "default-voice-id",
  defaultLanguage: "en-US",
  defaultSpeed: 1.0,
  defaultPitch: 0,
  defaultVolume: 1.0,
});

export const AgentProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [agents, setAgents] = useState<Agent[]>(INITIAL_AGENTS);
  const { addNotification } = useMessages(); // Get addNotification for user feedback

  // Load saved agents from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = window.localStorage.getItem('agent_system_agents');
      if (stored) {
        try {
          setAgents(JSON.parse(stored));
        } catch {
          console.warn('[AgentProvider] Failed to parse stored agents');
        }
      }
    }
  }, []);

  // Persist agents to localStorage whenever they change
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('agent_system_agents', JSON.stringify(agents));
    }
  }, [agents]);

  const getAgentById = useCallback((id: AgentId): Agent | undefined => {
    return agents.find(agent => agent.id === id);
  }, [agents]);

  const updateAgentCapabilities = useCallback((agentId: AgentId, newCapabilities: Capability[]) => {
    setAgents(prevAgents =>
      prevAgents.map(agent =>
        agent.id === agentId ? { ...agent, capabilities: newCapabilities } : agent
      )
    );
  }, []);

  const addAgentCapability = useCallback((agentId: AgentId, capability: Capability) => {
    setAgents(prevAgents =>
      prevAgents.map(agent =>
        agent.id === agentId && !agent.capabilities.includes(capability)
          ? { ...agent, capabilities: [...agent.capabilities, capability] }
          : agent
      )
    );
    notifyAgentsOfCapabilityChange(agentId, capability, true);
  }, []);

  const removeAgentCapability = useCallback((agentId: AgentId, capability: Capability) => {
    setAgents(prevAgents =>
      prevAgents.map(agent =>
        agent.id === agentId
          ? { ...agent, capabilities: agent.capabilities.filter(c => c !== capability) }
          : agent
      )
    );
    notifyAgentsOfCapabilityChange(agentId, capability, false);
  }, []);

  const findAgentsWithCapabilities = useCallback((requiredCapabilities: Capability[]): Agent[] => {
    return agents.filter(agent =>
      requiredCapabilities.every(cap => agent.capabilities.includes(cap))
    );
  }, [agents]);
  
  const notifyAgentsOfCapabilityChange = (agentId: AgentId, capability: Capability, added: boolean) => {
    const message = `Agent ${agentId} ${added ? 'added' : 'removed'} capability: ${capability}.`;
    console.log(`System: ${message} Notifying other agents (simulated).`);
    addNotification(message);
  };

  const updateAgentVoiceProfile = useCallback(async (agentId: AgentId, voiceProfileData: Partial<VoiceProfile>) => {
    let updatedProfile: VoiceProfile | undefined = undefined;
    setAgents(prevAgents =>
      prevAgents.map(agent => {
        if (agent.id === agentId) {
          const currentProfile = agent.voiceProfile || getDefaultVoiceProfile();
          updatedProfile = {
            ...currentProfile,
            ...voiceProfileData,
          };
          return { ...agent, voiceProfile: updatedProfile };
        }
        return agent;
      })
    );

    if (updatedProfile) {
      try {
        await saveAgentVoiceProfile(agentId, updatedProfile);
        addNotification(`Voice profile for ${agentId} updated successfully (simulated save).`);
      } catch (error) {
        console.error(`[AgentContext] Failed to save voice profile for ${agentId}:`, error);
        addNotification(`Failed to update voice profile for ${agentId}.`);
        // Optionally revert state or handle error more gracefully
      }
    }
  }, [addNotification]);


  return (
    <AgentContext.Provider value={{ 
        agents, 
        getAgentById, 
        updateAgentCapabilities, 
        addAgentCapability, 
        removeAgentCapability, 
        findAgentsWithCapabilities, 
        notifyAgentsOfCapabilityChange,
        updateAgentVoiceProfile 
    }}>
      {children}
    </AgentContext.Provider>
  );
};

export const useAgents = (): AgentContextType => {
  const context = useContext(AgentContext);
  if (!context) {
    throw new Error('useAgents must be used within an AgentProvider');
  }
  return context;
};
