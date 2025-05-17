# Main Page Specifications and APIs

This document describes the specifications for the main page of the portal and its depending APIs.

## Main Page Specifications

The main page of the portal is designed to provide users with a comprehensive overview of the current state of the system. It includes the following key components:

* **Header**: Displays the title and navigation links.
* **Content Area**: Displays the main content, which can be either the current thread or the closed forge content.
* **Auto-refresh Indicator**: Indicates whether the content is being auto-refreshed.

### Header

The header includes the title of the portal and navigation links to other sections of the portal.

### Content Area

The content area displays the main content of the portal. The content is fetched from Redis based on the status of the forge (open or closed).

* If the forge is open, the content is fetched using the key `Current:Thread`.
* If the forge is closed, the content is fetched using the key `Forge:Closed.Content`.

### Auto-refresh Indicator

The auto-refresh indicator shows whether the content is being auto-refreshed. It is displayed at the bottom of the main page.

## APIs

The main page depends on several APIs to fetch and display the content. Here are the key APIs:

### Fetch Content API

**Endpoint**: `GET /api/content`

**Description**: Fetches the content for the main page based on the status of the forge.

**Query Parameters**:
* `status` (optional): The status of the forge (open or closed).

**Response**:
- `200 OK`:
  ```json
  {
    "content": "string"
  }
  ```
- `500 Internal Server Error`:
  ```json
  {
    "error": "Internal Server Error",
    "message": "Failed to fetch content"
  }
  ```

### Update Content API

**Endpoint**: `POST /api/content`

**Description**: Updates the content for the main page.

**Request Body**:
```json
{
  "status": "string",
  "content": "string"
}
```

**Response**:
- `200 OK`:
  ```json
  {
    "message": "Content updated"
  }
  ```
- `400 Bad Request`:
  ```json
  {
    "error": "Bad Request",
    "message": "Missing required fields: status and content"
  }
  ```
- `500 Internal Server Error`:
  ```json
  {
    "error": "Internal Server Error",
    "message": "Failed to update content"
  }
  ```

## Additional Information

### Component Anti-patterns

When implementing components, it is important to avoid certain anti-patterns that can lead to poor performance and maintainability issues. Here are some common anti-patterns to avoid:

* **Tightly Coupled Components**: Avoid creating components that are tightly coupled with each other. Instead, design components to be reusable and independent.
* **Excessive Re-renders**: Avoid excessive re-renders by using memoization and optimizing state management.
* **Large Components**: Avoid creating large components with too much functionality. Instead, break down large components into smaller, more manageable components.

### Implementing Another Agent

To implement another agent, follow these steps:

1. **Define the Agent's Purpose**: Clearly define the purpose and responsibilities of the agent.
2. **Design the Agent's Workflow**: Design the workflow for the agent, including the events it will listen for and the actions it will perform.
3. **Implement the Agent**: Implement the agent using the appropriate APIs and libraries.
4. **Test the Agent**: Thoroughly test the agent to ensure it performs its intended functions correctly.
5. **Deploy the Agent**: Deploy the agent to the production environment and monitor its performance.

For more details, you can refer to the following files:
* `app/page.tsx`
* `app/api/content/route.ts`
