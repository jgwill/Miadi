# The service runs on patched dependencies

Ref: jgwill/Miadi#982 · 2026-11-08. This is an implementation request for v0. No behaviour changes. Only the package manifest and the lockfile move.

## Context

GitHub lists 69 open security alerts on this project's `package.json` and `pnpm-lock.yaml`. `next` 16.3.5 and `proxy-addr` 2.0.7 carry critical advisories, and `@modelcontextprotocol/sdk`, `body-parser`, `sharp`, `source-map-js`, `undici`, `vite` and `zod` carry high ones.

## What to change

1. In `package.json`, set `next` to `16.4.1`, and raise `sharp` and `@modelcontextprotocol/sdk` wherever they are direct dependencies to `^0.35.5` and `^1.32.0`.

2. In `pnpm-workspace.yaml`, add this block. Each entry moves only a vulnerable range:

   ```yaml
   overrides:
     '@modelcontextprotocol/sdk@<1.32.0': ^1.32.0
     '@vitest/mocker@>=4 <4.1.12': ^4.1.12
     'body-parser@>=2 <2.4.0': ^2.4.0
     'fast-uri@<3.1.9': ^3.1.9
     'hono@<4.13.11': ^4.13.11
     'ip-address@<10.7.4': ^10.7.4
     'minimatch@>=10 <11.0.1': ^11.0.1
     'proxy-addr@<2.0.8': ^2.0.8
     'qs@<6.16.1': ^6.16.1
     'sharp@<0.35.5': ^0.35.5
     'source-map-js@<1.2.2': ^1.2.2
     'undici@>=7 <7.30.1': ^7.30.1
     'vite@>=8 <8.2.4': ^8.2.4
     'zod@>=4 <4.6.6': ^4.6.6
   ```

3. Regenerate `pnpm-lock.yaml` and build.

## What stays

Three alerts have no fix that can land here: `deepmerge` 4.3.1 has no patched release, `zod` 3.25.76 is held by a dependency on the 3.x line, and `@hono/node-server` 1.19.x would need a major version its dependents do not accept. Leave those as they are.

## How to know it worked

`next build` succeeds, the review list loads, and `POST /api/reviews` still creates a review.
