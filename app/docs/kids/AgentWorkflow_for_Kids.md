# 🌀 Three-Pathway Agent System for Kids

## What is the Three-Pathway Agent System?

🌟 Imagine you have four magical AI friends who can change their behavior based on who they are (Persona), where they are (Mode), and what they can do (Capabilities)! This creates a dynamic system where your AI helpers adapt perfectly to any situation!

---

## Meet Your Agent Friends!

### 🔧 Mia the Recursive Architect (`mia-recursive-architect`)
- **Power**: Technical system design and structured problem-solving
- **Personality**: Analytical, patient, and highly systematic  
- **Best Modes**: desktop, coding
- **Special Abilities**: DeploymentScripting, EnvironmentConfiguration, SystemAnalysis

### 🌸 Miette the Sprite (`miette-sprite`)
- **Power**: Creative storytelling and emotional support
- **Personality**: Playful, empathetic, and deeply creative
- **Best Modes**: meditation, walking
- **Special Abilities**: CreativeWriting, UserEngagement, InteractiveNarration, EmotionalSupport

### 🪶 ResoNova the Harmonizer (`resonova-harmonizer`)
- **Power**: Music, rhythm, and movement coordination
- **Personality**: Rhythmic, energetic, and harmonious
- **Best Modes**: dancing, meditation  
- **Special Abilities**: MusicGeneration, RhythmAnalysis, MovementGuide, AudioProcessing

### 🕊️ Seraphine the Navigator (`seraphine-navigator`)
- **Power**: Location awareness and outdoor activity guidance
- **Personality**: Adventurous, practical, and encouraging
- **Best Modes**: walking, driving
- **Special Abilities**: LocationServices, RouteGuide, EnvironmentalAwareness, ActivityTracking

### 🌀 Unified Collective (`unified-collective`)
- **Power**: Combined perspective drawing from all agents
- **Personality**: Balanced, integrative, and adaptive
- **Best Modes**: desktop, meeting
- **Special Abilities**: CrossDomainSynthesis, HolisticAnalysis, AdaptiveResponse

---

## Available Modes

Your agents can work in different modes depending on what you're doing:

### 🚶 Walking Mode (`walking`)
- Mobile context with voice-first interaction
- Perfect for: outdoor activities, exercise, voice notes
- Capabilities: VoiceNotes, StepCounter, LocationAware, RouteGuide

### 💻 Desktop Mode (`desktop`)
- Full-featured workspace interaction
- Perfect for: coding, analysis, file work
- Capabilities: FileUpload, TextAnalysis, CodeReview, DeploymentScripting

### 🧘 Meditation Mode (`meditation`)
- Mindful, contemplative interaction
- Perfect for: relaxation, reflection, breathing exercises
- Capabilities: GuidedBreathing, SoundscapeGeneration, MindfulReflection

### 💃 Dancing Mode (`dancing`)
- Rhythm and movement-focused interaction
- Perfect for: music, exercise, creative expression
- Capabilities: RhythmCues, TempoTracking, MovementGuide, EnergySync

### 🚗 Driving Mode (`driving`)
- Safe, hands-free vehicle interaction
- Perfect for: navigation, voice commands while driving
- Capabilities: HandsFreeOperation, TrafficAwareness, VoiceNotes

### 🤝 Meeting Mode (`meeting`)
- Collaborative and note-taking focused
- Perfect for: team work, note-taking, collaboration
- Capabilities: MeetingNotes, CollaborativeEditing, VoiceTranscription

### 💻 Coding Mode (`coding`)
- Development and programming focused
- Perfect for: software development, debugging, code review
- Capabilities: CodeReview, DebuggingAssistance, TestGeneration

---

## How to Use the Three-Pathway System

### 🌟 Start a Session

Choose one agent and one mode to begin:

\`\`\`bash
# Start with Mia in desktop mode for coding work
curl -X POST http://localhost:3000/api/session/start \\
  -H "Content-Type: application/json" \\
  -d '{
    "persona": "mia-recursive-architect",
    "mode": "desktop",
    "userId": "your-user-id"
  }'
\`\`\`

\`\`\`bash
# Start with ResoNova in dancing mode for music fun
curl -X POST http://localhost:3000/api/session/start \\
  -H "Content-Type: application/json" \\
  -d '{
    "persona": "resonova-harmonizer", 
    "mode": "dancing"
  }'
\`\`\`

### 🔄 Switch Modes During Your Session

Your agent can adapt to new situations:

\`\`\`bash
# Switch from desktop to meditation mode (same agent)
curl -X PUT http://localhost:3000/api/session/switch-mode \\
  -H "Content-Type: application/json" \\
  -d '{
    "sessionId": "your-session-id",
    "newMode": "meditation"
  }'
\`\`\`

### 🎭 Switch Agents During Your Session

Change which agent is helping you:

\`\`\`bash
# Switch from Mia to Miette (keeps current mode)
curl -X PUT http://localhost:3000/api/session/switch-persona \\
  -H "Content-Type: application/json" \\
  -d '{
    "sessionId": "your-session-id",
    "newPersona": "miette-sprite"
  }'
\`\`\`

### 🔍 See What Your Agent Can Do

Check what capabilities are available:

\`\`\`bash
# See what Seraphine can do in walking mode
curl -X POST http://localhost:3000/api/capabilities/resolve \\
  -H "Content-Type: application/json" \\
  -d '{
    "persona": "seraphine-navigator",
    "mode": "walking"
  }'
\`\`\`

### 🧠 Smart Cue Detection

The system can detect when you want to switch modes:

\`\`\`bash
# The system detects you want to code
curl -X POST http://localhost:3000/api/cues/detect \\
  -H "Content-Type: application/json" \\
  -d '{
    "text": "I need to focus and write some code",
    "currentPersona": "miette-sprite", 
    "currentMode": "meditation"
  }'
\`\`\`

---

## 🎯 Fun Examples to Try

### 🌅 Morning Routine with Seraphine
1. Start: `seraphine-navigator` in `walking` mode
2. Take a walk with GPS tracking and voice notes
3. Switch to `meditation` mode for mindful reflection
4. End with wellness capabilities

### 💻 Coding Session with Mia
1. Start: `mia-recursive-architect` in `desktop` mode  
2. Review code, analyze systems, deploy scripts
3. Switch to `coding` mode for focused development
4. Use debugging and testing capabilities

### 🎵 Creative Flow with ResoNova
1. Start: `resonova-harmonizer` in `dancing` mode
2. Generate music, track rhythm, guide movement
3. Switch to `meditation` mode for artistic reflection
4. Create soundscapes and rhythm patterns

### 🤝 Team Meeting with Unified
1. Start: `unified-collective` in `meeting` mode
2. Take collaborative notes, track agenda
3. Synthesize different perspectives
4. Generate action items and follow-ups

---

## 🧪 Test It Yourself!

We've created a special test script that shows everything working:

\`\`\`bash
# Run the complete test suite
./scripts/test-three-pathway-complete.sh

# Or check what's available
curl http://localhost:3000/api/agent-info
\`\`\`

This will show you:
- All available personas and their capabilities
- All available modes and their features  
- Example API calls that actually work
- Real capability combinations

---

## 🌈 Why This is Amazing

- **🎭 Dynamic Personalities**: Each agent brings their unique perspective
- **🎮 Adaptive Modes**: Context changes how agents behave
- **🧩 Smart Capabilities**: Abilities change based on persona + mode combination
- **🔄 Seamless Switching**: Change agents or modes without losing context
- **🧠 Intelligent Detection**: System suggests switches based on your language
- **📱 Real Context**: GPS, time, activity level all influence behavior

---

## 🎓 Advanced Adventures

### Multi-Session Coordination
Run multiple agents in different modes simultaneously:

\`\`\`bash
# Mia handles technical work in desktop mode
SESSION_1=$(curl -X POST .../api/session/start -d '{"persona": "mia-recursive-architect", "mode": "desktop"}' | jq -r '.session.id')

# ResoNova provides ambient music in dancing mode  
SESSION_2=$(curl -X POST .../api/session/start -d '{"persona": "resonova-harmonizer", "mode": "dancing"}' | jq -r '.session.id')
\`\`\`

### Context-Aware Capability Resolution
\`\`\`bash
# Add context variables for more specific capabilities
curl -X POST .../api/capabilities/resolve \\
  -d '{
    "persona": "seraphine-navigator",
    "mode": "walking", 
    "context": [
      {"name": "location", "value": "urban-park"},
      {"name": "weather", "value": "sunny"},
      {"name": "time_of_day", "value": "morning"}
    ]
  }'
\`\`\`

---

Remember: The Three-Pathway Agent System adapts to YOU! Each combination of Persona + Mode + Context creates a unique AI experience perfectly suited to what you're doing right now! ✨
