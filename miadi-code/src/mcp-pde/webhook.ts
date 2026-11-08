/**
 * PDE Webhook — re-export shim.
 *
 * The implementation moved to `src/pde-webhook.ts`, outside this directory,
 * because the forked decomposition engine here is being retired in favour of
 * `miaco` and the sender is the one piece worth keeping. Deleting `src/mcp-pde/`
 * therefore costs nothing but this file.
 *
 * The variable is `MIADI_PDE_WEBHOOK`; `PDE_MIADI_WEBHOOK` is still read.
 */

export {
  sendToMiadi,
  getPdeWebhookUrl,
  getPdeWebhookToken,
  usesDeprecatedWebhookEnv,
  PDE_WEBHOOK_ENV,
  PDE_WEBHOOK_PATH,
  PDE_WEBHOOK_TOKEN_ENV,
  type PdeWebhookPayload,
  type SendResult,
} from '../pde-webhook.js';
