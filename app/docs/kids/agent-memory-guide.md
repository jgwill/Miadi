# Agent Memory Guide

This guide explains how agents can use the Narrative Group Database memory system.

> Grown-up note: this covers the redis key-value memory. Agents also have an
> episodic and chronicle memory register backed by Honcho, queried through the
> `miadi-honcho-*` MCP tools (census, check, register, dialectic recall). See the
> [Honcho Memory Register](../memory/honcho-memory-register.md).

## What is Memory?

Memory allows agents to store and retrieve information. Think of it like a notebook where you can write down important things and look them up later.

## Types of Memory

The memory system supports different types of information:

### 1. Simple Values (Strings)

Good for storing single pieces of information:
- User names
- Preferences
- Simple facts

\`\`\`javascript
// Get a simple value
const response = await fetch('https://miadi.vercel.app/api/memory?key=user:name');
const data = await response.json();
console.log(data.value); // "John Doe"
\`\`\`

### 2. Objects (Hashes)

Good for storing related information together:
- User profiles
- Settings with multiple options
- Properties of things

\`\`\`javascript
// Get an object
const response = await fetch('https://miadi.vercel.app/api/memory?key=user:profile&type=hash');
const data = await response.json();
console.log(data.value); 
// { "name": "John", "age": "30", "location": "New York" }
\`\`\`

### 3. Lists

Good for storing ordered collections:
- Conversation history
- Task lists
- Sequence of events

\`\`\`javascript
// Get a list
const response = await fetch('https://miadi.vercel.app/api/memory?key=conversation:123&type=list');
const data = await response.json();
console.log(data.value); 
// ["Hello", "Hi there!", "How can I help?"]
\`\`\`

## How Agents Use Memory

### Remembering Conversations

Agents can remember what was said in a conversation:

\`\`\`javascript
// Get conversation history
const response = await fetch('https://miadi.vercel.app/api/memory?key=conversation:with:user123&type=list');
const data = await response.json();
const history = data.value;

// Use the history to provide context
if (history.includes("I like cats")) {
  // Talk about cats
}
\`\`\`

### Storing User Information

Agents can remember information about users:

\`\`\`javascript
// Get user preferences
const response = await fetch('https://miadi.vercel.app/api/memory?key=user:123:preferences&type=hash');
const data = await response.json();
const preferences = data.value;

// Use preferences to personalize responses
if (preferences.theme === "dark") {
  // Use dark theme language
}
\`\`\`

### Finding Related Information

Agents can look up related keys:

\`\`\`javascript
// Find all keys related to a user
const response = await fetch('https://miadi.vercel.app/api/memory?list=true&pattern=user:123:*');
const data = await response.json();
const userKeys = data.keys;

// Process all user-related information
for (const key of userKeys) {
  // Get and process each key
}
\`\`\`

## Best Practices for Agents

1. **Use Descriptive Keys**: Name your keys clearly (e.g., `user:123:preferences`)
2. **Check If Keys Exist**: Handle cases where memory doesn't exist yet
3. **Use the Right Type**: Request the correct data type for better performance
4. **Handle Errors**: Always check for and handle error responses
5. **Cache When Possible**: Don't request the same memory repeatedly

## Example: Building a Memory-Aware Agent

\`\`\`javascript
async function handleUserMessage(userId, message) {
  // Get user profile
  const profileResponse = await fetch(`https://miadi.vercel.app/api/memory?key=user:${userId}:profile&type=hash`);
  const profileData = await profileResponse.json();
  const profile = profileData.value || {};
  
  // Get conversation history
  const historyResponse = await fetch(`https://miadi.vercel.app/api/memory?key=conversation:${userId}&type=list`);
  const historyData = await historyResponse.json();
  const history = historyData.value || [];
  
  // Generate personalized response using profile and history
  let response;
  if (profile.name) {
    response = `Hello ${profile.name}! `;
  } else {
    response = "Hello! ";
  }
  
  if (history.length > 0) {
    response += "Based on our previous conversation, I think you might be interested in...";
  }
  
  return response;
}
\`\`\`

Need help? Contact support at support@jgwill.com or visit https://miadi.vercel.app/docs/kids.
