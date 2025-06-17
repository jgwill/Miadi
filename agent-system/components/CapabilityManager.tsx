"use client";

import React, { useState } from 'react';
import { AgentId, Capability } from '../types';
import { useAgents } from '../contexts/AgentContext';
import { ALL_CAPABILITIES } from '../constants';
import PlusIcon from './icons/PlusIcon';
import TrashIcon from './icons/TrashIcon';

interface CapabilityManagerProps {
  agentId: AgentId;
  currentCapabilities: Capability[];
}

const CapabilityManager: React.FC<CapabilityManagerProps> = ({ agentId, currentCapabilities }) => {
  const { addAgentCapability, removeAgentCapability, notifyAgentsOfCapabilityChange } = useAgents();
  const [newCapability, setNewCapability] = useState<Capability>('');
  const [selectedCapabilityToAdd, setSelectedCapabilityToAdd] = useState<Capability>('');

  const handleAddCapability = () => {
    const capabilityToAdd = newCapability.trim() || selectedCapabilityToAdd;
    if (capabilityToAdd && !currentCapabilities.includes(capabilityToAdd)) {
      addAgentCapability(agentId, capabilityToAdd);
      notifyAgentsOfCapabilityChange(agentId, capabilityToAdd, true); // Simulate notification
      setNewCapability('');
      setSelectedCapabilityToAdd('');
    }
  };

  const handleRemoveCapability = (capability: Capability) => {
    removeAgentCapability(agentId, capability);
    notifyAgentsOfCapabilityChange(agentId, capability, false); // Simulate notification
  };
  
  const availableCapabilities = ALL_CAPABILITIES.filter(cap => !currentCapabilities.includes(cap));

  return (
    <div className="mt-2 p-3 bg-neutral-700 rounded">
      <h4 className="text-sm font-semibold mb-1 text-neutral-300">Manage Capabilities:</h4>
      <div className="flex gap-2 mb-2">
        <select 
          value={selectedCapabilityToAdd}
          onChange={(e) => setSelectedCapabilityToAdd(e.target.value)}
          className="flex-grow bg-neutral-800 border border-neutral-600 text-neutral-200 text-xs rounded p-1 focus:ring-primary-500 focus:border-primary-500"
        >
          <option value="">Select capability to add</option>
          {availableCapabilities.map(cap => (
            <option key={cap} value={cap}>{cap}</option>
          ))}
        </select>
        <button
          onClick={handleAddCapability}
          className="bg-primary-600 hover:bg-primary-700 text-white text-xs px-2 py-1 rounded flex items-center"
          disabled={!selectedCapabilityToAdd}
        >
          <PlusIcon className="w-3 h-3 mr-1" /> Add
        </button>
      </div>
       <input
          type="text"
          value={newCapability}
          onChange={(e) => setNewCapability(e.target.value)}
          placeholder="Or type new capability"
          className="w-full bg-neutral-800 border border-neutral-600 text-neutral-200 text-xs rounded p-1 mb-2 focus:ring-primary-500 focus:border-primary-500"
        />
      <ul className="text-xs space-y-1">
        {currentCapabilities.map(cap => (
          <li key={cap} className="flex justify-between items-center bg-neutral-600 p-1 rounded">
            <span className="text-neutral-200">{cap}</span>
            <button onClick={() => handleRemoveCapability(cap)} className="text-red-400 hover:text-red-300">
              <TrashIcon className="w-3 h-3" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default CapabilityManager;
    