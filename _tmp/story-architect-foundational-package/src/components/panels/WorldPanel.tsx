import React, { useState, useEffect } from 'react';
import { WorldElement } from '../types';
import { GlobeAltIcon, LoadingSpinner, SparklesIcon, TrashIcon } from '../icons';

interface WorldPanelProps {
  elements: WorldElement[];
  onGenerate: (concept: string) => void;
  isLoading: boolean;
  className?: string;
  selectedElementId: string | null;
  onSelectElement: (id: string | null) => void;
  onDeleteElement: (id: string) => void;
}

const ElementDetail = ({ element, onDelete }: { element: WorldElement, onDelete: (id: string) => void }) => (
    <div className="bg-gray-800/50 p-4 rounded-lg relative">
        <button 
            onClick={() => onDelete(element.id)}
            title="Delete Element"
            className="absolute top-2 right-2 p-1.5 text-gray-400 hover:bg-red-900/50 hover:text-red-300 rounded-full transition-colors"
        >
            <TrashIcon className="h-5 w-5" />
        </button>
        <div className="mb-3">
            <h4 className="text-sm font-semibold text-indigo-300">Type</h4>
            <p className="text-gray-300 text-base">{element.type}</p>
        </div>
        <div className="mb-3">
            <h4 className="text-sm font-semibold text-indigo-300">Description</h4>
            <p className="text-gray-300 text-base whitespace-pre-wrap">{element.description}</p>
        </div>
        <div>
            <h4 className="text-sm font-semibold text-indigo-300">Significance</h4>
            <p className="text-gray-300 text-base whitespace-pre-wrap">{element.significance}</p>
        </div>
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

export const WorldPanel: React.FC<WorldPanelProps> = ({ elements, onGenerate, isLoading, className = '', selectedElementId, onSelectElement, onDeleteElement }) => {
    const [concept, setConcept] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (concept.trim()) {
            onGenerate(concept);
            setConcept('');
        }
    };

    const selectedElement = elements.find(el => el.id === selectedElementId);

    return (
        <div className={`flex h-full ${className}`}>
            <div className="w-1/3 border-r border-gray-700/50 flex flex-col p-4">
                <h3 className="text-lg font-semibold mb-4 text-gray-300">World Elements</h3>
                <div className="flex-grow overflow-y-auto space-y-2 pr-2 -mr-2">
                    {elements.length > 0 ? (
                        elements.map(element => (
                            <button
                                key={element.id}
                                onClick={() => onSelectElement(element.id)}
                                className={`w-full text-left p-3 rounded-lg transition-colors ${selectedElementId === element.id ? 'bg-indigo-600/30 text-indigo-200' : 'bg-gray-800/60 hover:bg-gray-700/60 text-gray-300'}`}
                            >
                                <p className="font-semibold">{element.name}</p>
                                <p className="text-xs text-gray-400">{element.type}</p>
                            </button>
                        ))
                    ) : (
                        <EmptyState
                            icon={<GlobeAltIcon className="h-12 w-12 mx-auto mb-2" />}
                            title="No world elements yet."
                            subtitle="Use the form below to create one."
                        />
                    )}
                </div>
                <form onSubmit={handleSubmit} className="mt-4 pt-4 border-t border-gray-700/50">
                    <input
                        type="text"
                        value={concept}
                        onChange={(e) => setConcept(e.target.value)}
                        placeholder="e.g., A forest where trees sing"
                        className="w-full bg-gray-800 border border-gray-700 rounded-md px-3 py-2 text-gray-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
                    />
                    <button
                        type="submit"
                        disabled={isLoading || !concept.trim()}
                        className="w-full mt-2 flex items-center justify-center px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-indigo-500 disabled:bg-indigo-800 disabled:cursor-not-allowed transition-colors"
                    >
                        {isLoading ? <LoadingSpinner /> : <SparklesIcon className="h-5 w-5 mr-2" />}
                        {isLoading ? 'Generating...' : 'Generate Element'}
                    </button>
                </form>
            </div>
            <div className="flex-1 flex flex-col p-8">
                <header className="mb-6 pb-4 border-b border-gray-700/50 flex-shrink-0">
                    <h2 className="text-3xl font-bold text-gray-100 font-lora">World-Building Assistant</h2>
                    <p className="text-gray-400 mt-2">Build a rich, believable world for your story, one element at a time.</p>
                </header>
                 <div className="flex-1 overflow-y-auto">
                    {selectedElement ? (
                        <div>
                            <h3 className="text-2xl font-bold text-sky-300 mb-4">{selectedElement.name}</h3>
                            <ElementDetail element={selectedElement} onDelete={onDeleteElement} />
                        </div>
                    ) : (
                       <EmptyState
                            icon={<GlobeAltIcon className="h-16 w-16 mx-auto mb-2" />}
                            title={elements.length > 0 ? "Select a World Element" : "Create Your First World Element"}
                            subtitle={elements.length > 0 ? "Choose an element from the list to see its details." : "Use the form on the left to generate a new world element."}
                        />
                    )}
                 </div>
            </div>
        </div>
    );
};
