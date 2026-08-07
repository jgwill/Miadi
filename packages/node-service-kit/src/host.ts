/**
 * Host identity and the self-signed certificate a LAN service presents.
 *
 * Consolidated from five gmtermux services carrying near-identical copies of
 * `getLocalIP` and three carrying `ensureSSLCert`. Three drifts had to be
 * reconciled and are settled here as parameters rather than as a winner:
 *
 *   - the fallback when no external IPv4 exists ("localhost" in four copies,
 *     "127.0.0.1" in one) — now `options.fallback`, default "localhost";
 *   - whether an IP change regenerates the certificate (two copies did, one
 *     did not) — now `options.regenerateOnIdentityChange`, default true;
 *   - one copy baked a specific tailnet DNS name into the SAN — now
 *     `options.altNames`, so no deployment is compiled into a package.
 */

import { networkInterfaces, type NetworkInterfaceInfo } from "node:os";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

export interface LocalIpOptions {
  /** Returned when no external IPv4 address is present. */
  fallback?: string;
  /** Injectable interface table; defaults to `os.networkInterfaces()`. */
  interfaces?: NodeJS.Dict<NetworkInterfaceInfo[]>;
}

/**
 * First non-internal IPv4 address, or the fallback. Never throws — a service
 * that cannot name itself still has to start.
 */
export function localIp(options: LocalIpOptions = {}): string {
  const fallback = options.fallback ?? "localhost";
  try {
    const table = options.interfaces ?? networkInterfaces();
    for (const name of Object.keys(table)) {
      for (const iface of table[name] ?? []) {
        if (iface.family === "IPv4" && !iface.internal) return iface.address;
      }
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export interface SelfSignedCertOptions {
  /** Directory holding the pair. Created if absent. */
  dir: string;
  certFilename?: string;
  keyFilename?: string;
  /** Subject CN. Defaults to {@link localIp}. */
  commonName?: string;
  /** Extra SAN entries, e.g. `["DNS:host.example.ts.net"]`. */
  altNames?: string[];
  validityDays?: number;
  /** Regenerate when the stored CN no longer matches `commonName`. */
  regenerateOnIdentityChange?: boolean;
  /** `openssl` binary; override when PATH resolves to the wrong one. */
  opensslPath?: string;
}

export interface SelfSignedCert {
  key: Buffer;
  cert: Buffer;
  certPath: string;
  keyPath: string;
  commonName: string;
  /** True when this call created the pair. */
  generated: boolean;
}

/**
 * Ensure a self-signed key/cert pair exists for `commonName`, generating one
 * if it is absent or if the stored subject no longer matches.
 *
 * Returns `null` rather than throwing when generation fails, so a caller can
 * fall back to plain HTTP instead of failing to boot. `openssl` is invoked
 * through `execFileSync` with an argument array — no shell, so a hostile
 * hostname cannot become a command.
 */
export function ensureSelfSignedCert(options: SelfSignedCertOptions): SelfSignedCert | null {
  const {
    dir,
    certFilename = "cert.pem",
    keyFilename = "key.pem",
    altNames = [],
    validityDays = 365,
    regenerateOnIdentityChange = true,
    opensslPath = "openssl",
  } = options;

  const commonName = options.commonName ?? localIp();
  const certPath = join(dir, certFilename);
  const keyPath = join(dir, keyFilename);

  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

  let needsGeneration = !existsSync(certPath) || !existsSync(keyPath);

  if (!needsGeneration && regenerateOnIdentityChange) {
    try {
      const subject = execFileSync(
        opensslPath,
        ["x509", "-in", certPath, "-noout", "-subject"],
        { encoding: "utf8" },
      );
      const stored = subject.match(/CN\s*=\s*([^\s,/]+)/)?.[1] ?? "";
      if (stored !== commonName) needsGeneration = true;
    } catch {
      needsGeneration = true;
    }
  }

  if (needsGeneration) {
    const san = [
      /^\d{1,3}(\.\d{1,3}){3}$/.test(commonName) ? `IP:${commonName}` : `DNS:${commonName}`,
      "IP:127.0.0.1",
      "DNS:localhost",
      ...altNames,
    ].join(",");
    try {
      execFileSync(
        opensslPath,
        [
          "req", "-x509", "-newkey", "rsa:2048",
          "-keyout", keyPath, "-out", certPath,
          "-days", String(validityDays), "-nodes",
          "-subj", `/CN=${commonName}`,
          "-addext", `subjectAltName=${san}`,
        ],
        { stdio: ["ignore", "ignore", "ignore"] },
      );
    } catch {
      return null;
    }
  }

  try {
    return {
      key: readFileSync(keyPath),
      cert: readFileSync(certPath),
      certPath,
      keyPath,
      commonName,
      generated: needsGeneration,
    };
  } catch {
    return null;
  }
}
