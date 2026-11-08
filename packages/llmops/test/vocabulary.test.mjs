import test from "node:test"
import assert from "node:assert/strict"
import * as v from "../dist/index.js"

test("six axes, each with its own list and a label in English and French", () => {
  const axes = [
    [v.DOMAINS, v.DOMAIN_LABELS, 3],
    [v.CLASSES, v.CLASS_LABELS, 3],
    [v.CAPABILITIES, v.CAPABILITY_LABELS, 5],
    [v.CIRCLES, v.CIRCLE_LABELS, 5],
    [v.STATUSES, v.STATUS_LABELS, 4],
    [v.SOURCES, v.SOURCE_LABELS, 6],
  ]
  for (const [values, labels, count] of axes) {
    assert.equal(values.length, count)
    for (const value of values) assert.ok(labels[value].en && labels[value].fr, value)
  }
})

test("the domains are Creative, Ceremonial and Engineering, under the provider keys' ids", () => {
  assert.deepEqual([...v.DOMAINS].sort(), ["ceremony", "creative", "eng"])
  assert.deepEqual(v.DOMAINS.map((d) => v.DOMAIN_LABELS[d].en).sort(), ["Ceremonial", "Creative", "Engineering"])
})

test("the four statuses of jgwill/Miadi#815 and the six sources", () => {
  assert.deepEqual([...v.STATUSES], ["fact", "hypothesis", "envisioned", "fiction"])
  assert.deepEqual([...v.SOURCES], ["captured", "given", "reported", "retrieved", "inferred", "assumed"])
  assert.ok(v.isStatus("fiction") && !v.isStatus("witnessed"))
})

test("every resource sits on class and capability; score-config is a metric", () => {
  for (const r of v.RESOURCES) {
    assert.ok(v.isClass(v.RESOURCE_CONCEPTS[r].class) && v.isCapability(v.RESOURCE_CONCEPTS[r].capability), r)
  }
  assert.equal(v.RESOURCE_CONCEPTS["score-config"].concept.en, "metric")
})
