/**
 * The open door's Location, written relative to the door itself.
 *
 * The door answers at /api/chronicle/open. A front that serves Miadi under a
 * prefix (https://gmusicassembly.com/miadi, the front miadi-terminal opens on
 * eury) rewrites the paths in its pages but not a Location header, so
 * `/research` left the prefix and reached a 502. `../../research` resolves to
 * `/miadi/research` there and to `/research` on a front served at its root.
 * An absolute URL (GitHub, a provider page) is kept as it is.
 *
 * Ref: jgwill/Miadi#879, jgwill/Miadi#968
 */

/** The door sits two segments under the root: /api/chronicle/open. */
const TO_ROOT = "../.."

export function doorRelative(location: string): string {
  return location.startsWith("/") && !location.startsWith("//") ? `${TO_ROOT}${location}` : location
}
