import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  chmodSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { writeJsonAtomic, readJsonSafe, preserveCorruptFile } from "../dist/json.js";
import { formatBytes, formatTimestampRelative, escapeHtml } from "../dist/format.js";
import { localIp, ensureSelfSignedCert } from "../dist/host.js";
import { resolveDeviceName, mergePeerSources, isKnownPeerIp } from "../dist/tailnet.js";

const scratch = () => mkdtempSync(join(tmpdir(), "nsk-"));

// ── json ────────────────────────────────────────────────────────────────────

test("writeJsonAtomic leaves no temp file behind", () => {
  const dir = scratch();
  const file = join(dir, "state.json");
  writeJsonAtomic(file, { a: 1 });
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), { a: 1 });
  assert.deepEqual(readdirSync(dir), ["state.json"]);
});

test("writeJsonAtomic overwrites without a partial window", () => {
  const dir = scratch();
  const file = join(dir, "state.json");
  writeJsonAtomic(file, { v: 1 });
  writeJsonAtomic(file, { v: 2 });
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), { v: 2 });
  assert.equal(readdirSync(dir).length, 1);
});

test("readJsonSafe reports missing without throwing", () => {
  const r = readJsonSafe(join(scratch(), "absent.json"));
  assert.equal(r.ok, false);
  assert.equal(r.missing, true);
  assert.equal(r.corrupt, undefined);
});

test("readJsonSafe reports corrupt and returns the raw bytes", () => {
  const dir = scratch();
  const file = join(dir, "bad.json");
  writeFileSync(file, "{ not json");
  const r = readJsonSafe(file);
  assert.equal(r.ok, false);
  assert.equal(r.corrupt, true);
  assert.equal(r.raw, "{ not json");
  assert.equal(r.missing, undefined);
});

test("readJsonSafe returns parsed data on success", () => {
  const dir = scratch();
  const file = join(dir, "ok.json");
  writeJsonAtomic(file, { hello: "world" });
  const r = readJsonSafe(file);
  assert.equal(r.ok, true);
  assert.deepEqual(r.data, { hello: "world" });
});

test("missing and corrupt are distinguishable — the whole point", () => {
  const dir = scratch();
  const missing = readJsonSafe(join(dir, "nope.json"));
  writeFileSync(join(dir, "bad.json"), "%%%");
  const corrupt = readJsonSafe(join(dir, "bad.json"));
  assert.notEqual(Boolean(missing.missing), Boolean(corrupt.missing));
  assert.notEqual(Boolean(missing.corrupt), Boolean(corrupt.corrupt));
});

test("readJsonSafe does not report a permission failure as missing", () => {
  const dir = scratch();
  const file = join(dir, "locked.json");
  writeJsonAtomic(file, { secret: true });
  chmodSync(file, 0o000);
  const r = readJsonSafe(file);
  chmodSync(file, 0o644);
  if (process.getuid && process.getuid() === 0) return; // root reads anything
  assert.equal(r.ok, false);
  assert.equal(r.missing, undefined, "EACCES is not absence");
  assert.equal(r.unreadable, true);
  assert.equal(r.code, "EACCES");
});

test("readJsonSafe does not report a directory as missing", () => {
  const dir = scratch();
  const r = readJsonSafe(dir);
  assert.equal(r.ok, false);
  assert.equal(r.missing, undefined);
  assert.equal(r.unreadable, true);
  assert.equal(r.code, "EISDIR");
});

test("writeJsonAtomic removes its temp file when the rename fails", () => {
  const dir = scratch();
  const target = join(dir, "sub");
  mkdirSync(target);
  assert.throws(() => writeJsonAtomic(target, { a: 1 }), /EISDIR|EPERM|ENOTEMPTY|EEXIST/);
  assert.deepEqual(readdirSync(dir), ["sub"], "no .tmp- left behind");
});

test("preserveCorruptFile writes a stamped sidecar and returns its path", () => {
  const dir = scratch();
  const file = join(dir, "bad.json");
  writeFileSync(file, "%%%");
  const backup = preserveCorruptFile(file, "%%%", { now: () => new Date("2026-08-05T09:00:00Z") });
  assert.equal(backup, `${file}.corrupt-2026-08-05T09-00-00-000Z`);
  assert.equal(readFileSync(backup, "utf8"), "%%%");
  assert.equal(readFileSync(file, "utf8"), "%%%", "original is not moved");
});

test("preserveCorruptFile returns null when the backup cannot be written", () => {
  assert.equal(preserveCorruptFile("/proc/nonexistent-dir/x.json", "raw"), null);
});

// ── format ──────────────────────────────────────────────────────────────────

test("formatBytes handles sub-byte values", () => {
  // Regression: floor(log(0.5)/log(1024)) is -1, which indexed past the start
  // of the unit table and scaled up — "512 undefined".
  assert.equal(formatBytes(0.5), "0.5 B");
  assert.equal(formatBytes(0.001), "0 B");
  assert.equal(formatBytes(-0.5), "-0.5 B");
});

test("formatBytes boundaries", () => {
  assert.equal(formatBytes(0), "0 B");
  assert.equal(formatBytes(1), "1 B");
  assert.equal(formatBytes(1023), "1023 B");
  assert.equal(formatBytes(1024), "1 KB");
  assert.equal(formatBytes(1536), "1.5 KB");
  assert.equal(formatBytes(1024 ** 3), "1 GB");
  assert.equal(formatBytes(1024 ** 5), "1024 TB", "clamps at the largest unit");
  assert.equal(formatBytes(-2048), "-2 KB");
  assert.equal(formatBytes(NaN), "—");
});

test("formatTimestampRelative crosses its boundaries", () => {
  const now = new Date("2026-08-05T12:00:00Z");
  const d = (h) => new Date(now.getTime() - h * 3600_000);
  assert.match(formatTimestampRelative(d(1), { now }), /^Today /);
  assert.match(formatTimestampRelative(d(25), { now }), /^Yesterday /);
  assert.equal(formatTimestampRelative(d(72), { now }), "3 days ago");
  assert.doesNotMatch(formatTimestampRelative(d(24 * 30), { now }), /days ago/);
});

test("escapeHtml covers the apostrophe the copies disagreed on", () => {
  assert.equal(escapeHtml(`<a href='x'>&"</a>`), "&lt;a href=&#39;x&#39;&gt;&amp;&quot;&lt;/a&gt;");
  assert.equal(escapeHtml(null), "");
  assert.equal(escapeHtml(undefined), "");
  assert.equal(escapeHtml(0), "0");
});

// ── host ────────────────────────────────────────────────────────────────────

test("localIp returns the first non-internal IPv4", () => {
  const table = {
    lo: [{ family: "IPv4", internal: true, address: "127.0.0.1" }],
    wlan0: [{ family: "IPv4", internal: false, address: "192.168.2.30" }],
  };
  assert.equal(localIp({ interfaces: table }), "192.168.2.30");
});

test("localIp falls back when every interface is internal", () => {
  const table = { lo: [{ family: "IPv4", internal: true, address: "127.0.0.1" }] };
  assert.equal(localIp({ interfaces: table }), "localhost");
  assert.equal(localIp({ interfaces: table, fallback: "127.0.0.1" }), "127.0.0.1");
});

test("localIp never throws on a hostile table", () => {
  assert.equal(localIp({ interfaces: { wlan0: null } }), "localhost", "null entry is skipped");
  assert.equal(localIp({ interfaces: {} }), "localhost", "no interfaces at all");
  const exploding = {
    get wlan0() {
      throw new Error("interface enumeration failed");
    },
  };
  assert.equal(localIp({ interfaces: exploding }), "localhost", "a throwing table yields fallback");
});

test("ensureSelfSignedCert generates a pair, then reuses it", (t) => {
  const dir = join(scratch(), "certs");
  const first = ensureSelfSignedCert({ dir, commonName: "192.168.2.30" });
  if (first === null) return t.skip("openssl unavailable");
  assert.equal(first.generated, true);
  assert.ok(existsSync(first.certPath) && existsSync(first.keyPath));
  assert.ok(first.cert.length > 0 && first.key.length > 0);

  const second = ensureSelfSignedCert({ dir, commonName: "192.168.2.30" });
  assert.equal(second.generated, false, "same identity must not regenerate");
});

test("ensureSelfSignedCert regenerates when the identity changes", (t) => {
  const dir = join(scratch(), "certs");
  if (ensureSelfSignedCert({ dir, commonName: "10.0.0.1" }) === null) {
    return t.skip("openssl unavailable");
  }
  const moved = ensureSelfSignedCert({ dir, commonName: "10.0.0.2" });
  assert.equal(moved.generated, true);
  const pinned = ensureSelfSignedCert({
    dir,
    commonName: "10.0.0.3",
    regenerateOnIdentityChange: false,
  });
  assert.equal(pinned.generated, false, "opt-out must hold the old cert");
});

test("ensureSelfSignedCert returns null instead of throwing when openssl is absent", () => {
  const dir = join(scratch(), "certs");
  assert.equal(ensureSelfSignedCert({ dir, opensslPath: "/nonexistent/openssl" }), null);
});

// ── tailnet ─────────────────────────────────────────────────────────────────

test("resolveDeviceName follows its precedence", () => {
  assert.equal(
    resolveDeviceName({ tailscaleName: "Ilex.tail3b.ts.net", fileName: "gaia", hostname: "h" }),
    "ilex",
  );
  assert.equal(resolveDeviceName({ tailscaleName: null, fileName: " gaia\n", hostname: "h" }), "gaia");
  assert.equal(resolveDeviceName({ hostname: "Larix" }), "larix");
});

test("resolveDeviceName refuses localhost and empties", () => {
  assert.equal(resolveDeviceName({ tailscaleName: "localhost", hostname: "  " }), "unknown-device");
  assert.equal(resolveDeviceName({}), "unknown-device");
});

test("mergePeerSources normalizes the live side too", () => {
  // Regression: live names were keyed raw while configured names were reduced
  // to their first label, so one device became two entries and the stale
  // configured address sorted first.
  const merged = mergePeerSources(
    [{ name: "Ilex.tail.ts.net", ip: "100.0.0.2" }],
    [{ name: "ilex", ip: "100.9.9.9" }],
    "gaia",
  );
  assert.equal(merged.length, 1, "one device, one entry");
  assert.equal(merged[0].name, "ilex");
  assert.equal(merged[0].ip, "100.0.0.2", "the live address wins");
  assert.equal(merged[0].source, "tailscale");
});

test("mergePeerSources drops a self named with a full DNS suffix", () => {
  const merged = mergePeerSources(
    [{ name: "gaia.tail3b.ts.net", ip: "100.0.0.1" }],
    [],
    "gaia",
  );
  assert.deepEqual(merged, [], "a device must never push to itself");
});

test("mergePeerSources lets the live list win and drops self", () => {
  const merged = mergePeerSources(
    [{ name: "ilex", ip: "100.0.0.2", online: true }],
    [
      { name: "Ilex.tail.ts.net", ip: "100.9.9.9" },
      { name: "larix", ip: "100.0.0.3" },
    ],
    "gaia",
  );
  const byName = Object.fromEntries(merged.map((p) => [p.name, p]));
  assert.equal(byName.ilex.ip, "100.0.0.2");
  assert.equal(byName.ilex.source, "tailscale");
  assert.equal(byName.larix.source, "file");
  assert.equal(byName.larix.online, true);
  assert.equal(merged.length, 2);
});

test("mergePeerSources drops self and malformed entries", () => {
  const merged = mergePeerSources(null, [{ name: "gaia", ip: "1.2.3.4" }, { name: "x" }], "GAIA");
  assert.deepEqual(merged, []);
});

test("isKnownPeerIp guards shape and membership", () => {
  const peers = [{ name: "ilex", ip: "100.0.0.2" }];
  assert.equal(isKnownPeerIp("100.0.0.2", peers), true);
  assert.equal(isKnownPeerIp("100.0.0.3", peers), false, "well-formed but not a peer");
  assert.equal(isKnownPeerIp("999.1.1.1", peers), false, "octet out of range");
  assert.equal(isKnownPeerIp("not-an-ip", peers), false);
  assert.equal(isKnownPeerIp("100.0.0.2/../x", peers), false);
  assert.equal(isKnownPeerIp(undefined, peers), false);
  assert.equal(isKnownPeerIp("100.0.0.2", []), false, "empty list denies");
});
