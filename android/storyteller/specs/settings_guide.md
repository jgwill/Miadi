# Settings Configuration Guide (Storyteller App)

This guide provides instructions for configuring the Miadi Storyteller Android client to communicate with the Miadi platform API and manage narrative configuration.

## Core Settings Variables

| Setting | Storage Key | Description | Example |
|---------|-------------|-------------|---------|
| **Server Base URL** | `pref_server_url` | The public base URL of the Miadi server. | `https://miadi.ngrok-free.app` |
| **API Access Token** | `pref_api_token` | The reader/writer token (`ITERAX_TOKEN` or `THREEWAY_TOKEN`). | `bearer_token_string_here` |
| **Default Voice Profile**| `pref_voice_profile` | The preferred TTS voice for narrative performance. | `miette` (Warm storyteller) or `mia` |

## Storage Strategy

In Android, these settings should be persisted using **EncryptedSharedPreferences** to safeguard the API token:

```kotlin
val masterKey = MasterKey.Builder(context)
    .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
    .build()

val sharedPreferences = EncryptedSharedPreferences.create(
    context,
    "miadi_storyteller_settings",
    masterKey,
    EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
    EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
)
```

## Voice Profiles Reference

Provide a spinner/dropdown in the settings screen for the voice profile:
- `miette`: Warm, storytelling female voice (en-US, Neural2-F)
- `mia`: Clear, professional female voice (en-GB, Neural2-B)
- `resonova`: Deep, resonant male voice (en-AU, Neural2-D)
- `seraphine`: Ethereal, refined female voice (en-GB, Neural2-C)
- `default`: High-quality narrative voice (en-GB, Chirp3-HD-Achernar)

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
    "narrative_performance": true,
    "session_management": true
  }
}
```

Ensure `narrative_performance` feature is listed as `true` to confirm full compatibility.
