import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { hostname, tmpdir, userInfo } from "node:os";
import { delimiter, join } from "node:path";
import assert from "node:assert/strict";
import { test } from "node:test";

test("draft CLI selects only a saved draft in the addressed account", (t) => {
  const bin = mkdtempSync(join(tmpdir(), "miadi-draft-cli-"));
  t.after(() => rmSync(bin, { recursive: true, force: true }));
  const calls = join(bin, "calls");
  const tide = join(bin, "tide");
  const session = "mctgo-2612121204-renamed";
  const launchId = "ed263901-2939-4a79-a81f-9bb7c43aa5aa";
  const address = `${userInfo().username}@${hostname()}`;
  const uri = `miadi-tmux://${address}/${session}`;
  const row = {
    id: "f5bbb5920a22", state: "parked", version: 6, pane: "mctgo-2612121204:0.0",
    target_session: "t8-example-2612121204", session_id: launchId, text: "mctgo T8 t8-example 'first\nsecond'",
  };
  const unrelated = { ...row, id: "decaf", session_id: "old-id", pane: `${session}:0.0`, text: "unrelated words" };
  writeFileSync(join(bin, "tmux"), `#!/bin/sh
printf 'tmux\n' >> "$TEST_CALLS"
test "$*" = 'show-environment -t =${session} MIADI_DRAFT_SESSION_ID' || exit 1
test -n "$TEST_LAUNCH_ID" || exit 1
printf 'MIADI_DRAFT_SESSION_ID=%s\n' "$TEST_LAUNCH_ID"
`, { mode: 0o700 });
  writeFileSync(tide, `#!/bin/sh
printf 'tide\n' >> "$TEST_CALLS"
test "$*" = 'drafts list --json --text' || exit 1
printf '%s\n' "$TEST_DRAFTS"
if test "$TEST_FAIL" = yes; then printf 'private diagnostic\n' >&2; exit 1; fi
`, { mode: 0o700 });

  function call(ref: string, { rows = [unrelated, row], id = launchId, fail = "", json = true } = {}) {
    return spawnSync(process.execPath, [join(__dirname, "../src/cli.js"), "draft", ref, ...(json ? ["--json"] : [])], {
      encoding: "utf8",
      env: {
        ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}`, TIDE_BIN: tide,
        TEST_CALLS: calls, TEST_LAUNCH_ID: id, TEST_DRAFTS: rows.map((draft) => JSON.stringify(draft)).join("\n"), TEST_FAIL: fail,
      },
    });
  }

  for (const other of [`miadi-tmux://other-${userInfo().username}@${hostname()}/${session}`, `miadi-tmux://${userInfo().username}@another.invalid/${session}`]) {
    const result = call(other);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /read this draft on/);
    assert.equal(result.stdout, "");
    assert.equal(existsSync(calls), false);
  }

  const renamed = call(uri);
  assert.equal(renamed.status, 0, renamed.stderr);
  assert.deepEqual(JSON.parse(renamed.stdout), { uri: `miadi-tmux:${address}:${session}`, ...row });
  const saved = call(`miadi-tmux:${address}:mctgo-2612121204`, { json: false });
  assert.equal(saved.status, 0, saved.stderr);
  assert.equal(saved.stdout, `${row.text}\n`);

  const missing = call(uri, { rows: [unrelated] });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /no open draft/);
  assert.equal(missing.stdout, "");

  const duplicate = call(uri, { rows: [row, { ...row, id: "second-draft" }] });
  assert.equal(duplicate.status, 1);
  assert.match(duplicate.stderr, /multiple open drafts/);
  assert.equal(duplicate.stdout, "");

  const failure = call(uri, { fail: "yes" });
  assert.equal(failure.status, 1);
  assert.match(failure.stderr, /could not read the local Tide draft list/);
  assert.doesNotMatch(failure.stderr, /private diagnostic|unrelated words|second/);
  assert.equal(failure.stdout, "");
});
