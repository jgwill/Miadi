/**
 * @miadi/node-service-kit — the runtime concerns a small Node service on a
 * phone or a server needs before it can do anything domain-specific: writing
 * JSON that survives a power cut, naming its own host, presenting a
 * certificate, formatting bytes and dates for its own HTML, and talking to a
 * peer on a tailnet.
 *
 * Every function here was already written, more than once, inside services
 * that each kept a private copy. Nothing in this package knows about
 * episodes, compositions, Android paths, or any particular deployment — that
 * is the line it must not cross, because the moment it does it stops being
 * absorbable by the next service.
 *
 * Subpaths: `./json`, `./host`, `./format`, `./tailnet`.
 */

export * from "./json.js";
export * from "./host.js";
export * from "./format.js";
export * from "./tailnet.js";
