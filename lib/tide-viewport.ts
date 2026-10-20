/* What covers the bottom of the phone sheet: the keyboard, Safari's floating
 * tab bar, or nothing. The composer keeps exactly that much room under its
 * controls, and no more (jgwill/Miadi#838).
 *
 * React-free, like lib/tide-agent-activity.ts, so the rules are asserted
 * directly (tests/tide-viewport.test.mjs).
 *
 * What a phone showed (iOS 26, 2026-10-20):
 * - With the address bar on top, nothing floats over the bottom of the page.
 *   The 96px kept for a bottom tab bar was empty space under the composer.
 * - With the keyboard up, the visual viewport runs down to the keyboard, and
 *   Safari's AutoFill pills and its hide-keyboard button float over the last
 *   ~64px of it. `innerHeight - visualViewport.height` stayed under 120, so the
 *   old keyboard test never fired; a focused field is the reliable signal.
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
  /** iOS 26 or later: the keyboard's accessory row floats over the page. */
  iosFloatingAccessory: boolean
  /** Opened from the home screen: no browser bars at all. */
  standalone: boolean
}

/** none: only the safe area · tab-bar: Safari's bottom bar floats over the page · accessory: the keyboard's pills do */
export type BottomRoom = "none" | "tab-bar" | "accessory"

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
  if (keyboard) return { keyboard, bottom: r.ios && r.iosFloatingAccessory ? "accessory" : "none" }
  const tabBar = r.ios && !r.standalone && r.screenHeight - r.innerHeight < TOP_BAR_MIN_PX
  return { keyboard, bottom: tabBar ? "tab-bar" : "none" }
}

/** iPhone, iPod, or an iPad that reports itself as a Mac. */
export function isIOS(ua: string, maxTouchPoints = 0): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)
}

/**
 * iOS 26 froze the OS token at 18_6, so Safari's `Version/NN` is the number to
 * read. Other iOS browsers carry no `Version/`; they share Safari's keyboard
 * and are taken as current.
 */
export function hasFloatingAccessory(ua: string): boolean {
  const version = /Version\/(\d+)/.exec(ua)
  if (version) return Number(version[1]) >= 26
  const os = /OS (\d+)_/.exec(ua)
  return os ? Number(os[1]) >= 18 : true
}
