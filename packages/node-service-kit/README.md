# @miadi/node-service-kit

The runtime concerns a small Node service needs before it can do anything domain-specific — on a phone in Termux or on a server. Zero dependencies. Requireable from CJS and importable from ESM on Node ≥ 20.

In the Miadi stack, this is the shared runtime under services such as `@miadi/capture-service`:
atomic JSON files, host identity and certificates, formatting, and the checks before calling a
peer on a private mesh.

Nothing here knows about episodes, compositions, Android paths, or any particular deployment. That is the line the package must not cross: the moment it does, the next service cannot absorb it.

```js
const { writeJsonAtomic, readJsonSafe } = require("@miadi/node-service-kit/json");
import { localIp } from "@miadi/node-service-kit/host";
```

Subpaths: `./json` · `./host` · `./format` · `./tailnet` (or the root barrel).

## `./json` — writes that survive a power cut

`writeJsonAtomic(path, value)` writes through a temp file in the same directory and renames, so a reader never observes a partial document.

`readJsonSafe(path)` returns a discriminated union of the **three** states a caller must treat differently:

```ts
{ ok: true, data }  |  { ok: false, missing: true }  |  { ok: false, corrupt: true, raw }
```

Absent is not corrupt. A file that will not parse holds a record — `preserveCorruptFile(path, raw)` copies it to a stamped sidecar and returns that path, so nothing overwrites it silently.

## `./host` — who this machine is, and the cert it presents

`localIp({ fallback, interfaces })` — first non-internal IPv4, or the fallback. Never throws; the interface table is injectable so the logic is testable.

`ensureSelfSignedCert({ dir, commonName, altNames, regenerateOnIdentityChange, opensslPath })` — ensures a key/cert pair, regenerating when the stored subject no longer matches. Returns `null` rather than throwing when generation fails, so a service can fall back to plain HTTP instead of failing to boot. `openssl` is invoked with an argument array through `execFileSync` — no shell, so a hostile hostname cannot become a command.

## `./format` — for services that render their own HTML

`formatBytes` · `formatTimestampAbsolute` · `formatTimestampRelative` (injectable `now`) · `escapeHtml`.

The escaper covers `'`. Six copies of it existed and they disagreed on exactly that character, which is the one that matters inside a single-quoted attribute.

## `./tailnet` — peers, and the guard before you call one

`resolveDeviceName({ tailscaleName, fileName, hostname })` — precedence with each candidate reduced to its first DNS label, lowercased. `localhost` is never an identity.

`mergePeerSources(livePeers, configuredPeers, selfName)` — a live entry wins over a configured one for the same device; self is dropped. Configured peers are needed because Termux has no tailscale CLI, so a phone cannot ask the daemon who is on the mesh.

`isKnownPeerIp(ip, peers)` — a well-formed IPv4 **that is currently a peer**. The peer list is a required argument; there is no ambient lookup, so the check cannot pass merely because a daemon happened to answer.

`peerRequest(ip, port, path, opts)` — HTTPS JSON to a peer. Certificate verification is waived because identity on the mesh comes from WireGuard keys, **which makes `isKnownPeerIp` mandatory first** and makes this unusable for any non-peer URL.

## Credit

`./json` and `./tailnet` are ported from work by Gerico1007. `NOTICE` states what has and has
not been granted for those files.
