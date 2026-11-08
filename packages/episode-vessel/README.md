# @miadi/episode-vessel

From 0.5.0 this package re-exports [`@medicine-wheel/episode-vessel`](https://www.npmjs.com/package/@medicine-wheel/episode-vessel),
with the same entry points: `.`, `./permissions` and `./http`. Code that imports `@miadi/episode-vessel` keeps working, and gets
exactly what `@medicine-wheel/episode-vessel` provides.

The code moved to jgwill/medicine-wheel (`src/episode-vessel`) so that dependencies run one way: the
medicine-wheel suite is the foundation, and Miadi consumes it. Read the documentation there.

```bash
npm i @miadi/episode-vessel            # existing consumers
npm i @medicine-wheel/episode-vessel   # new code
```
