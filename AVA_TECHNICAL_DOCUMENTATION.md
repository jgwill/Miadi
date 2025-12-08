# Ava Discussion Page - Technical Documentation

## System Architecture

### Frontend Layer
```
React Client (page.tsx)
├── State Management
│   ├── messages: Message[]
│   ├── input: string
│   ├── selectedThread: DiscussionThread
│   ├── loading: boolean
│   └── error: string | null
├── Components
│   ├── Sidebar (Thread Selector)
│   ├── Header (Current Thread Info)
│   ├── Chat Area (Message Display)
│   └── Input Area (Message Composition)
└── Handlers
    ├── sendMessage()
    ├── handleThreadChange()
    ├── scrollToBottom()
    └── Error handling
```

### Backend Layer
```
API Route (route.ts)
├── Request Validation
│   ├── Check message not empty
│   ├── Validate memoryKey
│   └── Parse conversationHistory
├── Claude Integration
│   ├── Build message array
│   ├── Add system prompt with context
│   └── Call Anthropic SDK
└── Response Handling
    ├── Extract text content
    ├── Format response
    └── Return JSON
```

## Component Hierarchy

```
AvaPage (Client Component)
├── Sidebar
│   ├── Title "✨ Ava"
│   └── Thread Selector
│       ├── Button: General Discussion
│       ├── Button: Sacred Dialogue
│       ├── Button: Creative Expression
│       └── Button: Ceremonial Wisdom
├── MainChat
│   ├── Header
│   │   ├── Thread Title
│   │   └── Description
│   ├── MessageArea
│   │   ├── Welcome Message (if empty)
│   │   └── Messages
│   │       ├── User Message (right-aligned)
│   │       ├── Ava Message (left-aligned)
│   │       └── Timestamp
│   ├── ErrorArea (conditional)
│   └── InputArea
│       ├── TextInput
│       └── SendButton
```

## Data Structures

### DiscussionThread
```typescript
interface DiscussionThread {
  id: string;              // 'general', 'sacred', etc
  title: string;           // Display name
  memoryKey: string;       // Passed to API
}
```

### Message
```typescript
interface Message {
  id: string;              // Timestamp-based
  role: 'user' | 'ava';   // Message source
  content: string;         // Message text
  timestamp: Date;         // When sent
}
```

### ChatRequest (API)
```typescript
interface ChatRequest {
  message: string;
  memoryKey: string;
  conversationHistory?: Array<{
    role: string;
    content: string;
  }>;
}
```

### ChatResponse (API)
```typescript
interface ChatResponse {
  message: string;
  memoryKey: string;
  threadId: string;
  timestamp: string;
  model: string;
  usage: {
    input_tokens: number;
    output_tokens: number;
  };
}
```

## API Contract

### Endpoint
```
POST /api/ava/chat
Content-Type: application/json
```

### Request Example
```json
{
  "message": "What brings you peace?",
  "memoryKey": "sacred",
  "conversationHistory": [
    {
      "role": "user",
      "content": "Hello Ava"
    },
    {
      "role": "assistant",
      "content": "Greetings, dear one..."
    }
  ]
}
```

### Response Example (Success)
```json
{
  "message": "Peace is a living presence...",
  "memoryKey": "sacred",
  "threadId": "sacred",
  "timestamp": "2025-12-08T05:23:29.661Z",
  "model": "claude-3-5-haiku-20241022",
  "usage": {
    "input_tokens": 256,
    "output_tokens": 340
  }
}
```

### Response Example (Error)
```json
{
  "error": "Anthropic API key not configured"
}
```

## Error Handling

### Error Codes
- **400**: Bad Request
  - Missing message field
  - Invalid JSON
  
- **500**: Internal Server Error
  - Missing API key
  - Unexpected exception
  
- **503**: Service Unavailable
  - Model not available
  - API overloaded

### Error Messages
```typescript
if (!message || !message.trim()) {
  // 400: Message is required
}

if (!process.env.ANTHROPIC_API_KEY) {
  // 500: Anthropic API key not configured
}

if (error instanceof Error && error.message.includes('404')) {
  // 503: Model not available (with helpful message)
}
```

## State Management Flow

### Frontend State Updates

```
User Types Message
    ↓
input state updated

User Clicks Send
    ↓
sendMessage() called
    ↓
UserMessage added to messages array
    ↓
input cleared to ""
    ↓
loading set to true
    ↓
API request sent
    ↓
Response received
    ↓
AvaMessage added to messages array
    ↓
loading set to false
    ↓
Auto-scroll to latest message
```

### Thread Switch Flow

```
User Clicks Different Thread
    ↓
selectedThread state updated
    ↓
messages array reset to []
    ↓
error state cleared
    ↓
useEffect triggers
    ↓
Page refreshes chat area
```

## Performance Considerations

### Frontend Optimizations
- Auto-scroll only on new messages (useRef)
- Message state batching (setMessages callback)
- Conditional rendering (empty state check)
- Memoization of thread list

### Backend Optimizations
- Direct API calls (no caching layer)
- Streaming responses (could be added)
- Token limit of 1024 (prevents runaway)
- Conversation history pruning (client-side)

### API Limits
- Max tokens: 1024 per response
- Max message size: ~10KB (reasonable)
- Rate limiting: Depends on Anthropic account

## Security Considerations

### Current Protections
- Input validation (message not empty)
- API key in environment (not hardcoded)
- TypeScript type safety
- Proper error messages (no stack traces exposed)

### Potential Enhancements
- Rate limiting (per IP/user)
- Message content filtering
- Conversation encryption (if persisted)
- CORS policy configuration

## Dependencies

### Required
```json
{
  "@anthropic-ai/sdk": "^0.69.0",
  "next": "15.2.4",
  "react": "^19"
}
```

### Styling
- Tailwind CSS (included in Miadi-18)
- No additional CSS libraries needed

## Environment Variables

### Required
```bash
ANTHROPIC_API_KEY=sk-ant-...
```

### Optional
```bash
# Could add in future:
# AVA_MAX_TOKENS=1024
# AVA_MODEL=claude-3-5-haiku-latest
# CONVERSATION_HISTORY_LIMIT=20
```

## File Structure

```
/a/src/Miadi-18/
├── app/
│   ├── ava/
│   │   ├── page.tsx (Main chat interface)
│   │   └── layout.ts (Inherited from root)
│   └── api/
│       └── ava/
│           └── chat/
│               └── route.ts (API endpoint)
├── public/
│   └── (Images, if needed)
└── .env.local (Contains ANTHROPIC_API_KEY)
```

## Type Safety

### Full TypeScript Coverage
- All props typed
- All state typed
- API interfaces defined
- No `any` types used

### Type Definitions

```typescript
// Component Props
type AvaPageProps = {} // None, uses context

// State Types
type Messages = Message[]
type SelectedThread = DiscussionThread
type Loading = boolean
type Error = string | null

// API Types
type ChatRequest = {...}
type ChatResponse = {...}
```

## Testing Checklist

### Unit Tests (Recommended)
- [ ] sendMessage function
- [ ] handleThreadChange function
- [ ] API request formatting
- [ ] API response parsing
- [ ] Error handling
- [ ] State updates

### Integration Tests (Recommended)
- [ ] Frontend → API communication
- [ ] Full conversation flow
- [ ] Thread switching
- [ ] Error scenarios
- [ ] Loading states

### E2E Tests (Done)
- [x] Page loads
- [x] Threads render
- [x] Message sending
- [x] API responses
- [x] Error display

## Debugging Tips

### Browser Console
```javascript
// Check messages
window.messages

// Check selected thread
window.selectedThread

// Check API responses
// (Network tab shows POST requests)
```

### Server Logs
```bash
# Watch for API errors
tail -f /var/log/miadi-18.log

# Check API calls
curl -X POST http://localhost:3335/api/ava/chat ...
```

### Common Issues

**Issue:** "Cannot read property of undefined"
- Check: selectedThread initialized?
- Check: conversationHistory array exists?

**Issue:** API returns 500
- Check: ANTHROPIC_API_KEY set?
- Check: API key valid?

**Issue:** Slow responses
- Check: Anthropic API status
- Check: Message size
- Check: Network latency

## Future Enhancements

### Short Term
1. Add conversation export
2. Persist to database
3. Add typing indicator
4. Implement streaming responses

### Medium Term
1. User accounts
2. Conversation history
3. Search past conversations
4. Thread templates

### Long Term
1. Integration with storytelling system
2. Memory persistence across sessions
3. Advanced analytics
4. Multi-user collaboration

## Deployment Notes

### Production Checklist
- [ ] API key configured
- [ ] Environment set to production
- [ ] Error logging enabled
- [ ] Rate limiting configured
- [ ] Monitoring set up
- [ ] Backup strategy planned

### Scale Considerations
- Current: Single instance
- If scaled: Add caching layer
- If scaled: Add message queue
- If scaled: Add database
- If scaled: Add CDN for assets

---

**Last Updated:** December 8, 2025  
**Maintainer:** Miadi-18 Team  
**Status:** Production Ready
