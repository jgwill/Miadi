#!/usr/bin/env node
import { execFile } from "node:child_process";
import { configFromEnv } from "./config.js";
import { createConnectorApp } from "./server.js";
import { identifyThroughMiadi } from "./people.js";
import { steeringTransport } from "./tools.js";
import { tmuxAdapter } from "./steer.js";
import { defaultRuntime } from "./runtime-steer.js";
import { youtubeCaptions } from "./captions.js";
import { localTranscriptionFromEnv } from "./local-transcription.js";
import { eventsDir } from "./review-events.js";
import { VERSION } from "./version.js";
import { checkShelfIdentity, shelfIdentityLine } from "./shelf-identity.js";

const config = configFromEnv();
// The host's steering surface (jgwill/Miadi#909): the tmux server of the user the service runs as,
// reached only through request_session_steer inside an approved grant, at the mission's bound pane.
const tmux = tmuxAdapter();
const localTranscription = localTranscriptionFromEnv();
const { app } = createConnectorApp(config, {
  identify: identifyThroughMiadi(config.miadiUrl),
  tmux,
  tmuxSessions: () => tmux.listSessions!(),
  // Each session's own steering inbox and Claude Code's registry of running sessions (jgwill/Miadi#930).
  steeringRuntime: defaultRuntime(),
  // The factory runner's wake now, for an idle seat a correction just reached. Its timer is the net, so a failure here is nothing (jgwill/Miadi#942).
  wakeRunner: () => {
    execFile(process.env.MIADI_FACTORY_RUNNER_BIN ?? "miadi-factory-runner", ["wake"], { timeout: 60_000 }, () => {});
  },
  // An approved create stores the video's YouTube captions as the review's transcript, with no model call.
  captions: youtubeCaptions,
  // A transcription made on this host, tried after missing captions for a released source, only where the operator enabled it (jgwill/Miadi#995).
  ...(localTranscription ? { localTranscription } : {}),
  // The facts the review service announces, taken from this connector's inbox, and the outcomes it announces (jgwill/Miadi#995).
  eventsDir: eventsDir(),
});

app.listen(config.port, config.host, () => {
  console.log(`@miadi/connector ${VERSION} on http://${config.host}:${config.port}`);
  console.log(`  public:  ${config.publicUrl}/mcp`);
  console.log(`  miadi:   ${config.miadiUrl}`);
  console.log(`  reviews: ${config.reviewUrl} (search ${config.reviewToken ? "enabled" : "disabled: no MIADI_REVIEW_TOKEN"})`);
  console.log(`  state:   ${config.stateDir}`);
  const steering = steeringTransport(tmux);
  console.log(`  transcripts: captions on, local transcription ${localTranscription ? `on (${process.env.MIADI_TRANSCRIPT_LOCAL})` : "off"}, review events from ${eventsDir()}`);
  console.log(`  steering: ${steering.transport}${steering.reason ? ` (${steering.reason})` : ""}`);
  // Who the inquiry shelf's issues are opened as, checked now rather than at the first save (jgwill/Miadi#1260).
  if (config.inquiryRepo) {
    checkShelfIdentity(config.inquiryRepo).then(
      (i) => i && (i.state === "ok" ? console.log : console.warn)(`  shelf github: ${shelfIdentityLine(i)}`),
      (e) => console.warn(`  shelf github: the check failed: ${e instanceof Error ? e.message : String(e)}`),
    );
  }
});
