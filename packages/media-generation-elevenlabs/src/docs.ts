/**
 * What this provider knows about ElevenLabs, and where it read it. Every
 * endpoint, field and model name below was read in ElevenLabs' API reference
 * on the date given; nothing else is sent. When ElevenLabs adds a model or a
 * field, it is added here with the page it was read on.
 */

export const ELEVENLABS_READ_AT = "2026-11-16"

export const ELEVENLABS_DOCS = {
  authentication: "https://elevenlabs.io/docs/api-reference/authentication",
  openapi: "https://elevenlabs.io/docs/openapi/api-reference-2.json",
  videoCreate: "https://elevenlabs.io/docs/api-reference/flows/video/create",
  videoGet: "https://elevenlabs.io/docs/api-reference/flows/video/get",
  imageCreate: "https://elevenlabs.io/docs/api-reference/flows/image/create",
  imageGet: "https://elevenlabs.io/docs/api-reference/flows/image/get",
  imageVideoQuickstart: "https://elevenlabs.io/docs/eleven-api/guides/cookbooks/image-and-video",
  imageVideoWebhooks: "https://elevenlabs.io/docs/eleven-api/guides/how-to/image-and-video/webhooks",
  musicCompose: "https://elevenlabs.io/docs/api-reference/music/compose",
  musicQuickstart: "https://elevenlabs.io/docs/eleven-api/guides/cookbooks/music",
  avatars: "https://elevenlabs.io/docs/overview/capabilities/image-video/avatars",
  /** The signature scheme: the docs say to verify with the SDK; this is the SDK's `constructEvent` (`wrapper/webhooks.js`). */
  signatureScheme: "https://www.npmjs.com/package/@elevenlabs/elevenlabs-js/v/2.79.0",
} as const

/** The documented API servers. Production is the default. */
export const ELEVENLABS_SERVERS = {
  production: "https://api.elevenlabs.io",
  us: "https://api.us.elevenlabs.io",
  eu: "https://api.eu.residency.elevenlabs.io",
  in: "https://api.in.residency.elevenlabs.io",
  sg: "https://api.sg.residency.elevenlabs.io",
} as const

/** One model of the Image & Video API: whether it takes the prompt's text, and the other fields it documents. */
export interface FlowsModel {
  prompt: boolean
  /** Fields the request must carry besides the prompt. */
  required: readonly string[]
  /** Every field the model documents besides `prompt` and `webhook`. */
  parameters: readonly string[]
}

const SEEDANCE_V2 = ["aspect_ratio", "audios", "duration_secs", "end_frame", "generate_audio", "images", "resolution", "seed", "start_frame", "videos"] as const
const VEO_3_1 = ["aspect_ratio", "duration_secs", "end_frame", "enhance_prompt", "generate_audio", "images", "negative_prompt", "resolution", "seed", "start_frame"] as const

/** `POST /v1/flows/video`, per model (videoCreate, read 2026-11-16). */
export const ELEVENLABS_VIDEO_MODELS: Readonly<Record<string, FlowsModel>> = {
  "bytedance-seedance-v2": { prompt: true, required: [], parameters: SEEDANCE_V2 },
  "bytedance-seedance-v2-fast": { prompt: true, required: [], parameters: SEEDANCE_V2 },
  "bytedance-seedance-v2-mini": { prompt: true, required: [], parameters: SEEDANCE_V2 },
  "bytedance-seedance-v2.5": { prompt: true, required: [], parameters: SEEDANCE_V2.filter((p) => p !== "seed") },
  /** Animates a character image with speech audio (lip sync). Takes no prompt. */
  "creatify-aurora": { prompt: false, required: ["audio", "image"], parameters: ["audio", "audio_guidance_scale", "guidance_scale", "image", "resolution"] },
  "veo-3.1-fast-generate-001": { prompt: true, required: [], parameters: VEO_3_1 },
  "veo-3.1-generate-001": { prompt: true, required: [], parameters: VEO_3_1 },
}

const SEEDREAM_5 = ["aspect_ratio", "images", "resolution", "seed"] as const
const GEMINI_IMAGE = ["aspect_ratio", "images", "resolution"] as const
const GPT_IMAGE_1 = ["aspect_ratio", "background", "images", "mask", "quality"] as const
const GPT_IMAGE_2 = ["aspect_ratio", "images", "mask", "quality", "resolution"] as const

/** `POST /v1/flows/image`, per model (imageCreate, read 2026-11-16). */
export const ELEVENLABS_IMAGE_MODELS: Readonly<Record<string, FlowsModel>> = {
  "bytedance-seedream-5-lite": { prompt: true, required: [], parameters: SEEDREAM_5 },
  "bytedance-seedream-5-pro": { prompt: true, required: [], parameters: SEEDREAM_5 },
  "gemini-2.5-flash-image": { prompt: true, required: [], parameters: ["aspect_ratio", "images"] },
  "gemini-3-pro-image": { prompt: true, required: [], parameters: GEMINI_IMAGE },
  "gemini-3.1-flash-image": { prompt: true, required: [], parameters: GEMINI_IMAGE },
  "gemini-3.1-flash-lite-image": { prompt: true, required: [], parameters: GEMINI_IMAGE },
  "gpt-image-1": { prompt: true, required: [], parameters: GPT_IMAGE_1 },
  "gpt-image-1.5": { prompt: true, required: [], parameters: GPT_IMAGE_1 },
  "gpt-image-2": { prompt: true, required: [], parameters: GPT_IMAGE_2 },
  "gpt-image-2.5-flare": { prompt: true, required: [], parameters: GPT_IMAGE_2 },
  "gpt-image-2.5-sunburst": { prompt: true, required: [], parameters: GPT_IMAGE_2 },
}

/** `POST /v1/music` `model_id` values (musicCompose, read 2026-11-16). */
export const ELEVENLABS_MUSIC_MODELS = ["music_v1", "music_v2", "music_v2_5"] as const

/** `POST /v1/music` body fields besides `prompt` and `model_id`, and its query fields. */
export const ELEVENLABS_MUSIC_PARAMETERS = {
  body: ["composition_plan", "finetune_id", "force_instrumental", "music_length_ms", "respect_sections_durations", "seed", "sign_with_c2pa", "store_for_inpainting"],
  query: ["enable_logging", "output_format"],
} as const

/** The four statuses of a generation (videoGet, imageGet), and the failure categories it reports. */
export const ELEVENLABS_GENERATION_STATUSES = ["pending", "generating", "completed", "failed"] as const
export const ELEVENLABS_FAILURE_REASONS = ["timeout", "model_error", "moderated", "invalid_parameters", "dependency_failed", "charging_failed", "internal_error"] as const

/** The webhook event a finished generation sends (imageVideoWebhooks). */
export const ELEVENLABS_FLOWS_EVENT = "flows_generation"
export const ELEVENLABS_SIGNATURE_HEADER = "elevenlabs-signature"
/** The SDK refuses a signature whose timestamp is older than thirty minutes. */
export const ELEVENLABS_SIGNATURE_TOLERANCE_MS = 30 * 60 * 1000
