#!/usr/bin/env node

import { runRegisterCli } from "./cli"

void runRegisterCli(process.argv.slice(2)).then((code) => {
  process.exitCode = code
})
