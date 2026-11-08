# @miadi/episode-ui

From 0.7.0 this package re-exports [`@medicine-wheel/episode-ui`](https://www.npmjs.com/package/@medicine-wheel/episode-ui),
with the same entry points: `.`, `./chronicle-theme`, `./styles.css` and `./browser` (the no-bundler build). Code that imports `@miadi/episode-ui` keeps working, and gets
exactly what `@medicine-wheel/episode-ui` provides.

The code moved to jgwill/medicine-wheel (`src/episode-ui`) so that dependencies run one way: the
medicine-wheel suite is the foundation, and Miadi consumes it. Read the documentation there.

```bash
npm i @miadi/episode-ui            # existing consumers
npm i @medicine-wheel/episode-ui   # new code
```
