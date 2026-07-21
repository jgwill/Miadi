#!/usr/bin/env node
"use strict"

const { runMkepisode } = require("./lib/mkepisode.js")

runMkepisode(process.argv.slice(2)).then((code) => {
  process.exitCode = code
})
