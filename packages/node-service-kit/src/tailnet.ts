/**
 * Tailnet peer primitives — the pure, layout-free half of gmtermux's
 * `web/lib/mesh-sync.js` (branch `141-r2-integration`, issue #141).
 *
 * Deliberately excluded from this package: `getDeviceName`, `readPeersFile`,
 * `backupComposition` and `findStrandedMedia` from the same original. Those
 * read `~/.config/gbravo` or assume a composition manifest's shape, and a
 * package that carries one deployment's paths is not reusable. The functions
 * here take their inputs as arguments, which is what makes them testable and
 * portable — the reason the original marked them "pure so the order is
 * testable" in the first place.
 */

import { request as httpsRequest } from "node:https";

export interface Peer {
  name: string;
  ip: string;
  online?: boolean;
  source?: "tailscale" | "file" | string;
}

/**
 * Device identity with a mesh-wide precedence: tailscale name, then a
 * configured name, then the hostname. Each candidate is reduced to its first
 * DNS label, lowercased; "localhost" is never an identity.
 */
export function resolveDeviceName(input: {
  tailscaleName?: string | null;
  fileName?: string | null;
  hostname?: string | null;
}): string {
  for (const candidate of [input.tailscaleName, input.fileName, input.hostname]) {
    const name = (candidate ?? "").trim().split(".")[0]!.toLowerCase();
    if (name && name !== "localhost") return name;
  }
  return "unknown-device";
}

/**
 * Merge a live peer list with a configured one. Configured entries are marked
 * online — a probe decides real reachability — and a live entry wins when both
 * sources name the same device. `selfName` is dropped from the result.
 *
 * This exists because Termux has no tailscale CLI, so phones cannot ask the
 * daemon who is on the mesh and must fall back to a configured list.
 */
export function mergePeerSources(
  livePeers: Peer[] | null | undefined,
  configuredPeers: Peer[] | null | undefined,
  selfName?: string | null,
): Peer[] {
  // Both sides are normalized to the first DNS label, lowercased. In the
  // original this normalization happened upstream, inside the tailscale
  // listing that this package deliberately does not carry — so it has to
  // happen here, or a live "Ilex.tail.ts.net" and a configured "ilex" become
  // two entries for one device and the stale address sorts first.
  const label = (name: unknown) => String(name ?? "").split(".")[0]!.trim().toLowerCase();
  const byName = new Map<string, Peer>();
  for (const p of configuredPeers ?? []) {
    if (!p?.name || !p?.ip) continue;
    const name = label(p.name);
    if (!name) continue;
    byName.set(name, { name, ip: String(p.ip), online: true, source: "file" });
  }
  for (const p of livePeers ?? []) {
    if (!p?.name) continue;
    const name = label(p.name);
    if (!name) continue;
    byName.set(name, { ...p, name, source: "tailscale" });
  }
  byName.delete(label(selfName));
  return [...byName.values()];
}

const IPV4 = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;

/**
 * Guard for a peer address that arrived as request input: it must be a
 * well-formed IPv4 **and** be currently listed as a peer. Callers must pass
 * the peer list — there is no ambient lookup here, so the check cannot
 * silently pass because a daemon happened to be reachable.
 */
export function isKnownPeerIp(ip: unknown, peers: Peer[]): boolean {
  if (typeof ip !== "string" || !IPV4.test(ip)) return false;
  if (!ip.split(".").every((o) => Number(o) <= 255)) return false;
  return peers.some((p) => p.ip === ip);
}

export interface PeerResponse<T = unknown> {
  ok: boolean;
  status: number;
  json: T;
}

/**
 * HTTPS JSON request to a tailnet peer.
 *
 * Peers present self-signed certificates and machine identity on the mesh
 * comes from WireGuard keys, so certificate verification is waived — which
 * makes {@link isKnownPeerIp} mandatory before calling this, and makes this
 * unusable for any non-peer URL. That constraint is inherited verbatim from
 * the original and is the reason `rejectUnauthorized` is false here and
 * nowhere else.
 */
export function peerRequest<T = unknown>(
  ip: string,
  port: number,
  urlPath: string,
  options: {
    method?: string;
    body?: unknown;
    timeoutMs?: number;
    /** Hard cap on the response body. A peer is trusted, not unlimited. */
    maxResponseBytes?: number;
  } = {},
): Promise<PeerResponse<T>> {
  const { method = "GET", body = null, timeoutMs = 2000, maxResponseBytes = 8 * 1024 * 1024 } =
    options;
  return new Promise((resolve, reject) => {
    const payload = body === null ? null : JSON.stringify(body);
    const req = httpsRequest(
      {
        host: ip,
        port,
        path: urlPath,
        method,
        rejectUnauthorized: false,
        headers:
          payload === null
            ? {}
            : {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(payload),
              },
        timeout: timeoutMs,
      },
      (res) => {
        let data = "";
        let bytes = 0;
        // Without an explicit encoding a multibyte character split across two
        // chunks is decoded twice and corrupts the parse.
        res.setEncoding("utf8");
        res.on("data", (chunk: string) => {
          bytes += Buffer.byteLength(chunk, "utf8");
          if (bytes > maxResponseBytes) {
            res.destroy();
            reject(new Error(`peer response exceeded ${maxResponseBytes} bytes`));
            return;
          }
          data += chunk;
        });
        res.on("end", () => {
          let json = {} as T;
          try {
            json = JSON.parse(data) as T;
          } catch {
            /* non-JSON body — the status still carries the answer */
          }
          const status = res.statusCode ?? 0;
          resolve({ ok: status >= 200 && status < 300, status, json });
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("peer request timeout")));
    req.on("error", reject);
    if (payload !== null) req.write(payload);
    req.end();
  });
}
