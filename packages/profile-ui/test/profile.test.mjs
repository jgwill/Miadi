import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CircleMemberships, TokenList } from "../dist/index.js";

test("long memberships show search, the personal circle first, and eight results", () => {
  const circles = Array.from({ length: 12 }, (_, i) => ({
    circle_id: String(i), name: `Membership ${i}`, role: "member",
  }));
  circles.push({ circle_id: "own", name: "Personal circle", role: "facilitator", own: true });
  const page = renderToStaticMarkup(createElement(CircleMemberships, { circles }));

  assert.ok(page.indexOf("Personal circle") < page.indexOf("Membership 0"));
  assert.equal((page.match(/<li /g) ?? []).length, 8);
  assert.match(page, /Search circles/);
  assert.match(page, /1–8 of 13 circles/);
});

test("token actions are rendered only for active records", () => {
  const active = { id: "1", label: "Desktop key", created_at: "2026-12-26T00:00:00Z" };
  const revoked = { ...active, id: "2", label: "Old key", revoked_at: "2026-12-26T01:00:00Z" };
  const page = renderToStaticMarkup(createElement(TokenList, {
    tokens: [active, revoked],
    renderActions: (token) => `Revoke ${token.label}`,
  }));

  assert.match(page, /Revoke Desktop key/);
  assert.match(page, /Revoked/);
  assert.doesNotMatch(page, /Revoke Old key/);
});
