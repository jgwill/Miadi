import {
  copyFileSync,
  existsSync,
  mkdirSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export const PLUGIN_NAME = "miadi-hooks-core" as const;
const BUNDLED_FILES = ["__init__.py", "plugin.yaml"] as const;

export interface InstallOptions {
  target?: string;
  source?: string;
  dryRun?: boolean;
  force?: boolean;
}

export interface InstallReceipt {
  plugin: typeof PLUGIN_NAME;
  source: string;
  target: string;
  files: string[];
  state: "preview" | "installed";
}

function bundledPluginSource(): string {
  return resolve(__dirname, "..", "plugin");
}

export function defaultPluginTarget(
  env: NodeJS.ProcessEnv = process.env
): string {
  const hermesHome = env.HERMES_HOME || join(homedir(), ".hermes");
  return join(hermesHome, "plugins", PLUGIN_NAME);
}

export function installPlugin(
  options: InstallOptions = {}
): InstallReceipt {
  const source = resolve(options.source ?? bundledPluginSource());
  const target = resolve(options.target ?? defaultPluginTarget());

  for (const file of BUNDLED_FILES) {
    if (!existsSync(join(source, file))) {
      throw new Error(`bundled plugin asset is missing: ${join(source, file)}`);
    }
  }
  if (existsSync(target) && !options.force) {
    throw new Error(`target already exists: ${target}; pass --force`);
  }

  if (!options.dryRun) {
    mkdirSync(target, { recursive: true });
    for (const file of BUNDLED_FILES) {
      copyFileSync(join(source, file), join(target, file));
    }
  }

  return {
    plugin: PLUGIN_NAME,
    source,
    target,
    files: [...BUNDLED_FILES],
    state: options.dryRun ? "preview" : "installed",
  };
}
