#!/usr/bin/env node
// Deterministic JSON-Schema → TypeScript reference emitter for the Tide covenant.
//
// Reads schema/tide-api.schema.json and emits test/schema-reference.generated.ts:
// one `export type` per `$defs` entry, in schema order. The output is a pure
// function of the schema bytes — no timestamps, no environment, no dependencies —
// so regeneration is byte-for-byte reproducible and diffable in review.
//
// Only the JSON Schema subset the covenant actually uses is supported. Any new
// construct (allOf, patternProperties, non-string enums, …) throws, so a schema
// change can never silently fall outside the drift gate.
//
//   node scripts/generate-schema-reference.mjs --write   # regenerate the file
//   node scripts/generate-schema-reference.mjs --check   # exit 1 if stale/edited
//
// The `--check` mode is wired into `npm test` via test/drift-gate.test.ts.

import { readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const SCHEMA_URL = new URL("../schema/tide-api.schema.json", import.meta.url)
const OUTPUT_URL = new URL("../test/schema-reference.generated.ts", import.meta.url)

const IDENT_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/

function fail(path, message) {
  throw new Error(`generate-schema-reference: at ${path}: ${message}`)
}

function pascal(name) {
  return name.charAt(0).toUpperCase() + name.slice(1)
}

function primitive(t, path) {
  switch (t) {
    case "string":
      return "string"
    case "boolean":
      return "boolean"
    case "integer":
    case "number":
      return "number"
    case "null":
      return "null"
    default:
      return fail(path, `unsupported primitive type "${t}"`)
  }
}

function tsType(node, defs, indent, path) {
  if (node === null || typeof node !== "object" || Array.isArray(node)) {
    return fail(path, "schema node must be an object")
  }
  if (node.$ref !== undefined) {
    const match = /^#\/\$defs\/([A-Za-z0-9_]+)$/.exec(node.$ref)
    if (!match || !(match[1] in defs)) return fail(path, `unresolvable $ref "${node.$ref}"`)
    return pascal(match[1])
  }
  if (node.oneOf !== undefined) {
    return node.oneOf
      .map((sub, i) => tsType(sub, defs, indent, `${path}/oneOf/${i}`))
      .join(" | ")
  }
  if (node.enum !== undefined) {
    if (!node.enum.length || node.enum.some((v) => typeof v !== "string")) {
      return fail(path, "only non-empty string enums are supported")
    }
    return node.enum.map((v) => JSON.stringify(v)).join(" | ")
  }
  if (node.const !== undefined) {
    if (typeof node.const !== "string") return fail(path, "only string const is supported")
    return JSON.stringify(node.const)
  }
  if (Array.isArray(node.type)) {
    return node.type
      .map((t) =>
        t === "array"
          ? `Array<${tsType(node.items ?? fail(path, "array type without items"), defs, indent, `${path}/items`)}>`
          : primitive(t, path),
      )
      .join(" | ")
  }
  switch (node.type) {
    case "string":
    case "boolean":
    case "integer":
    case "number":
    case "null":
      return primitive(node.type, path)
    case "array": {
      if (node.items === undefined) return fail(path, "array without items")
      return `Array<${tsType(node.items, defs, indent, `${path}/items`)}>`
    }
    case "object":
      return objectType(node, defs, indent, path)
    default:
      return fail(path, `unsupported construct: ${JSON.stringify(Object.keys(node))}`)
  }
}

function objectType(node, defs, indent, path) {
  const props = node.properties
  const ap = node.additionalProperties
  if (!props) {
    if (ap === true) return "Record<string, unknown>"
    if (ap && typeof ap === "object") {
      return `Record<string, ${tsType(ap, defs, indent, `${path}/additionalProperties`)}>`
    }
    return fail(path, "object without properties needs additionalProperties true or a schema")
  }
  if (ap !== false && ap !== true) {
    return fail(path, "objects with properties must set additionalProperties to true or false")
  }
  const required = new Set(node.required ?? [])
  for (const key of required) {
    if (!(key in props)) return fail(path, `required key "${key}" has no property definition`)
  }
  const pad = " ".repeat(indent + 2)
  const lines = Object.entries(props).map(([key, sub]) => {
    if (!IDENT_RE.test(key)) return fail(path, `property name "${key}" is not a plain identifier`)
    const opt = required.has(key) ? "" : "?"
    return `${pad}${key}${opt}: ${tsType(sub, defs, indent + 2, `${path}/properties/${key}`)}`
  })
  if (ap === true) lines.push(`${pad}[key: string]: unknown`)
  return `{\n${lines.join("\n")}\n${" ".repeat(indent)}}`
}

export function render(schemaText) {
  const schema = JSON.parse(schemaText)
  const defs = schema.$defs
  if (!defs || typeof defs !== "object") throw new Error("schema has no $defs")
  const header = [
    "// GENERATED from schema/tide-api.schema.json by scripts/generate-schema-reference.mjs.",
    "// Do not edit — run `npm run generate:reference` after any schema change.",
    "// Byte-for-byte deterministic; test/drift-gate.test.ts fails `npm test` when stale.",
    "// Reference types only: the public API stays hand-written in src/index.ts.",
    "",
  ]
  const types = Object.entries(defs).map(
    ([name, node]) => `export type ${pascal(name)} = ${tsType(node, defs, 0, `#/$defs/${name}`)}\n`,
  )
  return `${header.join("\n")}\n${types.join("\n")}`
}

const mode = process.argv[2] ?? "--write"
const rendered = render(readFileSync(SCHEMA_URL, "utf8"))

if (mode === "--write") {
  writeFileSync(OUTPUT_URL, rendered)
  console.log(`wrote ${fileURLToPath(OUTPUT_URL)}`)
} else if (mode === "--check") {
  let existing = null
  try {
    existing = readFileSync(OUTPUT_URL, "utf8")
  } catch {
    console.error("drift gate: test/schema-reference.generated.ts is missing")
    process.exit(1)
  }
  if (existing !== rendered) {
    const got = existing.split("\n")
    const want = rendered.split("\n")
    let line = got.findIndex((l, i) => l !== want[i])
    if (line === -1) line = Math.min(got.length, want.length)
    console.error("drift gate: test/schema-reference.generated.ts is stale or hand-edited.")
    console.error(`first difference at line ${line + 1} (on disk ${got.length} lines, regenerated ${want.length}):`)
    console.error(`  on disk:    ${JSON.stringify(got[line] ?? "<eof>")}`)
    console.error(`  regenerated: ${JSON.stringify(want[line] ?? "<eof>")}`)
    console.error("run `npm run generate:reference` and review the diff.")
    process.exit(1)
  }
  console.log("drift gate: generated reference matches the schema")
} else {
  console.error(`unknown mode "${mode}" (use --write or --check)`)
  process.exit(1)
}
