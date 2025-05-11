# Narrative Group Database API Guide for Agents

This guide explains how to use the Narrative Group Database API with agents in customGPT.

## Authentication

All API requests require authentication using a Bearer token:

\`\`\`javascript
const headers = {
  'Authorization': 'Bearer YOUR_TOKEN_HERE',
  'Content-Type': 'application/json'
};
\`\`\`

## Key Endpoints

### Memory Operations

#### Get a value from memory

\`\`\`javascript
// GET /api/memory?key=your-key
const response = await fetch('https://miadi.vercel.app/api/memory?key=your-key', {
  method: 'GET',
  headers
});
const data = await response.json();
// data = { key: 'your-key', value: {...}, timestamp: '2023-05-09T12:34:56Z' }
\`\`\`

#### Store a value in memory

\`\`\`javascript
// POST /api/memory
// You can use either 'value' or 'data' field
const response = await fetch('https://miadi.vercel.app/api/memory', {
  method: 'POST',
  headers,
  body: JSON.stringify({
    key: 'your-key',
    value: { your: 'data' }  // or use 'data' instead of 'value'
  })
});
const result = await response.json();
// result = { key: 'your-key', value: { your: 'data' }, timestamp: '2023-05-09T12:34:56Z', message: 'Value stored successfully' }
\`\`\`

#### List all keys (requires writer permission)

\`\`\`javascript
// GET /api/memory?list=true
const response = await fetch('https://miadi.vercel.app/api/memory?list=true', {
  method: 'GET',
  headers
});
const data = await response.json();
// data = { keys: ['key1', 'key2', ...], count: 42, timestamp: '2023-05-09T12:34:56Z' }
\`\`\`

### Cluster Operations

#### Search for keys in the cluster

\`\`\`javascript
// GET /api/cluster/search?term=search-term
const response = await fetch('https://miadi.vercel.app/api/cluster/search?term=search-term', {
  method: 'GET',
  headers
});
const results = await response.json();
// results = [{ key: 'key1', type: 'redstone' }, { key: 'key2', type: 'lattice' }, ...]
\`\`\`

#### View a key in the cluster

\`\`\`javascript
// GET /api/cluster/view-key?key=your-key
const response = await fetch('https://miadi.vercel.app/api/cluster/view-key?key=your-key', {
  method: 'GET',
  headers
});
const keyData = await response.json();
// keyData = { key: 'your-key', type: 'redstone', value: {...} }
\`\`\`

### Workflow Operations

#### List all workflows

\`\`\`javascript
// GET /api/workflow/list
const response = await fetch('https://miadi.vercel.app/api/workflow/list', {
  method: 'GET',
  headers
});
const workflows = await response.json();
// workflows = [{ id: 'workflow1', name: 'My Workflow', ... }, ...]
\`\`\`

#### Send a workflow notification

\`\`\`javascript
// POST /api/workflow/notify
const response = await fetch('https://miadi.vercel.app/api/workflow/notify', {
  method: 'POST',
  headers,
  body: JSON.stringify({
    workflowId: 'workflow-id',
    event: 'data-updated',
    data: { your: 'event-data' }
  })
});
const result = await response.json();
// result = { success: true }
\`\`\`

## Error Handling

All API endpoints return standard error responses:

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

1. **Cache Results**: Minimize API calls by caching results when appropriate
2. **Error Handling**: Always implement proper error handling
3. **Rate Limiting**: Be mindful of rate limits and implement backoff strategies
4. **Batch Operations**: Use list operations instead of multiple individual requests when possible
5. **Security**: Never expose your authentication tokens

## Need Help?

If you encounter any issues or have questions, please contact support at support@jgwill.com or visit https://miadi.vercel.app/docs/kids for more information.
