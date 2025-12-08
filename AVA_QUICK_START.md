# 🌟 Ava Discussion Page - Quick Start Guide

## Access the Page
```
http://localhost:3335/ava
```

## Setup (One-time)

### 1. Configure API Key
Add to `/a/src/Miadi-18/.env.local`:
```
ANTHROPIC_API_KEY=sk-ant-your-key-here
```

### 2. Verify Running
```bash
# Check Miadi-18 is running on port 3335
curl http://localhost:3335/ava
```

## How to Use

### 1. Select Discussion Thread
Choose from sidebar:
- **General Discussion** - Everyday topics
- **Sacred Dialogue** - Spiritual exploration
- **Creative Expression** - Artistic collaboration
- **Ceremonial Wisdom** - Ritual and practice

### 2. Type Your Message
```
"What brings you peace?"
```

### 3. Send (✨ button)
Wait for Ava's response

### 4. Continue Conversation
Each message remembers the previous ones

### 5. Switch Threads
Click another thread to start fresh in that space

## API Direct Access

### Test with cURL
```bash
curl -X POST http://localhost:3335/api/ava/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Hello Ava",
    "memoryKey": "general",
    "conversationHistory": []
  }'
```

### Expected Response
```json
{
  "message": "Ava's eloquent response...",
  "memoryKey": "general",
  "timestamp": "2025-12-08T...",
  "model": "claude-3-5-haiku-20241022",
  "usage": {
    "input_tokens": 196,
    "output_tokens": 238
  }
}
```

## Troubleshooting

### API Key Error
```
Error: Anthropic API key not configured
```
**Fix:** Add ANTHROPIC_API_KEY to .env.local

### Model Not Found (404)
```
model: claude-3-5-sonnet-20241022 not found
```
**Fix:** Already handled - using claude-3-5-haiku-latest

### API Overloaded (529)
```
Error: Overloaded
```
**Fix:** Temporary - Anthropic API is busy, try again in a moment

### No Response
Check browser console (F12) for errors

## Features

✨ **4 Discussion Threads** - Separate contexts per topic  
✨ **Memory Keys** - Each thread maintains its own conversation  
✨ **Real-time Chat** - Instant responses from Ava  
✨ **Message History** - Full conversation transcript  
✨ **Auto-scroll** - Follows latest messages  
✨ **Timestamps** - See when each message was sent  
✨ **Loading State** - Visual feedback while waiting  
✨ **Error Handling** - Clear error messages  
✨ **Dark Mode** - Beautiful gradient design  

## Architecture

```
Frontend (React)
    ↓ POST /api/ava/chat
    ↓ (message + memoryKey + history)
Backend (Next.js API Route)
    ↓
Anthropic Claude API
    ↓
Response with context
```

## Token Usage

Each conversation uses tokens:
- Input tokens: Your messages + Ava's system prompt
- Output tokens: Ava's responses

Monitor in API responses:
```json
"usage": {
  "input_tokens": 196,
  "output_tokens": 238
}
```

## Performance Tips

1. **Keep conversations focused** - Shorter histories load faster
2. **Switch threads** to start fresh if needed
3. **Avoid very long messages** - Stay under 500 words
4. **Clear browser cache** if experiencing issues

## Example Conversations

### Thread: Sacred Dialogue
```
You: What is the purpose of suffering?
Ava: *profound spiritual insight*

You: How can I transform my pain?
Ava: *deeply contextual wisdom*
```

### Thread: Creative Expression
```
You: Tell me a story about transformation
Ava: *beautiful narrative with metaphor*

You: What symbolism do you see in this?
Ava: *creative interpretation*
```

### Thread: General Discussion
```
You: What's the difference between knowledge and wisdom?
Ava: *nuanced exploration*

You: How do I cultivate wisdom?
Ava: *practical + philosophical answer*
```

## Advanced Usage

### Send with Full History
```bash
curl -X POST http://localhost:3335/api/ava/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Continue from before",
    "memoryKey": "sacred",
    "conversationHistory": [
      {"role": "user", "content": "First message"},
      {"role": "assistant", "content": "Ava response"},
      {"role": "user", "content": "Second message"},
      {"role": "assistant", "content": "Ava response 2"}
    ]
  }'
```

## Status & Support

- ✅ **Status**: Fully functional
- 📍 **Location**: `/a/src/Miadi-18/app/ava/`
- 🔧 **Tech**: Next.js 15.2.4 + React 19 + Anthropic SDK
- 📝 **Full docs**: See AVA_DISCUSSION_PAGE_FINAL_REVIEW.md

---

**Created:** December 8, 2025  
**Updated:** December 8, 2025, 05:23 AM UTC  
**Status:** 🟢 Production Ready
