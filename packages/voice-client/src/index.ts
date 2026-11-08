// @miadi/voice-client — HTTP access to the Miadi voice layer.
//
// The envelope that crosses `/api/voice/*`, the two-name token tier, and a
// fetch client that speaks both. `@miadi/voice` stays the capability and the
// only definition of a `VoiceMessage`; this package is how a process that is not
// the server reaches it.

export {
  VOICE_ROUTES,
  WRITE_GATED_ROUTES,
  isWriteGated,
  EPISODE_METADATA_KEY,
  EPISODE_FOLDER_PATTERN,
  type VoicePublishRequest,
  type VoicePublishResponse,
  type VoiceDialogueTurn,
  type VoiceDialogueRequest,
  type VoiceDialogueResponse,
  type VoiceDialogueEvent,
  type VoiceManifestResponse,
  type VoiceMessageResponse,
  type VoiceUnlistenedResponse,
  type VoiceAgentsResponse,
  type VoiceListenedResponse,
  type VoiceListenAllResponse,
  type VoiceReviewRequest,
  type VoiceErrorResponse,
  type VoiceMessage,
  type VoiceLang,
  type VoiceOriginInput,
  type PersonaMap,
} from "./envelope.js";

export {
  WRITER_ENV,
  READER_ENV,
  PUBLIC_READER_ENV,
  resolveVoiceToken,
  readEnv,
  authHeaders,
  describeToken,
  type TokenTier,
  type ResolvedToken,
  type EnvLike,
} from "./tokens.js";

export { VoiceApiError, VoiceApiUnreachableError, type VoiceApiErrorInit } from "./errors.js";

export {
  episodeOf,
  episodeNodeId,
  episodeFolderOf,
  episodeFromPath,
  filterByEpisode,
  foldersForEpisodeNumber,
  type EpisodeBinding,
  type EpisodeReading,
  type EpisodeSource,
} from "./episode.js";

export {
  VoiceApiClient,
  createVoiceClient,
  publishDeadlineMs,
  type VoiceClientOptions,
  type FetchLike,
} from "./client.js";
