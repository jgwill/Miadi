// @miadi/claude-platform-webhooks: the factory's door for the webhooks platform.claude.com sends (jgwill/Miadi#1108).

export {
  CLAUDE_PLATFORM_EVENTS,
  claudePlatformEventInfo,
  type ClaudePlatformEventInfo,
  type ClaudePlatformEventType,
  type ClaudePlatformResource,
} from "./events";

export {
  CLAUDE_PLATFORM_PROVIDER,
  CLAUDE_PLATFORM_SOURCE,
  CLAUDE_PLATFORM_EVENT_PREFIX,
  CAPTURED_BY,
  SIGNING_KEY_ENV,
  MAX_WEBHOOK_BYTES,
  signingKey,
  sdkUnwrap,
  toHookEnvelope,
  receiveClaudePlatformWebhook,
  type Unwrap,
  type ReceiveDeps,
  type ReceiveAnswer,
} from "./receive";
