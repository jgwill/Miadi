import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readAuditPage } from "../dist/audit.js";
import { AdminMetrics, AuditRecords } from "../dist/index.js";

test("the audit reader sends encoded filters and returns the host's authorization response", async () => {
  const signal = new AbortController().signal;
  const denied = { ok: false, status: 403, data: { error: "Forbidden" } };
  const result = await readAuditPage(async (path, options) => {
    const url = new URL(path, "https://factory.test");
    assert.equal(url.pathname, "/api/identity/audit");
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      actor: "name & other", action: "person.changed", entity_type: "person", limit: "10", offset: "20",
    });
    assert.deepEqual(options, { cache: "no-store", signal });
    return denied;
  }, { actor: " name & other ", action: "person.changed", entityType: "person", limit: 10, offset: 20 }, signal);
  assert.equal(result, denied);
});

test("audit rows show expected details and omit unrecognized metadata", () => {
  const records = [{
    id: "event-1", at: "2026-12-27T12:00:00Z", actor_id: "person-1", actor_name: "Camille", action: "config.changed",
    entity_type: "config", entity_id: "node:config:fixture:community-settings", metadata: { changed: ["site_notice"], other: "private payload" },
  }];
  const html = renderToStaticMarkup(createElement(AuditRecords, { records }));
  assert.match(html, /Camille/);
  assert.match(html, /changed site_notice/);
  assert.match(html, /title="node:config:fixture:community-settings"/);
  assert.doesNotMatch(html, /private payload/);
});

test("an admin metric shows its label, value and detail", () => {
  const html = renderToStaticMarkup(createElement(AdminMetrics, { metrics: [{ label: "People", value: 24, detail: "3 new" }] }));
  assert.match(html, /<dt>People<\/dt>/);
  assert.match(html, /<strong>24<\/strong>/);
  assert.match(html, /3 new/);
});
