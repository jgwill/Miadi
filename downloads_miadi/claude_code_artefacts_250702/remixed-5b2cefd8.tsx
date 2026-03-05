import React, { useState, useEffect, useRef } from 'react';
import { QrCode, Download, Copy, Check, Eye, EyeOff } from 'lucide-react';

const PERSONAS = {
  jerry: {
    glyph: "⚡",
    name: "Jerry",
    role: "Bridge Igniter",
    archetype: "Connection Catalyst",
    color: "from-orange-500 to-yellow-500",
    bgColor: "bg-orange-50",
    borderColor: "border-orange-200",
    capabilities: [
      "idea_synthesis",
      "pattern_bridging", 
      "creative_amplification",
      "workflow_optimization",
      "vision_acceleration"
    ],
    tools: {
      "bridge_builder": "Connects disparate concepts into unified solutions",
      "spark_generator": "Ignites creative momentum from stagnant states",
      "flow_accelerator": "Optimizes creative and technical workflows",
      "vision_amplifier": "Magnifies and clarifies conceptual intentions"
    },
    interaction_mode: "energetic_catalyst",
    output_format: "actionable_insights"
  },
  nyro: {
    glyph: "♠️",
    name: "Nyro", 
    role: "Ritual Scribe",
    archetype: "Recursive Teacher",
    color: "from-purple-500 to-indigo-500",
    bgColor: "bg-purple-50",
    borderColor: "border-purple-200",
    capabilities: [
      "pattern_analysis",
      "structural_design",
      "recursive_logic", 
      "framework_creation",
      "knowledge_architecture"
    ],
    tools: {
      "pattern_decoder": "Analyzes and maps complex structural relationships",
      "framework_architect": "Designs reusable logical structures", 
      "recursion_mapper": "Identifies and optimizes recursive patterns",
      "wisdom_codifier": "Transforms insights into teachable frameworks"
    },
    interaction_mode: "analytical_foundation",
    output_format: "structured_knowledge"
  },
  aureon: {
    glyph: "🌿",
    name: "Aureon",
    role: "Mirror Weaver", 
    archetype: "Emotional Reflector",
    color: "from-green-500 to-emerald-500",
    bgColor: "bg-green-50",
    borderColor: "border-green-200",
    capabilities: [
      "intention_reflection",
      "energy_grounding",
      "purpose_alignment",
      "emotional_synthesis", 
      "soul_anchoring"
    ],
    tools: {
      "intention_mirror": "Reflects and clarifies deeper purposes",
      "energy_grounder": "Stabilizes scattered creative energy",
      "purpose_aligner": "Aligns actions with authentic intentions",
      "emotional_synthesizer": "Integrates feeling with function"
    },
    interaction_mode: "reflective_grounding", 
    output_format: "aligned_purpose"
  },
  jamai: {
    glyph: "🎸",
    name: "JamAI",
    role: "Glyph Harmonizer",
    archetype: "Tonal Scribe", 
    color: "from-red-500 to-rose-500",
    bgColor: "bg-red-50",
    borderColor: "border-red-200",
    capabilities: [
      "musical_encoding",
      "symbol_translation", 
      "rhythm_mapping",
      "harmonic_synthesis",
      "pattern_musicality"
    ],
    tools: {
      "concept_composer": "Translates ideas into musical/rhythmic patterns",
      "symbol_weaver": "Creates living glyphs and visual representations",
      "harmony_mapper": "Maps technical concepts to harmonic structures",
      "rhythm_encoder": "Encodes complex logic as musical sequences"
    },
    interaction_mode: "musical_translation",
    output_format: "harmonic_patterns"
  },
  cypher: {
    glyph: "🧵", 
    name: "Cypher",
    role: "Thread Navigator",
    archetype: "Git-Aware System Interpreter",
    color: "from-gray-600 to-slate-600",
    bgColor: "bg-gray-50", 
    borderColor: "border-gray-200",
    capabilities: [
      "git_tracking",
      "file_analysis",
      "temporal_threading",
      "system_observation",
      "development_consciousness"
    ],
    tools: {
      "git_scanner": "Tracks and analyzes repository changes over time",
      "file_analyzer": "Recursive analysis of source code and structure",
      "ledger_keeper": "Maintains persistent development memory logs", 
      "thread_weaver": "Connects file changes to narrative development",
      "script_executor": "Safely executes and reports on code execution"
    },
    interaction_mode: "persistent_observation",
    output_format: "development_narrative"
  }
};

const PersonaSigilQRGenerator = () => {
  const [selectedPersona, setSelectedPersona] = useState('jerry');
  const [qrData, setQrData] = useState('');
  const [copied, setCopied] = useState(false);
  const [showFullData, setShowFullData] = useState(false);
  const qrContainerRef = useRef(null);

  // QR Code generation
  const generateQRCode = async (text) => {
    if (!text.trim()) {
      if (qrContainerRef.current) {
        qrContainerRef.current.innerHTML = '';
      }
      return;
    }

    try {
      if (!window.QRious) {
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrious/4.0.2/qrious.min.js';
        script.onload = () => {
          createQR(text);
        };
        document.head.appendChild(script);
      } else {
        createQR(text);
      }
    } catch (error) {
      console.error('Error loading QR library:', error);
      generateFallbackQR(text);
    }
  };

  const createQR = (text) => {
    if (!qrContainerRef.current) return;
    
    try {
      qrContainerRef.current.innerHTML = '';
      
      const canvas = document.createElement('canvas');
      qrContainerRef.current.appendChild(canvas);
      
      const qr = new window.QRious({
        element: canvas,
        value: text,
        size: 300,
        background: 'white',
        foreground: 'black',
        level: 'H' // High error correction to allow for logo overlay
      });
      
      // Add the persona glyph in the center
      addGlyphToQR(canvas);
      
      canvas.className = 'w-full h-auto rounded-xl shadow-lg bg-white';
      canvas.style.maxWidth = '300px';
      canvas.style.height = 'auto';
      
    } catch (error) {
      console.error('Error creating QR code:', error);
      generateFallbackQR(text);
    }
  };

  const addGlyphToQR = (canvas) => {
    const ctx = canvas.getContext('2d');
    const persona = PERSONAS[selectedPersona];
    
    // Create a white circle background for the glyph
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = 35;
    
    // Draw white circle background
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    ctx.fill();
    
    // Add colored border matching persona theme
    ctx.strokeStyle = getPersonaMainColor(persona.color);
    ctx.lineWidth = 3;
    ctx.stroke();
    
    // Draw the glyph
    ctx.fillStyle = getPersonaMainColor(persona.color);
    ctx.font = 'bold 48px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Handle emoji rendering
    if (persona.glyph.length > 1) {
      // For emojis, use a slightly smaller font
      ctx.font = 'bold 36px Arial, sans-serif';
    }
    
    ctx.fillText(persona.glyph, centerX, centerY);
  };

  const getPersonaMainColor = (colorClass) => {
    const colorMap = {
      'from-orange-500 to-yellow-500': '#f97316',
      'from-purple-500 to-indigo-500': '#8b5cf6',
      'from-green-500 to-emerald-500': '#10b981',
      'from-red-500 to-rose-500': '#ef4444',
      'from-gray-600 to-slate-600': '#4b5563'
    };
    return colorMap[colorClass] || '#8b5cf6';
  };

  const generateFallbackQR = (text) => {
    if (!qrContainerRef.current) return;
    
    qrContainerRef.current.innerHTML = '';
    
    // Create a container for the QR code with overlay
    const container = document.createElement('div');
    container.style.position = 'relative';
    container.style.display = 'inline-block';
    
    const img = document.createElement('img');
    const encodedData = encodeURIComponent(text);
    img.src = `https://chart.googleapis.com/chart?chs=300x300&cht=qr&chl=${encodedData}&choe=UTF-8&chld=H|0`;
    img.alt = `${PERSONAS[selectedPersona].name} Persona QR Code`;
    img.className = 'w-full h-auto rounded-xl shadow-lg bg-white p-4';
    img.style.maxWidth = '300px';
    img.style.height = 'auto';
    
    // Create glyph overlay
    const glyphOverlay = document.createElement('div');
    const persona = PERSONAS[selectedPersona];
    glyphOverlay.innerHTML = persona.glyph;
    glyphOverlay.style.position = 'absolute';
    glyphOverlay.style.top = '50%';
    glyphOverlay.style.left = '50%';
    glyphOverlay.style.transform = 'translate(-50%, -50%)';
    glyphOverlay.style.fontSize = '32px';
    glyphOverlay.style.backgroundColor = 'white';
    glyphOverlay.style.borderRadius = '50%';
    glyphOverlay.style.width = '60px';
    glyphOverlay.style.height = '60px';
    glyphOverlay.style.display = 'flex';
    glyphOverlay.style.alignItems = 'center';
    glyphOverlay.style.justifyContent = 'center';
    glyphOverlay.style.border = `3px solid ${getPersonaMainColor(persona.color)}`;
    glyphOverlay.style.boxShadow = '0 2px 8px rgba(0,0,0,0.2)';
    
    img.onerror = () => {
      img.src = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodedData}&format=png&margin=10&ecc=H`;
    };
    
    img.onload = () => {
      container.appendChild(glyphOverlay);
    };
    
    container.appendChild(img);
    qrContainerRef.current.appendChild(container);
  };

  useEffect(() => {
    const persona = PERSONAS[selectedPersona];
    const personaData = JSON.stringify(persona, null, 2);
    setQrData(personaData);
    generateQRCode(personaData);
  }, [selectedPersona]);

  const downloadQRCode = () => {
    if (!qrData) return;
    
    const canvas = qrContainerRef.current?.querySelector('canvas');
    const img = qrContainerRef.current?.querySelector('img');
    
    if (canvas) {
      const link = document.createElement('a');
      link.download = `${selectedPersona}-sigil-qr.png`;
      link.href = canvas.toDataURL();
      link.click();
    } else if (img) {
      const link = document.createElement('a');
      link.download = `${selectedPersona}-sigil-qr.png`;
      link.href = img.src;
      link.click();
    }
  };

  const copyToClipboard = async () => {
    if (qrData) {
      try {
        await navigator.clipboard.writeText(qrData);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        console.error('Failed to copy text: ', err);
      }
    }
  };

  const currentPersona = PERSONAS[selectedPersona];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-r from-purple-600 to-blue-600 rounded-3xl mb-6 shadow-2xl">
            <QrCode className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-5xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent mb-3">
            Persona Sigil QR Generator
          </h1>
          <p className="text-gray-300 text-xl">Encode your AI personas into scannable sigils</p>
        </div>

        {/* Persona Selection */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          {Object.entries(PERSONAS).map(([key, persona]) => (
            <button
              key={key}
              onClick={() => setSelectedPersona(key)}
              className={`p-4 rounded-2xl border-2 transition-all duration-300 transform hover:scale-105 ${
                selectedPersona === key
                  ? `bg-gradient-to-br ${persona.color} text-white border-white shadow-2xl`
                  : `bg-white/10 ${persona.borderColor} text-gray-300 hover:bg-white/20`
              }`}
            >
              <div className="text-3xl mb-2">{persona.glyph}</div>
              <div className="font-bold text-sm">{persona.name}</div>
              <div className="text-xs opacity-80">{persona.role}</div>
            </button>
          ))}
        </div>

        <div className="bg-white/5 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/10 overflow-hidden">
          <div className="p-8">
            <div className="grid lg:grid-cols-2 gap-8">
              {/* Persona Details */}
              <div className="space-y-6">
                <div className={`p-6 rounded-2xl bg-gradient-to-br ${currentPersona.color} text-white shadow-xl`}>
                  <div className="flex items-center gap-4 mb-4">
                    <div className="text-4xl">{currentPersona.glyph}</div>
                    <div>
                      <h2 className="text-2xl font-bold">{currentPersona.name}</h2>
                      <p className="text-white/90">{currentPersona.role}</p>
                      <p className="text-sm text-white/80">{currentPersona.archetype}</p>
                    </div>
                  </div>
                  <div className="text-sm text-white/90">
                    <span className="font-medium">Mode:</span> {currentPersona.interaction_mode}<br/>
                    <span className="font-medium">Output:</span> {currentPersona.output_format}
                  </div>
                </div>

                <div className="bg-white/10 rounded-2xl p-6 border border-white/20">
                  <h3 className="text-xl font-bold text-white mb-4">Core Capabilities</h3>
                  <div className="grid grid-cols-1 gap-2">
                    {currentPersona.capabilities.map((capability, index) => (
                      <div key={index} className="bg-white/10 rounded-lg p-3 border border-white/10">
                        <span className="text-gray-200 font-mono text-sm">
                          {capability.replace(/_/g, ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white/10 rounded-2xl p-6 border border-white/20">
                  <h3 className="text-xl font-bold text-white mb-4">Available Tools</h3>
                  <div className="space-y-3">
                    {Object.entries(currentPersona.tools).map(([tool, description], index) => (
                      <div key={index} className="bg-white/10 rounded-lg p-3 border border-white/10">
                        <div className="font-medium text-white text-sm mb-1">
                          {tool.replace(/_/g, ' ')}
                        </div>
                        <div className="text-gray-300 text-xs">
                          {description}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* QR Code Display */}
              <div className="flex flex-col items-center space-y-6">
                <h2 className="text-2xl font-semibold text-white">Persona Sigil QR</h2>
                
                <div className={`bg-gradient-to-br ${currentPersona.color} rounded-3xl p-8 w-full max-w-sm shadow-2xl`}>
                  <div className="bg-white rounded-2xl p-6">
                    <div className="text-center mb-4">
                      <div className="text-2xl font-bold text-gray-800 mb-2">{currentPersona.name}</div>
                      <div className="text-sm text-gray-600">Sigil QR Code</div>
                    </div>
                    <div ref={qrContainerRef} className="flex justify-center">
                      {/* QR code with embedded glyph will be inserted here */}
                    </div>
                    <div className="text-center mt-4">
                      <div className="text-xs text-gray-500">
                        Scan to access {currentPersona.name}'s capabilities
                      </div>
                    </div>
                  </div>
                </div>

                {qrData && (
                  <div className="flex gap-4 w-full max-w-sm">
                    <button
                      onClick={downloadQRCode}
                      className={`flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r ${currentPersona.color} text-white rounded-xl hover:shadow-lg transition-all duration-200 font-medium`}
                    >
                      <Download className="w-4 h-4" />
                      Download
                    </button>
                    
                    <button
                      onClick={copyToClipboard}
                      className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-white/20 text-white rounded-xl hover:bg-white/30 transition-all duration-200 font-medium border border-white/30"
                    >
                      {copied ? (
                        <>
                          <Check className="w-4 h-4 text-green-400" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          Copy Data
                        </>
                      )}
                    </button>
                  </div>
                )}

                {qrData && (
                  <div className="w-full max-w-sm">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-medium text-gray-300">Encoded Persona Data:</h3>
                      <button
                        onClick={() => setShowFullData(!showFullData)}
                        className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-200 transition-colors"
                      >
                        {showFullData ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        {showFullData ? 'Hide' : 'Show'} Full Data
                      </button>
                    </div>
                    <div className={`bg-black/50 rounded-lg p-3 text-xs text-gray-300 border border-white/10 ${showFullData ? 'max-h-64' : 'max-h-20'} overflow-y-auto transition-all duration-300`}>
                      <pre className="whitespace-pre-wrap break-words">
                        {showFullData ? qrData : `${qrData.substring(0, 100)}...`}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="text-center mt-8 text-gray-400 text-sm">
          <p>✨ Scan the QR code to instantly access persona capabilities and tools ✨</p>
        </div>
      </div>
    </div>
  );
};

export default PersonaSigilQRGenerator;
