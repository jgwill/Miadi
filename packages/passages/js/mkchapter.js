#!/usr/bin/env node
"use strict"

const { runMkchapter } = require("./lib/mkchapter.js")

runMkchapter(process.argv.slice(2)).then((code) => {
  process.exitCode = code
})
