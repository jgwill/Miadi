# Settings Configuration Guide (Keeper App)

This guide provides instructions for configuring the Miadi Keeper Android client to communicate with the Miadi platform API and manage persistent database storage.

## Core Settings Variables

| Setting | Storage Key | Description | Example |
|---------|-------------|-------------|---------|
| **Server Base URL** | `pref_server_url` | The public base URL of the Miadi server. | `https://miadi.ngrok-free.app` |
| **API Access Token** | `pref_api_token` | The writer token (`ITERAX_TOKEN_WRITER` or `THREEWAY_TOKEN`). | `bearer_token_string_here` |

## Storage Strategy

In Android, these settings should be persisted using **EncryptedSharedPreferences** to safeguard the API token:

```kotlin
val masterKey = MasterKey.Builder(context)
    .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
    .build()

val sharedPreferences = EncryptedSharedPreferences.create(
    context,
    "miadi_keeper_settings",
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
    "memory_api": true,
    "data_structures": true
  }
}
```

Verify that `memory_api` is active (`true`) to confirm that Redis read/write capabilities are available to this client.
