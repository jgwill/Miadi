"use client";
import React, { useState, useEffect, useCallback } from 'react';
import { Agent, VoiceProfile } from '../types';
import PlayIcon from './icons/PlayIcon'; // Import the PlayIcon

interface VoiceProfileEditorProps {
  agent: Agent;
  onSave: (updatedProfile: VoiceProfile) => void;
  onCancel: () => void;
}

const getDefaultVoiceProfileForEditor = (existingProfile?: VoiceProfile): VoiceProfile => ({
  voiceId: existingProfile?.voiceId || "default-voice-id",
  defaultLanguage: existingProfile?.defaultLanguage || "en-US",
  defaultSpeed: existingProfile?.defaultSpeed ?? 1.0,
  defaultPitch: existingProfile?.defaultPitch ?? 0,
  defaultVolume: existingProfile?.defaultVolume ?? 1.0,
});

const VoiceProfileEditor: React.FC<VoiceProfileEditorProps> = ({ agent, onSave, onCancel }) => {
  const [profile, setProfile] = useState<VoiceProfile>(getDefaultVoiceProfileForEditor(agent.voiceProfile));
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isLoadingVoices, setIsLoadingVoices] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);

  const populateVoiceList = useCallback(() => {
    const voices = speechSynthesis.getVoices();
    if (voices.length > 0) {
      setAvailableVoices(voices);
      setIsLoadingVoices(false);
    }
  }, []);

  useEffect(() => {
    populateVoiceList();
    if (speechSynthesis.onvoiceschanged !== undefined) {
      speechSynthesis.onvoiceschanged = populateVoiceList;
    }
    // Initial check in case voices are already loaded
     const initialVoices = speechSynthesis.getVoices();
     if (initialVoices.length > 0) {
        setAvailableVoices(initialVoices);
        setIsLoadingVoices(false);
     }
    return () => {
      speechSynthesis.onvoiceschanged = null;
      speechSynthesis.cancel(); // Cancel any ongoing speech when component unmounts
    };
  }, [populateVoiceList]);

  useEffect(() => {
    setProfile(getDefaultVoiceProfileForEditor(agent.voiceProfile));
  }, [agent.voiceProfile]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    let processedValue: string | number = value;
    if (name === 'defaultSpeed' || name === 'defaultPitch' || name === 'defaultVolume') {
      processedValue = parseFloat(value);
    }
    setProfile(prev => ({ ...prev, [name]: processedValue }));
  };
  
  const handleSliderChange = (name: keyof VoiceProfile, value: number) => {
    setProfile(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    speechSynthesis.cancel(); // Cancel any speech before saving
    const finalProfile: VoiceProfile = {
        ...profile,
        defaultSpeed: Number(profile.defaultSpeed),
        defaultPitch: Number(profile.defaultPitch),
        defaultVolume: Number(profile.defaultVolume),
    };
    onSave(finalProfile);
  };

  const handlePlaySample = () => {
    if (isLoadingVoices || isPlaying) return;

    speechSynthesis.cancel(); // Cancel any previous speech
    setIsPlaying(true);

    const utterance = new SpeechSynthesisUtterance(`Hello, I am ${agent.name.split(',')[0]}. This is a test of my voice configuration.`);
    
    let voiceToUse: SpeechSynthesisVoice | null = null;

    // 1. Try to find a voice matching the selected voiceId (which should be a voice.name from the dropdown)
    if (profile.voiceId && profile.voiceId !== "default-voice-id") {
        voiceToUse = availableVoices.find(v => v.name === profile.voiceId) || null;
    }

    // 2. If no specific voice found by name, and language is set, try to find a default or any voice for that language
    if (!voiceToUse && profile.defaultLanguage) {
        voiceToUse = availableVoices.find(v => v.lang.startsWith(profile.defaultLanguage!) && v.default) || // Prefer default for the lang
                     availableVoices.find(v => v.lang.startsWith(profile.defaultLanguage!)) || // Any voice for the lang
                     null;
    }
    
    // 3. Set the voice and language on the utterance
    if (voiceToUse) {
        utterance.voice = voiceToUse;
        utterance.lang = voiceToUse.lang; // Important: Match lang to the actual voice used
    } else if (profile.defaultLanguage) {
        // 4. If no specific voice object, but language is set, let browser pick based on lang
        utterance.lang = profile.defaultLanguage;
    } else {
        // 5. Absolute fallback if no language is specified at all
        utterance.lang = 'en-US'; 
    }

    // Set other parameters
    utterance.rate = Number(profile.defaultSpeed); 
    utterance.pitch = Math.max(0, Math.min(2, (profile.defaultPitch + 20) / 20)); 
    utterance.volume = Number(profile.defaultVolume);

    utterance.onend = () => setIsPlaying(false);
    utterance.onerror = (event) => {
      console.error("Speech synthesis error:", event.error);
      // Consider adding a user notification here if addNotification from MessageContext were available
      setIsPlaying(false);
    };
    
    speechSynthesis.speak(utterance);
  };

  return (
    <div className="fixed inset-0 bg-neutral-900 bg-opacity-75 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <form onSubmit={handleSubmit} className="bg-neutral-800 p-6 rounded-lg shadow-2xl w-full max-w-lg space-y-4 border border-neutral-700">
        <h3 className="text-xl font-semibold text-primary-400 mb-1">Edit Voice Profile for {agent.name.split(',')[0]}</h3>
        
        <div>
          <label htmlFor="voiceId" className="block text-sm font-medium text-neutral-300">Voice ID (or select from browser)</label>
          <input
            type="text"
            name="voiceId"
            id="voiceId"
            value={profile.voiceId}
            onChange={handleChange}
            placeholder="e.g., Google US English, Microsoft David"
            className="mt-1 block w-full bg-neutral-700 border-neutral-600 rounded-md shadow-sm p-2 text-sm focus:border-primary-500 focus:ring-primary-500"
          />
           {availableVoices.length > 0 && (
            <select
                name="voiceId"
                value={profile.voiceId}
                onChange={handleChange}
                className="mt-1 block w-full bg-neutral-700 border-neutral-600 rounded-md shadow-sm p-2 text-sm focus:border-primary-500 focus:ring-primary-500"
            >
                <option value="default-voice-id">Browser Default for Language</option>
                {availableVoices.map(voice => (
                    <option key={voice.voiceURI || voice.name} value={voice.name}>
                        {voice.name} ({voice.lang}) {voice.default ? '[Default]' : ''}
                    </option>
                ))}
            </select>
           )}
           {isLoadingVoices && <p className="text-xs text-neutral-400 mt-1">Loading system voices...</p>}
        </div>

        <div>
          <label htmlFor="defaultLanguage" className="block text-sm font-medium text-neutral-300">Default Language (e.g., en-US, fr-FR)</label>
          <input
            type="text"
            name="defaultLanguage"
            id="defaultLanguage"
            value={profile.defaultLanguage || ''}
            onChange={handleChange}
            placeholder="ISO language code (e.g., en-GB)"
            className="mt-1 block w-full bg-neutral-700 border-neutral-600 rounded-md shadow-sm p-2 text-sm focus:border-primary-500 focus:ring-primary-500"
          />
        </div>

        <div>
          <label htmlFor="defaultSpeed" className="block text-sm font-medium text-neutral-300">Default Speed ({profile.defaultSpeed.toFixed(2)})</label>
          <input
            type="range"
            name="defaultSpeed"
            id="defaultSpeed"
            min="0.25" max="3.0" step="0.05"
            value={profile.defaultSpeed}
            onChange={(e) => handleSliderChange('defaultSpeed', parseFloat(e.target.value))}
            className="mt-1 block w-full h-2 bg-neutral-600 rounded-lg appearance-none cursor-pointer accent-primary-500"
          />
        </div>

        <div>
          <label htmlFor="defaultPitch" className="block text-sm font-medium text-neutral-300">Default Pitch ({profile.defaultPitch})</label>
          <input
            type="range"
            name="defaultPitch"
            id="defaultPitch"
            min="-20" max="20" step="1"
            value={profile.defaultPitch}
            onChange={(e) => handleSliderChange('defaultPitch', parseInt(e.target.value, 10))}
            className="mt-1 block w-full h-2 bg-neutral-600 rounded-lg appearance-none cursor-pointer accent-primary-500"
          />
        </div>

        <div>
          <label htmlFor="defaultVolume" className="block text-sm font-medium text-neutral-300">Default Volume ({profile.defaultVolume.toFixed(2)})</label>
          <input
            type="range"
            name="defaultVolume"
            id="defaultVolume"
            min="0.0" max="1.0" step="0.05"
            value={profile.defaultVolume}
            onChange={(e) => handleSliderChange('defaultVolume', parseFloat(e.target.value))}
            className="mt-1 block w-full h-2 bg-neutral-600 rounded-lg appearance-none cursor-pointer accent-primary-500"
          />
        </div>
        
        <div className="flex justify-between items-center space-x-3 pt-2">
            <button
                type="button"
                onClick={handlePlaySample}
                disabled={isLoadingVoices || isPlaying}
                className="px-4 py-2 text-sm font-medium text-white bg-secondary-600 rounded-md hover:bg-secondary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-neutral-800 focus:ring-secondary-500 disabled:opacity-50 flex items-center"
            >
                <PlayIcon className="w-4 h-4 mr-2" />
                {isPlaying ? 'Playing...' : 'Play Sample'}
            </button>
            <div className="flex space-x-3">
                <button
                    type="button"
                    onClick={() => { speechSynthesis.cancel(); onCancel(); }}
                    className="px-4 py-2 text-sm font-medium text-neutral-300 bg-neutral-700 rounded-md hover:bg-neutral-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-neutral-800 focus:ring-neutral-500"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-neutral-800 focus:ring-primary-500"
                >
                    Save Profile
                </button>
            </div>
        </div>
      </form>
    </div>
  );
};

export default VoiceProfileEditor;
