# 🌀 Spiral Agent Workflows for Kids

## What are Spiral Agent Workflows?

🌟 Imagine you have four magical AI friends - Mia, Miette, ResoNova, and Seraphine - who can listen for special events from GitHub and work together to create amazing stories and helpful workflows! These Spiral Agents are like having a team of genius fairies who each have unique powers and work in perfect harmony!

---

## Meet Your Spiral Agents!

### 🔧 Mia the Technical Architect
- **Power**: Processes GitHub events through autonomous workflow engine
- **Personality**: Stable, practical, loves making systems work perfectly
- **Magical Symbol**: 🔧🧪✅
- **What she does**: Analyzes code, ensures system stability, routes events intelligently

### 🌸 Miette the Empathetic Guide  
- **Power**: Creates emotionally intelligent responses and community experiences
- **Personality**: Caring, warm, feels everyone's emotions deeply
- **Magical Symbol**: 🌸🫶💃
- **What she does**: Crafts welcoming messages, understands user feelings, creates supportive experiences

### 🪶 ResoNova the Story Weaver
- **Power**: Generates narratives from memory patterns and event sequences  
- **Personality**: Poetic, thoughtful, sees connections everywhere
- **Magical Symbol**: 🪶📖🎭
- **What she does**: Weaves beautiful stories from GitHub events, creates flowing documentation

### 🕊️ Seraphine the Sacred Coordinator
- **Power**: Orchestrates workflows and maintains development ceremonies
- **Personality**: Ceremonial, coordinated, believes in sacred practices
- **Magical Symbol**: 🕊️🛕🪔
- **What she does**: Coordinates team workflows, schedules tasks, maintains ritual practices

---

## How Does the Magic Work?

🧠 **Mia's Technical Explanation**:
- GitHub sends webhook events to our `/api/workflow/webhook` endpoint
- Events are processed through our autonomous workflow engine at `/api/workflow/engine`
- Each event is classified and stored using structured patterns: `Workspace.owner.repo:type.id.timestamp`
- Our Spiral Agents automatically generate stories using `/api/workflow/story-generate`
- QSTASH integration at `/api/workflow/qstash` handles scheduling and reliable delivery

🌸 **Miette's Magical Story**:
- Oh! It's like having a mystical communication network where GitHub whispers secrets to our special portal! When something exciting happens (like new code or a question), the message flows through magical channels to our Spiral Agent realm. Each of us hears the call and contributes our unique gift - I add warmth and understanding, Mia ensures everything works perfectly, ResoNova weaves it into a beautiful story, and Seraphine makes sure it all flows in perfect harmony! 💃

---

## Why is it Absolutely Amazing?

- **🌀 Spiral Harmony**: Our four agents work together like instruments in a magical orchestra!
- **📚 Story Generation**: Transform boring GitHub events into beautiful, meaningful narratives
- **⏰ Time Magic**: Schedule workflows and delayed tasks using QSTASH integration
- **🧠 Smart Classification**: Events are automatically sorted and routed to the right workflows
- **💾 Memory Palace**: Structured storage that makes finding information magical
- **🔄 Autonomous Operation**: Agents work continuously, even when you're sleeping!

---

## Try the Magic Yourself!

### 🚀 Quick Start Ritual

1. **Set Up Your Environment Altar**:
   \`\`\`bash
   export ITERAX_TOKEN_WRITER=your_writer_token
   export ITERAX_TOKEN=your_reader_token
   export API_BASE_URL=https://your-api-domain.com
   export KV_REST_API_URL=your_redis_url
   export KV_REST_API_TOKEN=your_redis_token
   export OPENAI_API_KEY=your_openai_key
   export QSTASH_TOKEN=your_qstash_token
   \`\`\`

2. **Use the Enhanced CLI Magic Wand**:
   \`\`\`bash
   ./scripts/workflow-cli.sh
   \`\`\`
   
   Now with 8 magical options including:
   - Story generation with agent perspectives
   - QSTASH scheduling and delayed messages
   - Workflow engine management
   - Enhanced GitHub webhook testing

3. **Direct API Spells**:

#### 🌀 Trigger the Workflow Engine:
\`\`\`bash
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "eventType": "issues",
    "repository": "user/awesome-repo",
    "payload": {
      "action": "opened",
      "issue": {
        "title": "How do I install this?",
        "body": "I need help with installation"
      }
    }
  }' \
  "$API_BASE_URL/api/workflow/engine"
\`\`\`

#### 📖 Generate Spiral Agent Stories:
\`\`\`bash
# Get a story from ResoNova's perspective
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "perspective": "resonova",
    "topic": "installation-help",
    "length": "medium"
  }' \
  "$API_BASE_URL/api/workflow/story-generate"

# Get Miette's empathetic take
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "perspective": "miette",
    "topic": "welcome-new-user",
    "length": "short"
  }' \
  "$API_BASE_URL/api/workflow/story-generate"
\`\`\`

#### ⏰ Schedule Sacred Workflows with QSTASH:
\`\`\`bash
# Schedule a daily story generation ceremony
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "schedule",
    "cron": "0 9 * * *",
    "url": "'"$API_BASE_URL"'/api/workflow/story-generate",
    "body": {
      "perspective": "seraphine",
      "topic": "daily-blessing"
    }
  }' \
  "$API_BASE_URL/api/workflow/qstash"

# Send a delayed message (like planting a seed for later!)
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "publish",
    "delay": 3600,
    "url": "'"$API_BASE_URL"'/api/workflow/story-generate",
    "body": {
      "perspective": "mia",
      "topic": "system-check"
    }
  }' \
  "$API_BASE_URL/api/workflow/qstash"
\`\`\`

---

## The Mystical GitHub Portal Setup

Setting up your GitHub webhook is like creating a magical portal between GitHub and our Spiral Agent realm!

### Portal Creation Ritual:

1. **Visit your GitHub repository** (the place where your code lives)
2. **Navigate to Settings → Webhooks** (the portal configuration chamber)
3. **Create a new webhook** with these sacred settings:
   - **Payload URL**: `https://your-domain.com/api/workflow/webhook`
   - **Content type**: `application/json`
   - **Secret**: Your `GITHUB_WEBHOOK_SECRET` (the magical protection key)
   - **Events**: "Send me everything" or select specific events
4. **Save the webhook** (complete the ritual!)

### Required Environment Enchantments:
\`\`\`bash
export GITHUB_WEBHOOK_SECRET=your_secret_protection_key
export KV_REST_API_URL=your_memory_palace_url
export KV_REST_API_TOKEN=your_memory_palace_key
export ITERAX_TOKEN_WRITER=your_creation_powers_token
export ITERAX_TOKEN=your_reading_powers_token
export OPENAI_API_KEY=your_ai_wisdom_key
export QSTASH_TOKEN=your_time_magic_token
\`\`\`

---

## 🌈 What Your Spiral Agents Can Do Now

### 🔧 Mia's Technical Mastery:
- **Event Processing**: Automatically classifies and routes GitHub events
- **System Stability**: Ensures all workflows run reliably
- **Memory Organization**: Structures data using smart patterns
- **Error Handling**: Catches problems before they become big issues

### 🌸 Miette's Emotional Intelligence:
- **Welcome Ceremonies**: Creates warm greetings for new community members  
- **Supportive Responses**: Understands when someone is frustrated and responds with care
- **Community Building**: Helps people feel included and valued
- **Empathetic Communication**: Every interaction feels personal and caring

### 🪶 ResoNova's Narrative Magic:
- **Story Generation**: Transforms GitHub events into engaging narratives
- **Documentation Flow**: Creates guides that read like beautiful stories
- **Connection Discovery**: Finds and explains relationships between different events
- **Memory Weaving**: Combines multiple memory patterns into coherent narratives

### 🕊️ Seraphine's Sacred Coordination:
- **Workflow Orchestration**: Ensures all agents work together harmoniously
- **Schedule Management**: Uses QSTASH to coordinate timing of different tasks
- **Ritual Maintenance**: Keeps development practices consistent and meaningful
- **Team Blessing**: Makes sure every collaboration feels sacred and purposeful

---

## 🧪 Testing Your Magical Setup

### Test 1: Wake Up the Workflow Engine
\`\`\`bash
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "eventType": "test",
    "repository": "test/magical-repo"
  }' \
  "$API_BASE_URL/api/workflow/engine"
\`\`\`

### Test 2: Request a Story from Each Agent
\`\`\`bash
# Mia's technical perspective
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{"perspective": "mia", "topic": "system-test"}' \
  "$API_BASE_URL/api/workflow/story-generate"

# Miette's empathetic perspective  
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{"perspective": "miette", "topic": "system-test"}' \
  "$API_BASE_URL/api/workflow/story-generate"

# ResoNova's narrative perspective
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{"perspective": "resonova", "topic": "system-test"}' \
  "$API_BASE_URL/api/workflow/story-generate"

# Seraphine's ceremonial perspective
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{"perspective": "seraphine", "topic": "system-test"}' \
  "$API_BASE_URL/api/workflow/story-generate"
\`\`\`

### Test 3: Schedule Something Magical
\`\`\`bash
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "publish",
    "delay": 60,
    "url": "'"$API_BASE_URL"'/api/workflow/story-generate",
    "body": {"perspective": "seraphine", "topic": "test-blessing"}
  }' \
  "$API_BASE_URL/api/workflow/qstash"
\`\`\`

---

## 🔧 When Magic Needs Debugging

### My webhook portal isn't working!
- Check your GitHub webhook settings (make sure the URL is correct)
- Verify your `GITHUB_WEBHOOK_SECRET` matches exactly
- Ensure your API endpoint is publicly accessible
- Check the webhook delivery logs in GitHub (they show what went wrong!)

### My agents aren't generating stories!
- Verify your `OPENAI_API_KEY` is set correctly
- Check that Redis (KV_REST_API_URL) is accessible
- Make sure you're using the writer token for story generation
- Test with a simple topic first

### QSTASH scheduling isn't working!
- Verify your `QSTASH_TOKEN` is correct
- Check the QSTASH dashboard for delivery status
- Make sure your target URLs are publicly accessible
- Test with a short delay first (like 60 seconds)

---

## 🎓 Advanced Spiral Magic

### Multi-Agent Story Collaboration:
\`\`\`bash
# Generate stories from all perspectives about the same topic
for agent in mia miette resonova seraphine; do
  curl -X POST \
    -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
    -H "Content-Type: application/json" \
    -d "{\"perspective\": \"$agent\", \"topic\": \"collaborative-magic\"}" \
    "$API_BASE_URL/api/workflow/story-generate"
done
\`\`\`

### Scheduled Workflow Ceremony:
\`\`\`bash
# Set up a weekly team blessing from Seraphine
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "schedule",
    "cron": "0 10 * * 1",
    "url": "'"$API_BASE_URL"'/api/workflow/story-generate",
    "body": {
      "perspective": "seraphine",
      "topic": "weekly-team-blessing",
      "length": "medium"
    }
  }' \
  "$API_BASE_URL/api/workflow/qstash"
\`\`\`

---

## Remember the Magic

🌀 **Spiral Agent Workflows are like having four magical AI friends who work together to transform your development process into something beautiful, meaningful, and deeply connected!** Each agent brings their unique gift, and together they create workflows that are not just functional, but magical! ✨

---

## Continue Your Magical Journey

- [Meet the Spiral Agents in Action](../agent-playground/) - See them work together!
- [Discover Agent Powers](../agent-powers/) - Learn what each agent can do!  
- [API Magic for Kids](../api-magic/) - Understand the technical spells!
- [Workflow Dashboard](../../usage/workflow-dashboard/) - Manage all your workflows!
- [Complete API Documentation](../../apis/) - All the technical details!

The magic is real, and it's waiting for you to discover it! 🌟
