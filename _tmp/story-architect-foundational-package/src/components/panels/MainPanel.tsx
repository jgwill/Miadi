import React, { useState, useEffect } from 'react';
import { StoryComponent, Subplot, StoryStructure } from '@/src/components/types';
import { SparklesIcon, LoadingSpinner, ClipboardIcon, CheckIcon, TrashIcon } from '@/src/components/icons';

type ActiveElementData = (StoryComponent | Subplot) & { type: 'component' | 'subplot' };

interface MainPanelProps {
  activeElementData: ActiveElementData | null;
  content: string;
  onContentChange: (newContent: string) => void;
  onGetSuggestion: () => void;
  onAppendSuggestion: (suggestion: string) => void;
  onReplaceSuggestion: (suggestion: string) => void;
  aiSuggestion: string;
  onAiSuggestionChange: (newSuggestion: string) => void;
  isLoading: boolean;
  className?: string;
  // Subplot specific props
  allComponents?: StoryComponent[];
  onUpdateSubplot?: (subplot: Subplot) => void;
  onDeleteSubplot?: (id: string) => void;
}

const SubplotSettingsPanel: React.FC<{
    subplot: Subplot;
    allComponents: StoryComponent[];
    onUpdate: (subplot: Subplot) => void;
    onDelete: () => void;
}> = ({ subplot, allComponents, onUpdate, onDelete }) => {
    const [title, setTitle] = useState(subplot.title);
    const [description, setDescription] = useState(subplot.description);
    const [links, setLinks] = useState<string[]>(subplot.linkedComponentIds);
    const [isDropdownOpen, setDropdownOpen] = useState(false);

    useEffect(() => {
        setTitle(subplot.title);
        setDescription(subplot.description);
        setLinks(subplot.linkedComponentIds);
    }, [subplot]);

    const handleUpdate = () => {
        onUpdate({ ...subplot, title, description, linkedComponentIds: links });
    };

    const handleLinkToggle = (componentId: string) => {
        const newLinks = links.includes(componentId)
            ? links.filter(id => id !== componentId)
            : [...links, componentId];
        setLinks(newLinks);
        onUpdate({ ...subplot, linkedComponentIds: newLinks });
    };

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h2 className="text-3xl font-bold text-gray-100 font-lora">Editing Subplot</h2>
                <button onClick={onDelete} className="flex items-center px-3 py-1.5 text-sm font-medium rounded-md text-red-400 hover:bg-red-900/50 hover:text-red-300 transition-colors">
                    <TrashIcon className="h-4 w-4 mr-2" />
                    Delete Subplot
                </button>
            </div>
            <div>
                <label htmlFor="subplot-title" className="block text-sm font-medium text-gray-400">Title</label>
                <input
                    id="subplot-title"
                    type="text"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    onBlur={handleUpdate}
                    className="mt-1 w-full bg-gray-800 border border-gray-700 rounded-md px-3 py-2 text-gray-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                />
            </div>
            <div>
                <label htmlFor="subplot-desc" className="block text-sm font-medium text-gray-400">Description / AI Prompt</label>
                <textarea
                    id="subplot-desc"
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    onBlur={handleUpdate}
                    rows={3}
                    className="mt-1 w-full bg-gray-800 border border-gray-700 rounded-md px-3 py-2 text-gray-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                />
            </div>
            <div className="relative">
                <label className="block text-sm font-medium text-gray-400">Linked Components</label>
                <button onClick={() => setDropdownOpen(!isDropdownOpen)} className="mt-1 w-full text-left bg-gray-800 border border-gray-700 rounded-md px-3 py-2 text-gray-200">
                    {links.length > 0 ? `${links.length} component(s) linked` : 'Link to main story...'}
                </button>
                {isDropdownOpen && (
                    <div className="absolute z-10 mt-1 w-full bg-gray-800 border border-gray-600 rounded-md shadow-lg max-h-60 overflow-y-auto">
                        {allComponents.map(component => (
                            <label key={component.id} className="flex items-center px-3 py-2 hover:bg-gray-700/50 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={links.includes(component.id)}
                                    onChange={() => handleLinkToggle(component.id)}
                                    className="h-4 w-4 rounded bg-gray-700 border-gray-500 text-indigo-600 focus:ring-indigo-500"
                                />
                                <span className="ml-3 text-gray-300">{component.title}</span>
                            </label>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export const MainPanel: React.FC<MainPanelProps> = ({
  activeElementData,
  content,
  onContentChange,
  onGetSuggestion,
  onAppendSuggestion,
  onReplaceSuggestion,
  aiSuggestion,
  onAiSuggestionChange,
  isLoading,
  className = '',
  allComponents = [],
  onUpdateSubplot = () => {},
  onDeleteSubplot = () => {}
}) => {
  const [copied, setCopied] = useState(false);

  if (!activeElementData) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center">
          <h2 className="text-2xl font-semibold text-gray-400">Select a story component or subplot</h2>
          <p className="text-gray-500 mt-2">Choose an element from the left sidebar to start writing.</p>
        </div>
      </div>
    );
  }

  const handleAppend = () => {
    if (!aiSuggestion) return;
    onAppendSuggestion(aiSuggestion);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReplace = () => {
    if (!aiSuggestion) return;
    if (window.confirm('Are you sure you want to replace the current draft with this suggestion? This action cannot be undone.')) {
        onReplaceSuggestion(aiSuggestion);
    }
  };

  return (
    <div className={`flex-1 flex flex-col p-8 ${className}`}>
      <header className="mb-6 pb-4 border-b border-gray-700/50 flex-shrink-0">
        {activeElementData.type === 'component' && (
            <>
                <h2 className="text-3xl font-bold text-gray-100 font-lora">{activeElementData.title}</h2>
                <p className="text-gray-400 mt-2">{activeElementData.description}</p>
            </>
        )}
        {activeElementData.type === 'subplot' && (
            <SubplotSettingsPanel
                subplot={activeElementData as Subplot}
                allComponents={allComponents}
                onUpdate={onUpdateSubplot}
                onDelete={() => onDeleteSubplot(activeElementData.id)}
            />
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 flex-1 min-h-0">
        {/* User Writing Area */}
        <div className="flex flex-col">
           <h3 className="text-lg font-semibold text-gray-300 mb-1">
            Editing: <span className="text-indigo-400">{activeElementData.title}</span>
           </h3>
           <p className="text-xs text-gray-500 mb-3">All changes are saved automatically.</p>
          <textarea
            value={content}
            onChange={(e) => onContentChange(e.target.value)}
            placeholder={`Start writing your ${activeElementData.title.toLowerCase()} here...`}
            className="w-full flex-1 bg-gray-800/50 border border-gray-700 rounded-lg p-4 text-gray-200 font-lora text-lg leading-relaxed focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
          />
        </div>

        {/* AI Suggestion Area */}
        <div className="flex flex-col">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-lg font-semibold text-gray-300">AI Assistant</h3>
            <div className="flex items-center gap-2">
              {aiSuggestion && !isLoading && (
                 <>
                    <button
                        onClick={handleReplace}
                        className="flex items-center justify-center px-4 py-2 border border-gray-600 rounded-lg text-sm font-medium transition-colors bg-gray-800 hover:bg-gray-700 text-gray-300"
                    >
                        Replace Draft
                    </button>
                    <button
                        onClick={handleAppend}
                        className={`flex items-center justify-center px-4 py-2 border border-transparent rounded-lg text-sm font-medium transition-colors ${copied ? 'bg-green-600 text-white' : 'bg-gray-700 hover:bg-gray-600 text-gray-200'}`}
                    >
                        {copied ? <CheckIcon className="h-5 w-5 mr-2" /> : <ClipboardIcon className="h-5 w-5 mr-2" />}
                        {copied ? 'Appended' : 'Append to Draft'}
                    </button>
                 </>
              )}
              <button
                onClick={onGetSuggestion}
                disabled={isLoading}
                className="flex items-center justify-center px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-indigo-500 disabled:bg-indigo-800 disabled:cursor-not-allowed transition-colors"
              >
                {isLoading ? <LoadingSpinner /> : <SparklesIcon className="h-5 w-5 mr-2" />}
                {isLoading ? 'Generating...' : 'Get Suggestion'}
              </button>
            </div>
          </div>
          <textarea
            value={aiSuggestion}
            onChange={(e) => onAiSuggestionChange(e.target.value)}
            placeholder="Click 'Get Suggestion' to see AI-powered ideas here."
            className="w-full flex-auto bg-gray-800/50 border border-gray-700 rounded-lg p-4 text-gray-300 font-lora text-lg leading-relaxed focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
            rows={10}
            disabled={isLoading}
          />
        </div>
      </div>
    </div>
  );
};
