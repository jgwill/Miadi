// The ledger after a host went down during an append (jgwill/Miadi#1316).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Ledger } from "../dist/store.js";

const fresh = () => join(mkdtempSync(join(tmpdir(), "connector-ledger-")), "ledger.jsonl");
const ids = (path) => new Ledger(path).all().map((r) => r.id);

test("a record appended after a torn tail is read back, and so are those around it", () => {
  for (const tail of ["\0".repeat(1890), '{"id":"half', '{"id":"half"' + "\0".repeat(40)]) {
    const path = fresh();
    const ledger = new Ledger(path);
    ledger.append({ id: "before" });
    writeFileSync(path, tail, { flag: "a" });
    ledger.append({ id: "first-after" });
    ledger.append({ id: "second-after" });
    assert.deepEqual(ids(path), ["before", "first-after", "second-after"]);
    assert.deepEqual(ledger.all().map((r) => r.id), ids(path));
  }
});

test("a whole record already written behind NUL bytes is recovered in its place", () => {
  const path = fresh();
  writeFileSync(path, '{"id":"before"}\n' + "\0".repeat(1890) + '{"id":"hidden","text":"é"}\n{"id":"after"}\n');
  assert.deepEqual(ids(path), ["before", "hidden", "after"]);
});

test("an append to a whole file adds one line and nothing else, in a file only its owner reads", () => {
  const path = fresh();
  const ledger = new Ledger(path);
  ledger.append({ id: "a" });
  ledger.appendDurable({ id: "b" });
  assert.equal(readFileSync(path, "utf8"), '{"id":"a"}\n{"id":"b"}\n');
  assert.equal(statSync(path).mode & 0o777, 0o600);
});
