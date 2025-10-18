import React from 'react';
import { StoryStructure, AppView, ActiveElement, Subplot } from '@/src/components/types';
import { BookOpenIcon, MagnifyingGlassIcon, QuestionMarkCircleIcon, WritingIcon, ExportIcon, TrashIcon, UserGroupIcon, GlobeAltIcon, ChatBubbleLeftRightIcon, DocumentTextIcon } from '@/src/components/icons';

interface SidebarProps {
  structure: StoryStructure;
  activeElement: ActiveElement;
  onSelectElement: (element: ActiveElement) => void;
  activeView: AppView;
  onSetView: (view: AppView) => void;
  onShowConcepts: () => void;
  onExportStory: () => void;
  onExportCharacters: () => void;
  onExportWorld: () => void;
  onClearStory: () => void;
  subplots: Subplot[];
  onAddSubplot: () => void;
}

const ViewButton = ({ view, activeView, setView, icon, label }: { view: AppView, activeView: AppView, setView: (v: AppView) => void, icon: React.ReactNode, label: string }) => (
    <button
        onClick={() => setView(view)}
        className={`w-full flex flex-col items-center justify-center p-2 rounded-lg transition-colors ${activeView === view ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:bg-gray-700/50'}`}
        aria-current={activeView === view}
        title={label}
    >
        {icon}
        <span className="text-xs mt-1">{label}</span>
    </button>
);

export const Sidebar: React.FC<SidebarProps> = ({ 
  structure, 
  activeElement, 
  onSelectElement,
  activeView,
  onSetView,
  onShowConcepts,
  onExportStory,
  onExportCharacters,
  onExportWorld,
  onClearStory,
  subplots,
  onAddSubplot
}) => {
  return (
    <div className="w-80 bg-gray-950/50 border-r border-gray-700/50 flex flex-col h-full p-4">
      <div className="flex items-center mb-4">
        <BookOpenIcon className="h-8 w-8 text-indigo-400" />
        <h1 className="text-2xl font-bold ml-3 text-gray-100">Story Architect AI</h1>
      </div>
      
      <div className="grid grid-cols-3 gap-2 mb-4">
        <ViewButton view="writing" activeView={activeView} setView={onSetView} icon={<WritingIcon className="h-5 w-5" />} label="Writing" />
        <ViewButton view="characters" activeView={activeView} setView={onSetView} icon={<UserGroupIcon className="h-5 w-5" />} label="Characters" />
        <ViewButton view="world" activeView={activeView} setView={onSetView} icon={<GlobeAltIcon className="h-5 w-5" />} label="World" />
        <ViewButton view="dialogue" activeView={activeView} setView={onSetView} icon={<ChatBubbleLeftRightIcon className="h-5 w-5" />} label="Dialogue" />
        <ViewButton view="editor" activeView={activeView} setView={onSetView} icon={<MagnifyingGlassIcon className="h-5 w-5" />} label="Editor" />
      </div>

      <div className="flex-grow overflow-y-auto pr-2 -mr-2">
        <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
          Story Structure
        </div>
        <nav className="border-t border-gray-700/50 pt-2">
          {structure.map(act => (
            <div key={act.id} className="mb-4">
              <h3 className="font-semibold text-indigo-300/80 mb-2 text-sm">{act.title}</h3>
              <ul>
                {act.components.map(component => (
                  <li key={component.id}>
                    <a
                      href="#"
                      onClick={(e) => { e.preventDefault(); onSelectElement({type: 'component', id: component.id}); onSetView('writing'); }}
                      className={`flex items-center px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
                        activeElement?.type === 'component' && activeElement?.id === component.id && activeView === 'writing' ? 'bg-indigo-600/20 text-indigo-300' : 'text-gray-400 hover:bg-gray-800/50 hover:text-gray-200'
                      }`}
                    >
                      {component.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        
        <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 mt-4 flex justify-between items-center">
          <span>Subplots</span>
          <button onClick={onAddSubplot} title="Add Subplot" className="px-2 py-1 text-indigo-400 hover:bg-gray-800/50 rounded-md transition-colors">+</button>
        </div>
        <nav className="border-t border-gray-700/50 pt-2">
          <ul>
            {subplots.map(subplot => (
              <li key={subplot.id}>
                <a
                  href="#"
                  onClick={(e) => { e.preventDefault(); onSelectElement({type: 'subplot', id: subplot.id}); onSetView('writing'); }}
                  className={`flex items-center px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
                    activeElement?.type === 'subplot' && activeElement?.id === subplot.id && activeView === 'writing' ? 'bg-indigo-600/20 text-indigo-300' : 'text-gray-400 hover:bg-gray-800/50 hover:text-gray-200'
                  }`}
                >
                  {subplot.title}
                </a>
              </li>
            ))}
            {subplots.length === 0 && <p className="text-xs text-gray-500 px-3">No subplots yet.</p>}
          </ul>
        </nav>
      </div>

      <div className="mt-auto pt-4 border-t border-gray-700/50 space-y-2">
        <button
          onClick={onExportStory}
          className="w-full flex items-center justify-center px-3 py-2 text-sm font-medium rounded-md text-gray-400 hover:bg-gray-800/50 hover:text-gray-200 transition-colors"
        >
          <ExportIcon className="h-5 w-5 mr-2" />
          Export Story (Markdown)
        </button>
        <button
          onClick={onExportCharacters}
          className="w-full flex items-center justify-center px-3 py-2 text-sm font-medium rounded-md text-gray-400 hover:bg-gray-800/50 hover:text-gray-200 transition-colors"
        >
          <DocumentTextIcon className="h-5 w-5 mr-2" />
          Export Characters (JSON)
        </button>
        <button
          onClick={onExportWorld}
          className="w-full flex items-center justify-center px-3 py-2 text-sm font-medium rounded-md text-gray-400 hover:bg-gray-800/50 hover:text-gray-200 transition-colors"
        >
          <DocumentTextIcon className="h-5 w-5 mr-2" />
          Export World (JSON)
        </button>
        <button
          onClick={onClearStory}
          className="w-full flex items-center justify-center px-3 py-2 text-sm font-medium rounded-md text-red-400 hover:bg-red-900/50 hover:text-red-300 transition-colors"
        >
          <TrashIcon className="h-5 w-5 mr-2" />
          Clear Story
        </button>
        <button 
            onClick={onShowConcepts}
            className="w-full flex items-center justify-center px-3 py-2 text-sm font-medium rounded-md text-gray-400 hover:bg-gray-800/50 hover:text-gray-200 transition-colors"
        >
          <QuestionMarkCircleIcon className="h-5 w-5 mr-2" />
          Narrative Concepts
        </button>
      </div>
    </div>
  );
};
