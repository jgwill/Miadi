# Narrative Performance API Specifications

This document provides the functional specifications of the Narrative Performance API.

## API Endpoints

### Initialize Performance

**Endpoint**: `POST /api/narrative-performance/initialize`

**Description**: Initializes a new performance session.

**Request Body**:
```json
{
  "sessionId": "string"
}
```

**Response**:
- `200 OK`:
  ```json
  {
    "message": "Performance initialized",
    "session": {
      "sessionId": "string",
      "narrativeKey": "string",
      "mode": "string",
      "currentSection": "string",
      "currentSegmentId": "string",
      "progress": "number",
      "customSettings": {
        "voiceIntensity": "number",
        "musicalPresence": "number",
        "breathingCadence": "number"
      },
      "status": "string",
      "createdAt": "string",
      "updatedAt": "string"
    }
  }
  ```
- `400 Bad Request`:
  ```json
  {
    "error": "Bad Request",
    "message": "Missing required field: sessionId"
  }
  ```
- `500 Internal Server Error`:
  ```json
  {
    "error": "Internal Server Error",
    "message": "Failed to initialize performance"
  }
  ```

### Get Performance Session

**Endpoint**: `GET /api/narrative-performance`

**Description**: Retrieves the details of a performance session.

**Query Parameters**:
- `sessionId` (required): The ID of the performance session.

**Response**:
- `200 OK`:
  ```json
  {
    "session": {
      "sessionId": "string",
      "narrativeKey": "string",
      "mode": "string",
      "currentSection": "string",
      "currentSegmentId": "string",
      "progress": "number",
      "customSettings": {
        "voiceIntensity": "number",
        "musicalPresence": "number",
        "breathingCadence": "number"
      },
      "status": "string",
      "createdAt": "string",
      "updatedAt": "string"
    }
  }
  ```
- `400 Bad Request`:
  ```json
  {
    "error": "Bad Request",
    "message": "Missing required parameter: sessionId"
  }
  ```
- `404 Not Found`:
  ```json
  {
    "error": "Not Found",
    "message": "Performance session not found"
  }
  ```
- `500 Internal Server Error`:
  ```json
  {
    "error": "Internal Server Error",
    "message": "Failed to retrieve performance session"
  }
  ```

### Transition to Section

**Endpoint**: `POST /api/narrative-performance/transition`

**Description**: Transitions the performance to a specified section.

**Request Body**:
```json
{
  "sessionId": "string",
  "section": "string"
}
```

**Response**:
- `200 OK`:
  ```json
  {
    "message": "Transitioned to section",
    "session": {
      "sessionId": "string",
      "narrativeKey": "string",
      "mode": "string",
      "currentSection": "string",
      "currentSegmentId": "string",
      "progress": "number",
      "customSettings": {
        "voiceIntensity": "number",
        "musicalPresence": "number",
        "breathingCadence": "number"
      },
      "status": "string",
      "createdAt": "string",
      "updatedAt": "string"
    }
  }
  ```
- `400 Bad Request`:
  ```json
  {
    "error": "Bad Request",
    "message": "Missing required fields: sessionId and section"
  }
  ```
- `404 Not Found`:
  ```json
  {
    "error": "Not Found",
    "message": "Performance session not found"
  }
  ```
- `500 Internal Server Error`:
  ```json
  {
    "error": "Internal Server Error",
    "message": "Failed to transition to section"
  }
  ```

### Update Custom Settings

**Endpoint**: `POST /api/narrative-performance/update-settings`

**Description**: Updates the custom settings of a performance session.

**Request Body**:
```json
{
  "sessionId": "string",
  "customSettings": {
    "voiceIntensity": "number",
    "musicalPresence": "number",
    "breathingCadence": "number"
  }
}
```

**Response**:
- `200 OK`:
  ```json
  {
    "message": "Settings updated",
    "session": {
      "sessionId": "string",
      "narrativeKey": "string",
      "mode": "string",
      "currentSection": "string",
      "currentSegmentId": "string",
      "progress": "number",
      "customSettings": {
        "voiceIntensity": "number",
        "musicalPresence": "number",
        "breathingCadence": "number"
      },
      "status": "string",
      "createdAt": "string",
      "updatedAt": "string"
    }
  }
  ```
- `400 Bad Request`:
  ```json
  {
    "error": "Bad Request",
    "message": "Missing required fields: sessionId and customSettings"
  }
  ```
- `404 Not Found`:
  ```json
  {
    "error": "Not Found",
    "message": "Performance session not found"
  }
  ```
- `500 Internal Server Error`:
  ```json
  {
    "error": "Internal Server Error",
    "message": "Failed to update settings"
  }
  ```

### Update Performance Status

**Endpoint**: `POST /api/narrative-performance/update-status`

**Description**: Updates the status of a performance session.

**Request Body**:
```json
{
  "sessionId": "string",
  "status": "string"
}
```

**Response**:
- `200 OK`:
  ```json
  {
    "message": "Status updated",
    "session": {
      "sessionId": "string",
      "narrativeKey": "string",
      "mode": "string",
      "currentSection": "string",
      "currentSegmentId": "string",
      "progress": "number",
      "customSettings": {
        "voiceIntensity": "number",
        "musicalPresence": "number",
        "breathingCadence": "number"
      },
      "status": "string",
      "createdAt": "string",
      "updatedAt": "string"
    }
  }
  ```
- `400 Bad Request`:
  ```json
  {
    "error": "Bad Request",
    "message": "Missing required fields: sessionId and status"
  }
  ```
- `404 Not Found`:
  ```json
  {
    "error": "Not Found",
    "message": "Performance session not found"
  }
  ```
- `500 Internal Server Error`:
  ```json
  {
    "error": "Internal Server Error",
    "message": "Failed to update status"
  }
  ```
