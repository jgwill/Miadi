# Redis Memory API Guide

This guide explains how to use the Redis Memory API to store and retrieve data in various formats.

> **Note:** This is the raw key-value memory layer. For episodic and persona
> memory — dialectic recall, and the chronicle episode census (what exists, is
> number `N` taken, highest number) — see the
> [Honcho Memory Register](./memory/honcho-memory-register.md). The two are
> complementary: the register does not replace the redis memory API.

## Overview

The Redis Memory API provides access to data stored in Redis, supporting multiple Redis data types:

- **String**: Simple key-value storage
- **Hash**: Object with field-value pairs
- **List**: Ordered collection of values
- **Set**: Unordered collection of unique values
- **Sorted Set**: Ordered collection of unique values with scores

## Authentication

All API requests require authentication using a Bearer token:

\`\`\`javascript
const headers = {
  'Authorization': 'Bearer YOUR_TOKEN_HERE',
  'Content-Type': 'application/json'
};
\`\`\`

## Reading Data (GET)

### Basic Key Retrieval

\`\`\`javascript
// GET /api/memory?key=your-key
const response = await fetch('https://miadi.vercel.app/api/memory?key=your-key', {
  method: 'GET',
  headers
});
const data = await response.json();
// data = { 
//   key: 'your-key', 
//   type: 'string', 
//   value: 'your-value', 
//   timestamp: '2023-05-09T12:34:56Z' 
// }
\`\`\`

### Specifying Redis Data Type

You can specify the Redis data type to retrieve:

\`\`\`javascript
// GET /api/memory?key=your-key&type=hash
const response = await fetch('https://miadi.vercel.app/api/memory?key=your-key&type=hash', {
  method: 'GET',
  headers
});
const data = await response.json();
// data = { 
//   key: 'your-key', 
//   type: 'hash', 
//   value: { field1: 'value1', field2: 'value2' }, 
//   timestamp: '2023-05-09T12:34:56Z' 
// }
\`\`\`

Available types:
- `string`: Simple key-value
- `hash`: Object with fields
- `list`: Array of values
- `set`: Unique values
- `zset`: Sorted set with scores
- `auto`: Automatically detect type (default)

### Listing Keys

To list all keys (requires writer permission):

\`\`\`javascript
// GET /api/memory?list=true
const response = await fetch('https://miadi.vercel.app/api/memory?list=true', {
  method: 'GET',
  headers
});
const data = await response.json();
// data = { 
//   keys: ['key1', 'key2', ...], 
//   count: 42, 
//   timestamp: '2023-05-09T12:34:56Z' 
// }
\`\`\`

You can also filter keys with a pattern:

\`\`\`javascript
// GET /api/memory?list=true&pattern=user:*
const response = await fetch('https://miadi.vercel.app/api/memory?list=true&pattern=user:*', {
  method: 'GET',
  headers
});
const data = await response.json();
// Returns only keys matching the pattern "user:*"
\`\`\`

## Use Cases for Agents

### Agent Memory Storage

Agents can use the memory API to retrieve:

1. **Context History**: Store conversation history in lists
   \`\`\`javascript
   // GET /api/memory?key=agent:conversation:123&type=list
   \`\`\`

2. **User Preferences**: Store user settings in hashes
   \`\`\`javascript
   // GET /api/memory?key=user:preferences:456&type=hash
   \`\`\`

3. **Knowledge Base**: Access factual information stored as strings
   \`\`\`javascript
   // GET /api/memory?key=knowledge:capitals&type=hash
   \`\`\`

4. **Vector Embeddings**: Retrieve pre-computed embeddings for semantic search
   \`\`\`javascript
   // GET /api/memory?key=embeddings:document:789&type=string
   \`\`\`

### LangChain-Style Memory Patterns

LangChain agents typically use these memory patterns:

1. **Buffer Memory**: Recent messages stored in a list
   \`\`\`javascript
   // GET /api/memory?key=agent:buffer:123&type=list
   \`\`\`

2. **Summary Memory**: Condensed context stored as a string
   \`\`\`javascript
   // GET /api/memory?key=agent:summary:123&type=string
   \`\`\`

3. **Entity Memory**: Information about entities stored in hashes
   \`\`\`javascript
   // GET /api/memory?key=agent:entity:john&type=hash
   \`\`\`

4. **Conversation Memory**: Full conversation history with metadata
   \`\`\`javascript
   // GET /api/memory?key=agent:conversation:123&type=list
   \`\`\`

## Error Handling

The API returns standard error responses:

\`\`\`javascript
// Example error response
{
  "error": "Key not found",
  "message": "No value found for key: non-existent-key"
}
\`\`\`

Common HTTP status codes:
- 200: Success
- 400: Bad request (missing parameters)
- 401: Unauthorized (invalid token)
- 404: Not found
- 500: Server error

## Best Practices

1. **Use Appropriate Data Types**: Choose the right Redis data type for your use case
2. **Key Naming Conventions**: Use consistent patterns like `category:subcategory:id`
3. **Error Handling**: Always implement proper error handling
4. **Type Detection**: Use `type=auto` for flexibility, but specify type when known for better performance
5. **Caching**: Cache frequently accessed data to reduce API calls

## Need Help?

If you encounter any issues or have questions, please contact support at support@jgwill.com or visit https://miadi.vercel.app/docs/kids for more information.
