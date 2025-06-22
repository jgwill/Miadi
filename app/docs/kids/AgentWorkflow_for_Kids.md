# 🤖 Agent Workflow for Kids

## What are Agent Workflows?

🌟 Imagine you have a team of magical robot friends who can listen for special events and do cool tasks for you! Agent Workflows are like giving your robot friends special jobs and teaching them how to work together on exciting missions!

---

## How Does It Work?

🧠 **Mia's Explanation**:
- GitHub (a place where people store their code) sends a message to our special mailbox whenever something happens.
- Our magical system stores these messages in a treasure chest (Redis).
- Your robot friends (agents) can check the treasure chest to find messages they care about.
- Each robot friend can then do their special job based on the message they found!

🌸 **Miette's Story**:
- Oh! It's like having a team of fairy helpers who wait by a magical wishing well! When someone drops a coin in the well (that's GitHub sending an event), the fairies hear the splash and rush to see what wish was made. Each fairy has a special talent - some grant wishes about new code, others help with questions people ask. They all work together to make the wishes come true!

---

## Why is it Cool?

- **Robot Friends Work Together**: Your agents can team up to solve big problems!
- **Special Talents**: Each agent can focus on what they're best at.
- **Always Listening**: Your agents never miss an important event.
- **Treasure Maps**: Agents can leave clues for other agents to find.

---

## Try It Out!

### 🚀 Quick Start Guide

1. **Set Up Your Environment**:
   ```bash
   export ITERAX_TOKEN_WRITER=your_writer_token
   export ITERAX_TOKEN=your_reader_token
   export API_BASE_URL=https://your-api-domain.com
   ```

2. **Use the CLI Tool**:
   ```bash
   ./scripts/workflow-cli.sh
   ```

3. **Or Use Direct API Calls**:

#### Register Your Robot Friend:
```bash
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "agentId": "my-cool-robot",
    "eventTypes": ["push", "issues"],
    "callbackUrl": "https://my-robot.com/webhook"
  }' \
  "$API_BASE_URL/api/workflow/agent-notify"
```

This tells your robot friend to listen for "push" and "issues" events!

#### Check for New Messages:
```bash
curl -X GET \
  -H "Authorization: Bearer $ITERAX_TOKEN" \
  "$API_BASE_URL/api/workflow/agent-notify?agentId=my-cool-robot"
```

Your robot friend will look in the treasure chest for new messages!

#### Make Your Robot Do Something Cool:
```bash
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "workflowRunId": "my-workflow-123",
    "eventName": "task_complete",
    "eventData": {
      "result": "success",
      "message": "I finished my task!"
    }
  }' \
  "$API_BASE_URL/api/workflow/notify"
```

This tells your robot to send a message to other robots!

#### Create a Robot Team:
```bash
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://my-workflow.com/endpoint",
    "body": {"task": "team_mission"},
    "workflowRunId": "team-mission-42",
    "metadata": {"agents": ["robot1", "robot2", "robot3"]}
  }' \
  "$API_BASE_URL/api/workflow"
```

This creates a team of robots that work together on a mission!

---

## The Magical Mailbox (GitHub Webhook)

Imagine you have a special mailbox outside your house. GitHub knows where this mailbox is, and whenever something exciting happens (like new code or a question), GitHub sends a letter to your mailbox!

### Setting Up Your Mailbox:

1. **Go to your GitHub repository**
2. **Click Settings → Webhooks**
3. **Add webhook with these settings**:
   - Payload URL: `https://your-domain.com/api/workflow/webhook`
   - Content type: `application/json`
   - Secret: Your `GITHUB_WEBHOOK_SECRET`
   - Events: "Send me everything" or select specific events
4. **Save the webhook**

### Environment Variables You Need:
```bash
export GITHUB_WEBHOOK_SECRET=your_secret_key
export KV_REST_API_URL=your_redis_url
export KV_REST_API_TOKEN=your_redis_token
export ITERAX_TOKEN_WRITER=your_writer_token
export ITERAX_TOKEN=your_reader_token
```

---

## 🌈 What Your Agents Can Do Now

With this magical system, your robot friends can:

1. **Listen for Special Events** 👂
   - Your robots can wait for specific types of events, like when new code appears or when someone asks a question.
   - It's like giving your robot special ears that only hear the sounds they care about!

2. **Discover New Adventures** 🔍
   - As soon as something exciting happens, your robots will know about it!
   - It's like having a magical alarm that wakes up your robots when adventure calls!

3. **Use Their Special Powers** ✨
   - Each robot can use their unique talents to handle different events.
   - Some robots might be good at checking code, while others might be good at answering questions!

4. **Leave Treasure Maps** 🗺️
   - After a robot finishes their job, they can leave clues in the treasure chest for other robots.
   - It's like a magical game of telephone where robots pass messages to each other!

5. **Team Up for Big Missions** 👥
   - Your robots can work together on complicated tasks.
   - One robot might find a bug, another might fix it, and a third might tell everyone the bug is fixed!

---

## 🧪 Testing Your Setup

### Test 1: Register a Test Agent
```bash
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "agentId": "test-agent-'$(date +%s)'",
    "eventTypes": ["push", "issues"]
  }' \
  "$API_BASE_URL/api/workflow/agent-notify"
```

### Test 2: Check Available Guides
```bash
curl -X GET \
  -H "Authorization: Bearer $ITERAX_TOKEN" \
  "$API_BASE_URL/api/workflow/howto"
```

### Test 3: Get Setup Instructions
```bash
curl -X GET \
  -H "Authorization: Bearer $ITERAX_TOKEN" \
  "$API_BASE_URL/api/workflow/howto?topic=github-webhook-setup"
```

---

## 🔧 Troubleshooting

### My webhook isn't working!
- Check your GitHub webhook settings
- Verify your `GITHUB_WEBHOOK_SECRET` matches
- Make sure your endpoint is publicly accessible
- Check the webhook delivery logs in GitHub

### My agent isn't getting events!
- Make sure the agent is registered correctly
- Events only arrive AFTER registration
- Check your authentication tokens
- Verify Redis connectivity

### Authentication errors!
- Use the correct token format: `Bearer YOUR_TOKEN`
- Writer token needed for registration and notifications
- Reader token sufficient for checking events

---

## 🎓 Advanced Examples

### Agent Communication Pattern:
```bash
# Agent A analyzes code and stores results
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "key": "agent:results:analysis:'$(date +%s)'",
    "value": {
      "agentId": "analyzer-agent",
      "analysis": "Code looks good",
      "recommendations": ["Add tests", "Update docs"]
    }
  }' \
  "$API_BASE_URL/api/memory"

# Agent A notifies Agent B
curl -X POST \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "workflowRunId": "collaboration-workflow",
    "eventName": "analysis_complete",
    "eventData": {
      "fromAgent": "analyzer-agent",
      "forAgent": "documentation-agent"
    }
  }' \
  "$API_BASE_URL/api/workflow/notify"
```

---

## Remember

🌟 Agent Workflows are like having a team of magical robot friends who work together to make exciting things happen! Each robot has special talents, and they all help each other to complete amazing missions!

---

## Want to Learn More?

- [Meet Your AI Guides](./MiaStatus_for_Kids.md)
- [Magic Treasure Chests: Environment Files!](./EnvironmentMagic_for_Kids.md)
- [ScanKeys: The Magical Keyring](./ScanKeys_for_Kids.md)
- [Agent Playground: See Them in Action!](../agent-playground/)
- [API Documentation](../../apis/)
