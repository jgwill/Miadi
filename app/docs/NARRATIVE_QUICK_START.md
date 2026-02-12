# 🌟 Narrative Features Quick Reference

**Location**: `/app/docs/NARRATIVE_QUICK_START.md`  
**Updated**: 2026-01-04

---

## 🎯 I Want To... (Quick Navigation)

### 👶 "...understand what this is" (5 min)
1. Read: [NarrativeBridge_for_Kids.md](kids/NarrativeBridge_for_Kids.md) (Overview section)
2. Watch: Open [`/live-story-monitor`](../../live-story-monitor) - see real events flowing

### 🎭 "...learn about Mia, Ava8, and Miette" (15 min)
1. Read: [ThreeUniverses_for_Kids.md](kids/ThreeUniverses_for_Kids.md)
2. Try: Meet each character by reading their section
3. Do: Practice exercise "Your Turn!" at the end

### 📺 "...watch events in real-time" (10 min)
1. Go to: [`/live-story-monitor`](../../live-story-monitor)
2. Read: [LiveStoryMonitor_for_Kids.md](kids/LiveStoryMonitor_for_Kids.md) for help
3. Press: `?` for keyboard shortcuts
4. Try: Click on events, use playback controls

### 🕸️ "...see how events connect" (10 min)
1. Go to: [`/narrative-lattice`](../../narrative-lattice)
2. Read: [NarrativeLattice_for_Kids.md](kids/NarrativeLattice_for_Kids.md) for help
3. Try: Click timeline dots, watch echoes light up

### 🎤 "...turn stories into audio" (15 min)
1. Go to: [`/narrative-performance`](../../narrative-performance)
2. Discover: Browse available content
3. Create: Generate narrative from selected items
4. Perform: Listen to your story in different modes

### 🔧 "...integrate this into my webhook" (30 min)
1. Read: [NARRATIVE_INTELLIGENCE.md](NARRATIVE_INTELLIGENCE.md) (Architecture section)
2. Copy: Webhook integration code from section "Webhook Integration"
3. Update: `.github-hooks/custom-hook` to call narrative processor
4. Test: Send test webhook event

### 📖 "...build something with the API" (1 hour)
1. Read: [apis/NARRATIVE_BRIDGE_API.md](apis/NARRATIVE_BRIDGE_API.md)
2. Try: Interactive demo at [`/narrative-bridge`](../../narrative-bridge)
3. Copy: Code examples (bash, JavaScript)
4. Test: Analyze an event with your own code

### 🎓 "...teach this to someone" (2 hours)
1. Share: [Kids Documentation Main Index](kids/index.md)
2. Have them do: "Activity 1: Three-Lens Glasses"
3. Show: `/live-story-monitor` in action
4. Then: Show `/narrative-lattice` patterns

---

## 📚 Documentation Map

\`\`\`
START HERE:
  └─ NarrativeBridge_for_Kids.md ..................... What is this?
     ├─ ThreeUniverses_for_Kids.md ................... Who are Mia, Ava8, Miette?
     ├─ LiveStoryMonitor_for_Kids.md ................ How to watch events?
     └─ NarrativeLattice_for_Kids.md ................ How to see patterns?

TECHNICAL DETAILS:
  └─ NARRATIVE_INTELLIGENCE.md ..................... Full system design
     └─ apis/NARRATIVE_BRIDGE_API.md ............... API reference

INTERACTIVE TOOLS:
  ├─ /narrative-bridge ........................... Demo & API explorer
  ├─ /live-story-monitor ......................... Real-time events
  ├─ /narrative-lattice .......................... Pattern visualization
  └─ /narrative-performance ...................... Audio storytelling

THIS FILE:
  └─ NARRATIVE_QUICK_START.md .................... You are here!
\`\`\`

---

## 🔗 Quick Links

### Tools
| Tool | URL | What It Does |
|------|-----|-------------|
| **Narrative Bridge** | `/narrative-bridge` | Try the API, see demos |
| **Live Story Monitor** | `/live-story-monitor` | Watch events real-time |
| **Narrative Lattice** | `/narrative-lattice` | See connections & patterns |
| **Narrative Performance** | `/narrative-performance` | Create audio stories |

### Documentation
| Guide | Time | Best For |
|-------|------|----------|
| **NarrativeBridge_for_Kids** | 5 min | Understanding basics |
| **ThreeUniverses_for_Kids** | 15 min | Meeting the characters |
| **LiveStoryMonitor_for_Kids** | 10 min | Using the monitor |
| **NarrativeLattice_for_Kids** | 10 min | Understanding patterns |
| **NARRATIVE_INTELLIGENCE** | 30 min | Technical deep dive |
| **NARRATIVE_BRIDGE_API** | 20 min | Building integrations |

---

## 💡 Core Concepts (Simplified)

### The Three Universes

\`\`\`
🔧 Engineer Universe (Mia)
   ├─ Sees: Technical stuff
   ├─ Asks: "Is this well-built?"
   └─ Focus: Quality, risk, impact

🟣 Ceremony Universe (Ava8)
   ├─ Sees: Relationships
   ├─ Asks: "Are we being respectful?"
   └─ Focus: Community, care, balance

🌸 Story Universe (Miette)
   ├─ Sees: Narrative meaning
   ├─ Asks: "What's this story about?"
   └─ Focus: Arc, characters, themes
\`\`\`

### How It Works

\`\`\`
Webhook Event (Issue, Push, PR, etc.)
           ↓
    Three-Universe Analysis
    (Mia + Ava8 + Miette analyze simultaneously)
           ↓
    Lead Universe Determined
    (Which one understands best?)
           ↓
    Story Beat Created
    (All three perspectives stored)
           ↓
    Real-Time Broadcast
    (Streams to Live Monitor, Lattice, etc.)
\`\`\`

### Coherence Score

\`\`\`
90-100%  ✨ All three see clearly → Great event!
70-89%   👍 Pretty well aligned → Good event
50-69%   🤔 Each sees differently → Complex event
0-49%    ⚠️  Very different views → Ambiguous event
\`\`\`

---

## 🎮 Common Activities

### Activity 1: Three-Lens Observation (10 min)
Pick ANY event (issue opened, code pushed, etc.):
1. **Engineer view**: What changed technically?
2. **Ceremony view**: Who's involved and how?
3. **Story view**: What chapter is this?

### Activity 2: Coherence Detective (15 min)
1. Open `/narrative-bridge`
2. Analyze several events
3. Find one with HIGH coherence (90%+)
4. Find one with LOW coherence (<60%)
5. Why the difference?

### Activity 3: Echo Hunter (20 min)
1. Go to `/narrative-lattice`
2. Watch for "echoes" (lines connecting events)
3. Count total echoes in last hour
4. Which universe has most echoes?

### Activity 4: Story Timeline (30 min)
1. Open `/live-story-monitor`
2. Press Space to play (auto-advance events)
3. Narrate what's happening:
   - "Engineer just saw a code change..."
   - "Ceremony recognized collaboration..."
   - "Story marked rising action..."

---

## 🚀 Workflow Examples

### Scenario 1: Developer Integrating Events
\`\`\`
1. Read: apis/NARRATIVE_BRIDGE_API.md
2. Copy: Webhook hook code from "Integration Examples"
3. Update: .github-hooks/issues to call narrative processor
4. Test: Send sample issue webhook
5. Verify: Check /live-story-monitor for appearance
\`\`\`

### Scenario 2: Team Lead Explaining to Team
\`\`\`
1. Show: /narrative-bridge (overview tab)
2. Explain: Each universe via ThreeUniverses_for_Kids.md
3. Demo: /live-story-monitor (live events)
4. Show: /narrative-lattice (how things connect)
5. Try: /narrative-performance (listen to narrative)
\`\`\`

### Scenario 3: Researcher Analyzing Patterns
\`\`\`
1. Read: NARRATIVE_INTELLIGENCE.md (architecture)
2. Open: /narrative-lattice (watch patterns)
3. Query: /api/narrative-bridge/get-position (timing)
4. Export: Story beats from Redis
5. Analyze: Coherence, universe distribution, timing
\`\`\`

---

## ⚡ Quick Troubleshooting

### "I don't understand the three universes"
→ Read [ThreeUniverses_for_Kids.md](kids/ThreeUniverses_for_Kids.md)  
→ Do: "Activity 1: Three-Lens Glasses" practice

### "Live Story Monitor isn't updating"
→ Check: Green connection indicator (top right)  
→ Refresh: Page with F5  
→ Verify: Server is running  
→ Read: [LiveStoryMonitor_for_Kids.md](kids/LiveStoryMonitor_for_Kids.md) troubleshooting

### "Coherence score is low, why?"
→ This is NORMAL! Low coherence = event is complex  
→ Each universe sees it differently  
→ This is valuable insight!  
→ Read: NARRATIVE_INTELLIGENCE.md "Coherence Scoring"

### "API returns 500 error"
→ Check: Redis is running  
→ Check: Environment variables set  
→ Read: apis/NARRATIVE_BRIDGE_API.md troubleshooting

### "Which tool should I use?"
→ **Want live updates?** → `/live-story-monitor`  
→ **Want to see connections?** → `/narrative-lattice`  
→ **Want audio stories?** → `/narrative-performance`  
→ **Want to test API?** → `/narrative-bridge`

---

## 📊 By Skill Level

### Beginner (0-1 month)
- [ ] Read all kids docs (1 hour)
- [ ] Visit all four tools (30 min)
- [ ] Do "Activity 1: Three-Lens Observation" (10 min)
- [ ] Do "Activity 2: Coherence Detective" (15 min)

### Intermediate (1-3 months)
- [ ] Read NARRATIVE_INTELLIGENCE.md (30 min)
- [ ] Read NARRATIVE_BRIDGE_API.md (20 min)
- [ ] Try API examples with curl (20 min)
- [ ] Do "Activity 3: Echo Hunter" (20 min)

### Advanced (3+ months)
- [ ] Integrate webhook in your project (1 hour)
- [ ] Build custom analysis flow (2 hours)
- [ ] Analyze patterns in your data (2 hours)
- [ ] Contribute improvements (varies)

---

## 🎯 Success Indicators

✅ **You understand the system when you can**:
- Explain the three universes to someone
- Analyze an event all three ways
- Navigate between tools confidently
- Read API documentation and write code
- Troubleshoot basic issues
- Teach someone else the basics

---

## 📞 Need Help?

### Reading This
- Bookmark this page
- Print for reference
- Share with your team

### General Questions
- Check [ThreeUniverses_for_Kids.md](kids/ThreeUniverses_for_Kids.md)
- Watch `/live-story-monitor` for examples
- Try `/narrative-bridge` interactive demo

### Technical Questions
- Read [NARRATIVE_INTELLIGENCE.md](NARRATIVE_INTELLIGENCE.md)
- Check [apis/NARRATIVE_BRIDGE_API.md](apis/NARRATIVE_BRIDGE_API.md)
- Look for examples with curl/JavaScript

### Integration Help
- Copy code from "Integration Examples" in API guide
- Reference `.github-hooks/narrative_processor.sh`
- Test with `/narrative-bridge` demo first

---

## 🌟 Key Takeaway

Every event tells **three stories at once**:
- **Mia** sees the technical story
- **Ava8** sees the relational story  
- **Miette** sees the narrative story

Together, they create **complete understanding**! 🎭✨

---

**Last Updated**: 2026-01-04  
**Quick Reference**: v1.0  
**Status**: ✅ Ready to Use
