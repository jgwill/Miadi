import assert from "node:assert/strict";
import { test } from "node:test";

import { DEFAULT_SESSION_ROOT, resolveSessionRoot } from "../src/env";

test("resolveSessionRoot prefers MIADI_CONDUCTOR_SESSION_ROOT over the legacy var", () => {
  const root = resolveSessionRoot({
    MIADI_CONDUCTOR_SESSION_ROOT: "/namespaced/root",
    CONDUCTOR_SESSION_ROOT: "/legacy/root"
  });
  assert.equal(root, "/namespaced/root");
});

test("resolveSessionRoot falls back to legacy CONDUCTOR_SESSION_ROOT when the namespaced var is absent", () => {
  const root = resolveSessionRoot({ CONDUCTOR_SESSION_ROOT: "/legacy/root" });
  assert.equal(root, "/legacy/root");
});

test("resolveSessionRoot honors the shared MIADI_SESSIONDATA_ROOT after the conductor vars", () => {
  assert.equal(
    resolveSessionRoot({ MIADI_SESSIONDATA_ROOT: "/shared/root" }),
    "/shared/root"
  );
  // conductor-specific vars still win over the shared override
  assert.equal(
    resolveSessionRoot({
      CONDUCTOR_SESSION_ROOT: "/legacy/root",
      MIADI_SESSIONDATA_ROOT: "/shared/root"
    }),
    "/legacy/root"
  );
});

test("resolveSessionRoot uses the default when both vars are absent", () => {
  const root = resolveSessionRoot({});
  assert.equal(root, DEFAULT_SESSION_ROOT);
});

test("resolveSessionRoot ignores empty-string overrides (falls through precedence)", () => {
  assert.equal(
    resolveSessionRoot({
      MIADI_CONDUCTOR_SESSION_ROOT: "",
      CONDUCTOR_SESSION_ROOT: "/legacy/root"
    }),
    "/legacy/root"
  );
  assert.equal(
    resolveSessionRoot({
      MIADI_CONDUCTOR_SESSION_ROOT: "",
      CONDUCTOR_SESSION_ROOT: ""
    }),
    DEFAULT_SESSION_ROOT
  );
});
