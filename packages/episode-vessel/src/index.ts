/**
 * @miadi/episode-vessel — the file law of a chronicle episode folder, as
 * `@medicine-wheel/episode-vessel` publishes it.
 *
 * The law moved to jgwill/medicine-wheel (`src/episode-vessel`) in 0.25.0 so
 * that dependencies run one way: the medicine-wheel suite is the foundation,
 * and Miadi consumes it. This package keeps its name and its entry points so
 * the Miadi app, gmtermux, eury and every other consumer keep their imports.
 * Change the law there, not here. Ref jgwill/medicine-wheel#166.
 */

export * from "@medicine-wheel/episode-vessel"
