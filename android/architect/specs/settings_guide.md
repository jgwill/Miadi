# Settings Configuration Guide (Architect App)

This guide provides instructions for configuring the Miadi Architect Android client to communicate with the Miadi platform API.

## Core Settings Variables

| Setting | Storage Key | Description | Example |
|---------|-------------|-------------|---------|
| **Server Base URL** | `pref_server_url` | The public base URL of the Miadi server. | `https://miadi.ngrok-free.app` or `http://10.0.2.2:3330` |
| **API Access Token** | `pref_api_token` | The writer token (`ITERAX_TOKEN_WRITER` or `THREEWAY_TOKEN`). | `bearer_token_string_here` |

## Storage Strategy

In Android, these settings should be persisted using **EncryptedSharedPreferences** to safeguard the API token:

```kotlin
val masterKey = MasterKey.Builder(context)
    .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
    .build()

val sharedPreferences = EncryptedSharedPreferences.create(
    context,
    "miadi_architect_settings",
    masterKey,
    EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
    EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
)
```

## Settings Screen UI Flow

The settings screen must provide the following UI elements:
1. **API Server URL Input Field**: EditText (URI format validator, no trailing slash).
2. **Access Token Input Field**: EditText (Password input type to mask the token).
3. **Test Connection Button**: Triggers a GET request to `/api/health`.
4. **Status Indicator**: Shows connected status, latency, and available backend capabilities.
5. **Save Button**: Validates inputs, persists them, and returns to the home/dashboard view.

## Verification Protocol (Health Check)

To verify connection setup, the app must execute a GET request to the target server's `/api/health` endpoint:

### HTTP Request
```http
GET {server_url}/api/health
Authorization: Bearer {api_token}
Accept: application/json
```

### Expected Response Schema (200 OK)
```json
{
  "status": "healthy",
  "version": "2.0",
  "features": {
    "memory_api": true,
    "session_management": true,
    "mcp_protocol": true
  }
}
```

If `/api/health` returns status code 200 and `"status": "healthy"`, the connection is verified. Show a green checkmark indicator and latency details. If it returns 401, display "Unauthorized: Invalid Access Token". Otherwise, show a generic network error message.
