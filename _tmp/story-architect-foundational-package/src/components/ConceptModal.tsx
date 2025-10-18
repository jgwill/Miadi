import React from 'react';
import { NARRATIVE_CONCEPTS_CONTENT } from '@/src/constants';

interface ConceptModalProps {
  onClose: () => void;
}

export const ConceptModal: React.FC<ConceptModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div 
        className="bg-gray-900 border border-gray-700 rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto p-8 shadow-2xl fade-in"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-between items-start">
            <div className="prose prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: NARRATIVE_CONCEPTS_CONTENT }} />
            <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors ml-4 -mt-2 -mr-2 p-2 rounded-full">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
            </button>
        </div>
      </div>
    </div>
  );
};
