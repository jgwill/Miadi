/* Whether the keyboard is up, and whether Safari's tab bar floats over the
 * bottom of the phone sheet. The composer keeps exactly that much room under
 * its controls, and no more (jgwill/Miadi#838).
 *
 * React-free, like lib/tide-agent-activity.ts, so the rules are asserted
 * directly (tests/tide-viewport.test.mjs).
 *
 * What a phone showed (iOS 26, 2026-10-20):
 * - With the address bar on top, nothing floats over the bottom of the page.
 *   The 96px kept for a bottom tab bar was empty space under the composer.
 * - With the keyboard up, `innerHeight - visualViewport.height` stayed under
 *   120, so the old keyboard test never fired; a focused field is the reliable
 *   signal.
 * - The visual viewport ends above the keyboard's AutoFill pills (iOS 27,
 *   second screenshots): room kept under the composer for them was empty, and
 *   the strip they float on shows the page behind the sheet unless the sheet
 *   paints it (app/tide/page.tsx, .tide-detail).
 */

export interface ViewportReading {
  /** window.innerHeight */
  innerHeight: number
  /** window.screen.height, in the same CSS pixels */
  screenHeight: number
  /** window.visualViewport.height */
  vvHeight: number
  /** A text field in the cockpit has focus on a touch screen. */
  typing: boolean
  /** An iPhone or iPad browser (all of them are WebKit). */
  ios: boolean
  /** Opened from the home screen: no browser bars at all. */
  standalone: boolean
}

/** none: only the safe area · tab-bar: Safari's bottom bar floats over the page */
export type BottomRoom = "none" | "tab-bar"

export interface ChromeRoom {
  keyboard: boolean
  bottom: BottomRoom
}

/** The keyboard takes at least this much of the window when the browser shrinks the visual viewport for it. */
export const KEYBOARD_MIN_PX = 120
/**
 * Browser chrome above the page, in CSS px. The address bar on top puts the
 * status bar and the bar there (~110-130px on an iPhone); with the bar at the
 * bottom only the status bar is above the page (~50-62px).
 */
export const TOP_BAR_MIN_PX = 100

export function chromeRoom(r: ViewportReading): ChromeRoom {
  const keyboard = r.typing || r.innerHeight - r.vvHeight > KEYBOARD_MIN_PX
  if (keyboard) return { keyboard, bottom: "none" }
  const tabBar = r.ios && !r.standalone && r.screenHeight - r.innerHeight < TOP_BAR_MIN_PX
  return { keyboard, bottom: tabBar ? "tab-bar" : "none" }
}

/** iPhone, iPod, or an iPad that reports itself as a Mac. */
export function isIOS(ua: string, maxTouchPoints = 0): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)
}
