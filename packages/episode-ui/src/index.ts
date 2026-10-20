/**
 * @miadi/episode-ui — the episode files workspace, as `@medicine-wheel/episode-ui`
 * publishes it.
 *
 * The workspace moved to jgwill/medicine-wheel (`src/episode-ui`) in 0.25.0 so
 * that dependencies run one way: the medicine-wheel suite is the foundation,
 * and Miadi consumes it. This package keeps its name and its entry points
 * (`.`, `./chronicle-theme`, `./styles.css`, `./browser`) so the Miadi app,
 * gmtermux and eury keep their imports. The build copies the stylesheet and
 * the browser bundle from the medicine-wheel package. Change the workspace
 * there, not here. Ref jgwill/medicine-wheel#166.
 */

export * from "@medicine-wheel/episode-ui"
