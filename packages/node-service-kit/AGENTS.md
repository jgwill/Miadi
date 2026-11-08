# package `@miadi/node-service-kit`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- `./json` ports `web/lib/atomic-json.js` from `Gerico1007/gmtermux` branch `141-r2-integration`
  (authored by Gerico1007, 2026-07-16, Gerico1007/gmtermux#141), behaviour unchanged. `./tailnet`
  is the pure half of `web/lib/mesh-sync.js` from the same branch. `./host` and `./format`
  consolidate copies that had drifted across five gmtermux services; disagreements became
  options (certificate alternate names, the no-address fallback, identity-change regeneration).
- Deliberately not absorbed: device-marker chrome, R2 transport, the workspace-suffix
  machinery, the pending-drain.
- `NOTICE` ships: the relicensing grant from Gerico1007 is requested, not yet received.
- `rispecs/`: not shipped.
