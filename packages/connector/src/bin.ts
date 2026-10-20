#!/usr/bin/env node
import { configFromEnv } from "./config.js";
import { createConnectorApp } from "./server.js";
import { identifyThroughMiadi } from "./people.js";
import { VERSION } from "./version.js";

const config = configFromEnv();
const { app } = createConnectorApp(config, { identify: identifyThroughMiadi(config.miadiUrl) });

app.listen(config.port, config.host, () => {
  console.log(`@miadi/connector ${VERSION} on http://${config.host}:${config.port}`);
  console.log(`  public:  ${config.publicUrl}/mcp`);
  console.log(`  miadi:   ${config.miadiUrl}`);
  console.log(`  reviews: ${config.reviewUrl} (search ${config.reviewToken ? "enabled" : "disabled: no MIADI_REVIEW_TOKEN"})`);
  console.log(`  state:   ${config.stateDir}`);
});
