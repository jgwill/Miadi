"use client";
import React from 'react';
import { Story } from '../types';
import { IMPORTED_STORIES } from '../constants';

const StoryDisplay: React.FC = () => {
  return (
    <div className="p-4 bg-neutral-800 shadow-xl rounded-lg h-full overflow-y-auto scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-neutral-800">
      <h2 className="text-xl font-semibold text-primary-400 mb-4 sticky top-0 bg-neutral-800 py-2 z-10">Imported Stories & Their Resonance</h2>
      <div className="space-y-6">
        {IMPORTED_STORIES.map((story, index) => (
          <div key={index} className="p-4 bg-neutral-700 rounded-lg shadow">
            <h3 className="text-lg font-semibold text-secondary-400 mb-2">{story.title}</h3>
            <div className="prose prose-sm prose-invert max-w-none">
                <p className="font-medium text-neutral-300">Story:</p>
                <p className="text-neutral-300">{story.importedStory}</p>
                <p className="font-medium text-neutral-300 mt-2">Resonance:</p>
                <p className="text-neutral-300">{story.resonance}</p>
                <p className="font-medium text-neutral-300 mt-2">Impact:</p>
                <p className="text-neutral-300">{story.impact}</p>
            </div>
          </div>
        ))}
         <div className="p-4 bg-neutral-700 rounded-lg shadow">
            <h3 className="text-lg font-semibold text-secondary-400 mb-2">Advanced Systems (Conceptual)</h3>
             <p className="text-neutral-300 text-sm">
                The narrative also describes advanced systems like Polyphonic Ritual Orchestration, Vocal Token System, and Mood Mapping. 
                These features would involve complex audio processing and AI integration, enhancing collaborative rituals and emotional expression.
                Conceptually, each agent possesses an `Agent.voiceProfile` (defining default voice ID, language, speed, pitch, volume) which serves as a foundational element for their vocal contributions within these advanced systems.
                In this demonstration, these systems are represented conceptually in the "Rituals & Audio" tab.
            </p>
         </div>
      </div>
    </div>
  );
};

export default StoryDisplay;