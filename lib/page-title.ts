/* The browser tab says where you are before it says whose site this is:
 * "Repositories - Miadi Factory". An iPad tab shows 16 to 18 characters
 * before it cuts, so the name of the place is kept to TITLE_MAX and the tab
 * still reads "Repositories - Mia…". The name is chosen to fit, never cut
 * with an ellipsis.
 *
 * Next drops a parent's title template as soon as a segment sets its title as
 * a plain string, so a layout titled "Chronicle" left /chronicle/books without
 * the suffix. pageTitle hands the template on from every segment that names
 * itself, whatever its depth. tests/page-titles.test.mjs holds every page to
 * this. Dependency-free, so the test can compile it alone.
 */

export const SITE_NAME = "Miadi Factory"
export const TITLE_TEMPLATE = `%s - ${SITE_NAME}`

/** The longest place name that leaves " - Mia" visible in an iPad tab. */
export const TITLE_MAX = 12

/** A segment's `metadata.title`: its own name, and the suffix for everything below it. */
export function pageTitle(name: string): { default: string; template: string } {
  return { default: name, template: TITLE_TEMPLATE }
}

/**
 * The first name that fits, for a place whose name carries a variable part:
 * `fitTitle(`Memory ${term}`, "Memory")`. The last name is the plain name of
 * the place and is returned even when nothing fits.
 */
export function fitTitle(...names: string[]): string {
  return names.find((name) => name.length <= TITLE_MAX) ?? names[names.length - 1]
}
