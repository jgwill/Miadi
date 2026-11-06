#!/usr/bin/env node
import { execFile } from "node:child_process";
import { configFromEnv } from "./config.js";
import { createConnectorApp } from "./server.js";
import { identifyThroughMiadi } from "./people.js";
import { steeringTransport } from "./tools.js";
import { tmuxAdapter } from "./steer.js";
import { defaultRuntime } from "./runtime-steer.js";
import { youtubeCaptions } from "./captions.js";
import { VERSION } from "./version.js";

const config = configFromEnv();
// The host's steering surface (jgwill/Miadi#909): the tmux server of the user the service runs as,
// reached only through request_session_steer inside an approved grant, at the mission's bound pane.
const tmux = tmuxAdapter();
const { app } = createConnectorApp(config, {
  identify: identifyThroughMiadi(config.miadiUrl),
  tmux,
  tmuxSessions: () => tmux.listSessions!(),
  // Each session's own steering inbox and Claude Code's registry of running sessions (jgwill/Miadi#930).
  steeringRuntime: defaultRuntime(),
  // A pass of the factory runner now, for an idle seat a correction just reached. Its timer is the net, so a failure here is nothing (jgwill/Miadi#942).
  wakeRunner: () => {
    const unit = process.env.MIADI_FACTORY_RUNNER_UNIT ?? "factory-intake-deliver.service";
    execFile("systemctl", ["--user", "start", "--no-block", unit], { timeout: 5000 }, () => {});
  },
  // An approved create stores the video's YouTube captions as the review's transcript, with no model call.
  captions: youtubeCaptions,
});

app.listen(config.port, config.host, () => {
  console.log(`@miadi/connector ${VERSION} on http://${config.host}:${config.port}`);
  console.log(`  public:  ${config.publicUrl}/mcp`);
  console.log(`  miadi:   ${config.miadiUrl}`);
  console.log(`  reviews: ${config.reviewUrl} (search ${config.reviewToken ? "enabled" : "disabled: no MIADI_REVIEW_TOKEN"})`);
  console.log(`  state:   ${config.stateDir}`);
  const steering = steeringTransport(tmux);
  console.log(`  steering: ${steering.transport}${steering.reason ? ` (${steering.reason})` : ""}`);
});
