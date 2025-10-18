import React, { useState, useEffect } from 'react';
import { CharacterProfile } from '../types';
import { UserGroupIcon, LoadingSpinner, SparklesIcon, TrashIcon } from '../icons';

interface CharacterPanelProps {
  profiles: CharacterProfile[];
  onGenerate: (concept: string) => void;
  isLoading: boolean;
  className?: string;
  selectedProfileId: string | null;
  onSelectProfile: (id: string | null) => void;
  onDeleteProfile: (id: string) => void;
}

const ProfileDetail = ({ profile, onDelete }: { profile: CharacterProfile, onDelete: (id: string) => void }) => (
    <div className="bg-gray-800/50 p-4 rounded-lg relative">
        <button 
            onClick={() => onDelete(profile.id)}
            title="Delete Profile"
            className="absolute top-2 right-2 p-1.5 text-gray-400 hover:bg-red-900/50 hover:text-red-300 rounded-full transition-colors"
        >
            <TrashIcon className="h-5 w-5" />
        </button>
        {Object.entries(profile).filter(([key]) => key !== 'id' && key !== 'name').map(([key, value]) => (
            <div key={key} className="mb-3 last:mb-0">
                <h4 className="text-sm font-semibold text-indigo-300 capitalize">{key}</h4>
                <p className="text-gray-300 text-base">{value}</p>
            </div>
        ))}
    </div>
);

const EmptyState = ({ icon, title, subtitle }: { icon: React.ReactNode, title: string, subtitle: string }) => (
    <div className="flex flex-col items-center justify-center h-full text-center text-gray-500 p-4">
        <div className="p-8 border-2 border-dashed border-gray-700/50 rounded-2xl">
            {icon}
            <p className="mt-4 font-semibold text-gray-400">{title}</p>
            <p className="text-sm mt-1">{subtitle}</p>
        </div>
    </div>
);

export const CharacterPanel: React.FC<CharacterPanelProps> = ({ profiles, onGenerate, isLoading, className = '', selectedProfileId, onSelectProfile, onDeleteProfile }) => {
    const [concept, setConcept] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (concept.trim()) {
            onGenerate(concept);
            setConcept('');
        }
    };

    const selectedProfile = profiles.find(p => p.id === selectedProfileId);

    return (
        <div className={`flex h-full ${className}`}>
            <div className="w-1/3 border-r border-gray-700/50 flex flex-col p-4">
                <h3 className="text-lg font-semibold mb-4 text-gray-300">Generated Characters</h3>
                <div className="flex-grow overflow-y-auto space-y-2 pr-2 -mr-2">
                    {profiles.length > 0 ? (
                        profiles.map(profile => (
                            <button 
                                key={profile.id}
                                onClick={() => onSelectProfile(profile.id)}
                                className={`w-full text-left p-3 rounded-lg transition-colors ${selectedProfileId === profile.id ? 'bg-indigo-600/30 text-indigo-200' : 'bg-gray-800/60 hover:bg-gray-700/60 text-gray-300'}`}
                            >
                                <p className="font-semibold">{profile.name}</p>
                                <p className="text-xs text-gray-400">{profile.role}</p>
                            </button>
                        ))
                    ) : (
                        <EmptyState
                            icon={<UserGroupIcon className="h-12 w-12 mx-auto mb-2" />}
                            title="No characters yet."
                            subtitle="Use the form below to create one."
                        />
                    )}
                </div>
                 <form onSubmit={handleSubmit} className="mt-4 pt-4 border-t border-gray-700/50">
                    <input
                        type="text"
                        value={concept}
                        onChange={(e) => setConcept(e.target.value)}
                        placeholder="e.g., A rogue AI with a god complex"
                        className="w-full bg-gray-800 border border-gray-700 rounded-md px-3 py-2 text-gray-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
                    />
                    <button
                        type="submit"
                        disabled={isLoading || !concept.trim()}
                        className="w-full mt-2 flex items-center justify-center px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-indigo-500 disabled:bg-indigo-800 disabled:cursor-not-allowed transition-colors"
                    >
                        {isLoading ? <LoadingSpinner /> : <SparklesIcon className="h-5 w-5 mr-2" />}
                        {isLoading ? 'Generating...' : 'Generate Profile'}
                    </button>
                </form>
            </div>
            <div className="flex-1 flex flex-col p-8">
                <header className="mb-6 pb-4 border-b border-gray-700/50 flex-shrink-0">
                    <h2 className="text-3xl font-bold text-gray-100 font-lora">Character Profile</h2>
                    <p className="text-gray-400 mt-2">Flesh out your story's cast with detailed, AI-generated profiles.</p>
                </header>
                <div className="flex-1 overflow-y-auto">
                    {selectedProfile ? (
                        <div>
                            <h3 className="text-2xl font-bold text-sky-300 mb-4">{selectedProfile.name}</h3>
                            <ProfileDetail profile={selectedProfile} onDelete={onDeleteProfile} />
                        </div>
                    ) : (
                        <EmptyState
                            icon={<UserGroupIcon className="h-16 w-16 mx-auto mb-2" />}
                            title={profiles.length > 0 ? "Select a Character" : "Create Your First Character"}
                            subtitle={profiles.length > 0 ? "Choose a character from the list to see their profile." : "Use the form on the left to generate a new character profile."}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};
