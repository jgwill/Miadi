import React from 'react';
import { MagnifyingGlassIcon, LoadingSpinner } from '../icons';

interface EditorPanelProps {
  onGetFeedback: () => void;
  feedback: string;
  isLoading: boolean;
  className?: string;
}

const formatFeedback = (text: string) => {
    return text
        .replace(/^#### (.*?)$/gm, '<h4 class="text-lg font-semibold text-sky-400 mt-4 mb-2">$1</h4>')
        .replace(/^### (.*?)$/gm, '<h3 class="text-xl font-bold text-sky-300 mt-6 mb-3">$1</h3>')
        .replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-gray-100">$1</strong>')
        .replace(/^\* (.*?)$/gm, '<li class="ml-4 list-disc">$1</li>');
};

const FeedbackSkeletonLoader = () => (
    <div className="space-y-5 animate-pulse">
        <div className="h-6 w-3/4 bg-gray-700/50 rounded"></div>
        <div className="space-y-3">
            <div className="h-4 bg-gray-700/50 rounded"></div>
            <div className="h-4 w-5/6 bg-gray-700/50 rounded"></div>
        </div>
        <div className="h-5 w-1/2 bg-gray-700/50 rounded pt-4"></div>
        <div className="space-y-3">
            <div className="h-4 bg-gray-700/50 rounded"></div>
            <div className="h-4 w-5/6 bg-gray-700/50 rounded"></div>
            <div className="h-4 w-4/6 bg-gray-700/50 rounded"></div>
        </div>
    </div>
)

export const EditorPanel: React.FC<EditorPanelProps> = ({ onGetFeedback, feedback, isLoading, className = '' }) => {
  return (
    <div className={`flex-1 flex flex-col p-8 ${className}`}>
      <header className="mb-6 pb-4 border-b border-gray-700/50 flex-shrink-0">
        <h2 className="text-3xl font-bold text-gray-100 font-lora">Developmental Editor</h2>
        <p className="text-gray-400 mt-2">Get professional-level feedback on your story's structure, pacing, characters, and themes. The AI will analyze your entire draft.</p>
      </header>
      
      <div className="mb-6 flex-shrink-0">
        <button
          onClick={onGetFeedback}
          disabled={isLoading}
          className="w-full max-w-sm mx-auto flex items-center justify-center px-6 py-3 bg-sky-600 text-white rounded-lg text-lg font-semibold hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-sky-500 disabled:bg-sky-800 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? <LoadingSpinner /> : <MagnifyingGlassIcon className="h-6 w-6 mr-3" />}
          {isLoading ? 'Analyzing Your Story...' : 'Get Developmental Feedback'}
        </button>
      </div>

      <div className="flex-1 bg-gray-950/70 border border-gray-700/50 rounded-lg p-6 overflow-y-auto min-h-0">
        <h3 className="text-xl font-semibold text-gray-300 mb-4">Feedback Report</h3>
        <div className="text-gray-300 font-lora leading-relaxed whitespace-pre-wrap">
          {isLoading ? (
            <FeedbackSkeletonLoader />
          ) : feedback ? (
            <div dangerouslySetInnerHTML={{ __html: formatFeedback(feedback) }} />
          ) : (
            <p className="text-gray-500">Your feedback report will appear here after analysis.</p>
          )}
        </div>
      </div>
    </div>
  );
};
