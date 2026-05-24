# Settings Configuration Guide (Operator App)

This guide provides instructions for configuring the Miadi Operator Android client to communicate with the Miadi platform API to run agent sessions and workflow executions.

## Core Settings Variables

| Setting | Storage Key | Description | Example |
|---------|-------------|-------------|---------|
| **Server Base URL** | `pref_server_url` | The public base URL of the Miadi server. | `https://miadi.ngrok-free.app` |
| **API Access Token** | `pref_api_token` | The writer token (`ITERAX_TOKEN_WRITER` or `THREEWAY_TOKEN`). | `bearer_token_string_here` |
| **QStash Token** (Optional) | `pref_qstash_token` | Token used directly for Upstash workflow client if running locally. | `qstash_token_string_here` |

## Storage Strategy

In Android, these settings should be persisted using **EncryptedSharedPreferences** to safeguard the API token:

```kotlin
val masterKey = MasterKey.Builder(context)
    .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
    .build()

val sharedPreferences = EncryptedSharedPreferences.create(
    context,
    "miadi_operator_settings",
    masterKey,
    EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
    EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
)
```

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
    "session_management": true,
    "workflow_engine": true
  }
}
```

Verify that `session_management` and `workflow_engine` are active (`true`).
