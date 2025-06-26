"use client";

import React from 'react';
import { useAgents } from '../contexts/AgentContext';
import AgentCard from './AgentCard';
import { AgentId } from '../types';

interface AgentListProps {
  selectedAgentId: AgentId | null;
  onSelectAgent: (agentId: AgentId | null) => void;
}

const AgentList: React.FC<AgentListProps> = ({ selectedAgentId, onSelectAgent }) => {
  const { agents } = useAgents();

  return (
    <div className="space-y-3 p-1">
      <h2 className="text-xl font-semibold text-primary-400 px-2">Agents</h2>
      {agents.map(agent => (
        <AgentCard 
          key={agent.id} 
          agent={agent}
          isSelected={selectedAgentId === agent.id}
          onSelect={onSelectAgent}
        />
      ))}
    </div>
  );
};

export default AgentList;
    