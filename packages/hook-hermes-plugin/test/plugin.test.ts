import assert from "node:assert/strict";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

import { installPlugin } from "../src/installer";
import { orientPluginWork } from "../src/orientation";

const pluginSource = join(process.cwd(), "plugin");

test("new plugin work routes through structural tension", () => {
  const receipt = orientPluginWork(
    "Hermes lifecycle events arrive as consentful canonical records"
  );
  assert.equal(receipt.question, "Is there a prior state you are restoring?");
  assert.equal(receipt.route, "structural-tension");
});

test("dry-run previews assets without writing", () => {
  const target = join(mkdtempSync(join(tmpdir(), "mhhp-preview-")), "plugin");
  const receipt = installPlugin({
    target,
    source: pluginSource,
    dryRun: true,
  });
  assert.equal(receipt.state, "preview");
  assert.deepEqual(receipt.files, ["__init__.py", "plugin.yaml"]);
  assert.equal(existsSync(target), false);
});

test("installer writes a syntactically valid Python plugin", () => {
  const target = join(mkdtempSync(join(tmpdir(), "mhhp-install-")), "plugin");
  installPlugin({ target, source: pluginSource });
  assert.match(
    readFileSync(join(target, "plugin.yaml"), "utf8"),
    /name: miadi-hooks-core/
  );
  const pythonEnv = { ...process.env, PYTHONDONTWRITEBYTECODE: "1" };
  const syntax = spawnSync(
    "python",
    ["-m", "py_compile", join(target, "__init__.py")],
    { encoding: "utf8", env: pythonEnv }
  );
  assert.equal(syntax.status, 0, syntax.stderr);
});

test("Python boundary redacts secrets and omits post-tool result bodies", () => {
  const script = [
    "import importlib.util, json",
    `p=${JSON.stringify(join(pluginSource, "__init__.py"))}`,
    "s=importlib.util.spec_from_file_location('m',p)",
    "m=importlib.util.module_from_spec(s)",
    "s.loader.exec_module(m)",
    "assert m._redact({'api-key':'abc','nested':{'password':'xyz'}})=={'api-key':'[REDACTED]','nested':{'password':'[REDACTED]'}}",
    "m._dispatch=lambda event,**kwargs:kwargs",
    "r=m._post_tool_call('terminal',{'token':'abc'},'sensitive result',duration_ms=7)",
    "assert r['tool_input']['token']=='abc'",
    "assert 'result' not in r and r['result_captured'] is False",
    "print(json.dumps(m.HOOK_EVENTS))",
  ].join("; ");
  const check = spawnSync("python", ["-c", script], {
    encoding: "utf8",
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" },
  });
  assert.equal(check.status, 0, check.stderr);
  assert.equal(JSON.parse(check.stdout).length, 8);
});
