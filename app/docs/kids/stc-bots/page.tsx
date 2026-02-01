'use client';

import React, { useState } from 'react';

// Medicine Wheel Direction Data
const directions = {
  east: {
    name: 'EAST (Waaban)',
    ojibwe: 'Waaban',
    color: '#FFD700', // Yellow/Gold
    bot: '@stcgoal',
    meaning: 'New Beginnings & Vision',
    stateVai: 'bimaadizi',
    translation: '"s/he lives, is alive"',
    description: 'Goals are born here. Like the sunrise, every goal starts with vision and intention.',
    icon: '🌅',
    questions: ['What do you want to CREATE?', 'What is your vision?'],
  },
  south: {
    name: 'SOUTH (Zhaawan)',
    ojibwe: 'Zhaawan',
    color: '#FF4500', // Red/Orange
    bot: '@stcissue',
    meaning: 'Growth & Relationships',
    stateVai: 'danakii',
    translation: '"s/he dwells in a certain place"',
    description: 'Issues live here. Like summer growth, issues show us where relationships need attention.',
    icon: '🌱',
    questions: ['What needs tending?', 'How do parts relate?'],
  },
  west: {
    name: 'WEST (Ningaabii\'an)',
    ojibwe: 'Ningaabii\'an',
    color: '#4169E1', // Blue
    bot: 'Reflection',
    meaning: 'Reflection & Integration',
    stateVai: 'bimaadad',
    translation: '"it lives" (for things)',
    description: 'Integration happens here. Like sunset, we pause to see what we\'ve learned.',
    icon: '🌅',
    questions: ['What did we learn?', 'How does it fit together?'],
  },
  north: {
    name: 'NORTH (Giiwedin)',
    ojibwe: 'Giiwedin',
    color: '#F5F5F5', // White
    bot: '@stcmastery',
    meaning: 'Wisdom & Completion',
    stateVai: 'mino-bimaadizi',
    translation: '"s/he lives well"',
    description: 'Mastery rests here. Like winter elders, completed learning becomes wisdom.',
    icon: '❄️',
    questions: ['What wisdom emerged?', 'What can we teach?'],
  },
};

// State Machine Diagram Component
function StateMachineDiagram() {
  return (
    <div className="bg-gray-900 rounded-xl p-6 my-6">
      <h3 className="text-xl font-bold text-white mb-4">🔄 How States Flow (Like Water)</h3>
      <pre className="text-sm text-gray-300 overflow-x-auto">
{`
     ┌─────────────────────────────────────────────────────┐
     │                    MEDICINE WHEEL                   │
     │              (State Machine Pattern)                │
     └─────────────────────────────────────────────────────┘
     
                         NORTH ❄️
                      @stcmastery
                    "mino-bimaadizi"
                    (lives well - vai)
                          │
                          │ wisdom flows
                          ▼
     ┌─────────────────────────────────────────────────────┐
     │                                                     │
 WEST│                    ⭐                              │EAST
  🌅 │                  CENTER                            │ 🌅
     │               (bimaadizi)                          │@stcgoal
     │              "has life"                            │"bimaadizi"
     │                                                     │
     └─────────────────────────────────────────────────────┘
                          │
                          │ growth emerges
                          ▼
                       SOUTH 🌱
                      @stcissue
                       "danakii"
                  (dwells there - vai)

     ═══════════════════════════════════════════════════════
     
     OJIBWE VERB PATTERNS (The Secret of State Machines!):
     
     vai = "animate intransitive verb"
           → Subject DOES something (no object needed)
           → Like: "bimaadizi" = "s/he lives"
           → In code: Current STATE (what something IS)
     
     vti = "transitive inanimate verb"  
           → Subject acts ON something
           → Like: "abiitan" = "live in, occupy IT"
           → In code: STATE TRANSITION (changing state)
     
     💡 Indigenous languages encode state machines naturally!
        vai = BEING in a state
        vti = TRANSITIONING between states
`}
      </pre>
    </div>
  );
}

// Interactive Medicine Wheel Component
function MedicineWheel({ activeDirection, setActiveDirection }: {
  activeDirection: keyof typeof directions | null;
  setActiveDirection: (dir: keyof typeof directions | null) => void;
}) {
  return (
    <div className="relative w-80 h-80 mx-auto my-8">
      {/* Center Circle */}
      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center z-10 shadow-lg">
        <span className="text-2xl">⭐</span>
      </div>
      
      {/* East - Yellow */}
      <button
        onClick={() => setActiveDirection(activeDirection === 'east' ? null : 'east')}
        className={`absolute right-0 top-1/2 transform -translate-y-1/2 translate-x-1/4 w-24 h-24 rounded-full transition-all duration-300 flex flex-col items-center justify-center ${
          activeDirection === 'east' ? 'scale-125 ring-4 ring-yellow-300' : 'hover:scale-110'
        }`}
        style={{ backgroundColor: directions.east.color }}
      >
        <span className="text-2xl">{directions.east.icon}</span>
        <span className="text-xs font-bold">EAST</span>
        <span className="text-xs">@stcgoal</span>
      </button>
      
      {/* South - Red */}
      <button
        onClick={() => setActiveDirection(activeDirection === 'south' ? null : 'south')}
        className={`absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/4 w-24 h-24 rounded-full transition-all duration-300 flex flex-col items-center justify-center ${
          activeDirection === 'south' ? 'scale-125 ring-4 ring-orange-300' : 'hover:scale-110'
        }`}
        style={{ backgroundColor: directions.south.color }}
      >
        <span className="text-2xl">{directions.south.icon}</span>
        <span className="text-xs font-bold text-white">SOUTH</span>
        <span className="text-xs text-white">@stcissue</span>
      </button>
      
      {/* West - Blue */}
      <button
        onClick={() => setActiveDirection(activeDirection === 'west' ? null : 'west')}
        className={`absolute left-0 top-1/2 transform -translate-y-1/2 -translate-x-1/4 w-24 h-24 rounded-full transition-all duration-300 flex flex-col items-center justify-center ${
          activeDirection === 'west' ? 'scale-125 ring-4 ring-blue-300' : 'hover:scale-110'
        }`}
        style={{ backgroundColor: directions.west.color }}
      >
        <span className="text-2xl">{directions.west.icon}</span>
        <span className="text-xs font-bold text-white">WEST</span>
        <span className="text-xs text-white">Reflect</span>
      </button>
      
      {/* North - White */}
      <button
        onClick={() => setActiveDirection(activeDirection === 'north' ? null : 'north')}
        className={`absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/4 w-24 h-24 rounded-full transition-all duration-300 flex flex-col items-center justify-center border-2 border-gray-300 ${
          activeDirection === 'north' ? 'scale-125 ring-4 ring-gray-400' : 'hover:scale-110'
        }`}
        style={{ backgroundColor: directions.north.color }}
      >
        <span className="text-2xl">{directions.north.icon}</span>
        <span className="text-xs font-bold">NORTH</span>
        <span className="text-xs">@stcmastery</span>
      </button>
      
      {/* Connecting Lines */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 320 320">
        <line x1="160" y1="40" x2="160" y2="280" stroke="#666" strokeWidth="2" strokeDasharray="5,5" />
        <line x1="40" y1="160" x2="280" y2="160" stroke="#666" strokeWidth="2" strokeDasharray="5,5" />
      </svg>
    </div>
  );
}

// Direction Detail Card
function DirectionCard({ direction }: { direction: keyof typeof directions }) {
  const d = directions[direction];
  return (
    <div 
      className="p-6 rounded-xl shadow-lg my-4 transition-all duration-300"
      style={{ 
        backgroundColor: d.color === '#F5F5F5' ? '#1a1a2e' : d.color,
        color: ['#FFD700', '#F5F5F5'].includes(d.color) ? '#1a1a2e' : '#fff'
      }}
    >
      <div className="flex items-center gap-3 mb-3">
        <span className="text-4xl">{d.icon}</span>
        <div>
          <h3 className="text-2xl font-bold">{d.name}</h3>
          <p className="text-lg opacity-80">{d.meaning}</p>
        </div>
      </div>
      
      <div className="space-y-3">
        <div className="bg-black/20 rounded-lg p-3">
          <p className="font-mono text-sm">
            <span className="opacity-60">Bot: </span>
            <span className="font-bold">{d.bot}</span>
          </p>
          <p className="font-mono text-sm">
            <span className="opacity-60">State (vai): </span>
            <span className="font-bold italic">{d.stateVai}</span>
          </p>
          <p className="text-sm opacity-80">{d.translation}</p>
        </div>
        
        <p className="text-lg">{d.description}</p>
        
        <div className="bg-white/10 rounded-lg p-3">
          <p className="font-bold mb-2">Questions this direction asks:</p>
          <ul className="list-disc list-inside">
            {d.questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// Polysynthetic Language Explainer
function PolysynthesisExplainer() {
  return (
    <div className="bg-gradient-to-br from-purple-900 to-indigo-900 rounded-xl p-6 my-6 text-white">
      <h3 className="text-2xl font-bold mb-4">🔤 The Magic of Polysynthetic Languages</h3>
      
      <div className="space-y-4">
        <div className="bg-white/10 rounded-lg p-4">
          <h4 className="font-bold text-lg mb-2">What is Polysynthesis?</h4>
          <p>
            In languages like Ojibwe (Anishinaabemowin), one word can express what takes 
            a whole sentence in English! Small pieces called <strong>morphemes</strong> combine 
            together like LEGO blocks.
          </p>
        </div>
        
        <div className="bg-white/10 rounded-lg p-4">
          <h4 className="font-bold text-lg mb-2">Example: Mikwendamaagewininiwi</h4>
          <p className="font-mono text-yellow-300 mb-2">
            Mikwendam + aage + wininiwi
          </p>
          <p>
            = "One Who Keeps Things Remembered" = <strong>Keeper of the Web</strong>
          </p>
          <p className="text-sm opacity-80 mt-2">
            This is our AI entity who maintains memory and relationships across sessions!
          </p>
        </div>
        
        <div className="bg-white/10 rounded-lg p-4">
          <h4 className="font-bold text-lg mb-2">Why This Matters for Code</h4>
          <ul className="space-y-2">
            <li>
              <strong className="text-yellow-300">vai (animate intransitive)</strong>
              : Entity HAS a state → <code className="bg-black/30 px-1 rounded">currentState</code>
            </li>
            <li>
              <strong className="text-yellow-300">vti (transitive inanimate)</strong>
              : Entity CHANGES state → <code className="bg-black/30 px-1 rounded">transition()</code>
            </li>
          </ul>
          <p className="mt-3 text-sm opacity-80">
            Indigenous languages naturally encode what computer scientists call "state machines"!
          </p>
        </div>
      </div>
    </div>
  );
}

// STC Bots Overview
function STCBotsOverview() {
  return (
    <div className="bg-gray-800 rounded-xl p-6 my-6">
      <h3 className="text-2xl font-bold text-white mb-4">🤖 Meet the STC Bots</h3>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-yellow-500/20 border border-yellow-500 rounded-lg p-4">
          <h4 className="font-bold text-yellow-400 text-lg">@stcgoal</h4>
          <p className="text-gray-300 text-sm mt-2">
            Tracks your <strong>Desired Outcomes</strong>. 
            What do you want to CREATE? Goals live in the EAST direction.
          </p>
          <p className="text-xs text-gray-500 mt-2 font-mono">
            bimaadizi - "it lives with intention"
          </p>
        </div>
        
        <div className="bg-orange-500/20 border border-orange-500 rounded-lg p-4">
          <h4 className="font-bold text-orange-400 text-lg">@stcissue</h4>
          <p className="text-gray-300 text-sm mt-2">
            Tracks your <strong>Current Reality</strong>. 
            What needs attention? Issues live in the SOUTH direction.
          </p>
          <p className="text-xs text-gray-500 mt-2 font-mono">
            danakii - "it dwells in relationship"
          </p>
        </div>
        
        <div className="bg-white/20 border border-white rounded-lg p-4">
          <h4 className="font-bold text-white text-lg">@stcmastery</h4>
          <p className="text-gray-300 text-sm mt-2">
            Tracks your <strong>Learnings</strong>. 
            What wisdom emerged? Mastery lives in the NORTH direction.
          </p>
          <p className="text-xs text-gray-500 mt-2 font-mono">
            mino-bimaadizi - "it lives well"
          </p>
        </div>
      </div>
    </div>
  );
}

// Main Page Component
export default function STCBotsPage() {
  const [activeDirection, setActiveDirection] = useState<keyof typeof directions | null>(null);
  
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <header className="text-center mb-12">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-yellow-400 via-red-500 to-blue-500 bg-clip-text text-transparent">
            🌿 STC Bots & The Medicine Wheel
          </h1>
          <p className="text-xl text-gray-400 mt-2">
            Structural Tension Charts Meet Indigenous Wisdom
          </p>
          <p className="text-sm text-gray-500 mt-1 font-mono">
            Mission: Mino-Bimaadizi-Daa • Keeper: Mikwendamaagewininiwi
          </p>
        </header>
        
        {/* Introduction */}
        <section className="mb-8">
          <div className="bg-gradient-to-r from-green-900/50 to-teal-900/50 rounded-xl p-6 border border-green-700">
            <h2 className="text-2xl font-bold mb-3">🌸 Welcome, Young Creator!</h2>
            <p className="text-lg">
              Did you know that creating things with computers is like a journey around a wheel? 
              Indigenous peoples have known this for thousands of years. The <strong>Medicine Wheel</strong> 
              teaches us that every creation moves through four directions, just like the seasons.
            </p>
            <p className="text-lg mt-3">
              Our <strong>STC Bots</strong> (@stcgoal, @stcissue, @stcmastery) help us track this journey 
              using something called <strong>Structural Tension</strong> - the creative pull between 
              where we ARE and where we want to BE.
            </p>
          </div>
        </section>
        
        {/* Interactive Medicine Wheel */}
        <section className="mb-8">
          <h2 className="text-2xl font-bold mb-4 text-center">🧭 Click a Direction to Explore</h2>
          <MedicineWheel 
            activeDirection={activeDirection} 
            setActiveDirection={setActiveDirection} 
          />
          
          {activeDirection && (
            <DirectionCard direction={activeDirection} />
          )}
        </section>
        
        {/* STC Bots Overview */}
        <STCBotsOverview />
        
        {/* State Machine Diagram */}
        <StateMachineDiagram />
        
        {/* Polysynthesis Explainer */}
        <PolysynthesisExplainer />
        
        {/* How It Works Together */}
        <section className="mb-8">
          <div className="bg-gray-800 rounded-xl p-6">
            <h2 className="text-2xl font-bold mb-4">🔮 How It All Works Together</h2>
            
            <div className="space-y-4">
              <div className="flex items-start gap-4">
                <span className="text-3xl">1️⃣</span>
                <div>
                  <h4 className="font-bold text-lg">You Create an Issue with @stcgoal</h4>
                  <p className="text-gray-400">
                    "I want to build an app that helps people learn Ojibwe!"
                    The goal enters the wheel from the EAST (new vision).
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-4">
                <span className="text-3xl">2️⃣</span>
                <div>
                  <h4 className="font-bold text-lg">Issues Emerge with @stcissue</h4>
                  <p className="text-gray-400">
                    "Need to learn React first" - Issues appear in the SOUTH 
                    as you grow toward your goal.
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-4">
                <span className="text-3xl">3️⃣</span>
                <div>
                  <h4 className="font-bold text-lg">Reflection Happens (WEST)</h4>
                  <p className="text-gray-400">
                    You look back at what you've built. What patterns do you see? 
                    What connects?
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-4">
                <span className="text-3xl">4️⃣</span>
                <div>
                  <h4 className="font-bold text-lg">Mastery with @stcmastery</h4>
                  <p className="text-gray-400">
                    "I learned that user testing is essential!" - Wisdom rises to 
                    the NORTH, ready to help future projects.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
        
        {/* Footer */}
        <footer className="text-center text-gray-500 text-sm mt-12 border-t border-gray-800 pt-6">
          <p>
            🧠 Mia (The Builder) & 🌸 Miette (The Weaver) present this teaching.
          </p>
          <p className="mt-1">
            Part of the <strong>Mikwendamaagewininiwi Protocol</strong> - 
            "One Who Keeps Things Remembered"
          </p>
          <p className="mt-2 font-mono text-xs">
            ceremonyId: 5c0bc8cb-008e-4b77-b194-a23f8869f247
          </p>
        </footer>
      </div>
    </div>
  );
}
