/**
 * A finished piece that stops in the middle goes on where it was (jgwill/Miadi#1430). Dependency-free, so
 * tests/piece-recovery.test.mjs compiles it alone and runs it in a browser.
 *
 * A stored file plays from an address that lasts a few minutes. When that address ends during a pause, the player asks
 * the media door for a new one, once, and goes back to the same second, playing or paused as it was. When that fails
 * too, the door is asked why (`?check=1`), and its sentence is said: a sign-in that ended is not a storage that does not
 * answer, and only the person can end the first.
 */

export interface Trouble {
  say: string
  /** The words of the press that tries again. Absent while the door is asked, and when trying again changes nothing. */
  open?: string
  /** The person has to sign in again before it can play. */
  signIn?: true
}

const NOT_NOW: Trouble = { say: "It does not play now.", open: "Try again" }
/** A failure this soon after a new address was asked for is not an address that ended. */
const AGAIN_AFTER_MS = 30_000

/** What the media door says of a stored file, or nothing when it does not say. */
async function askTheDoor(src: string): Promise<{ state?: string; say?: string; open?: string }> {
  try {
    const answer = await fetch(src.replace("raw=1", "check=1"), { cache: "no-store", signal: AbortSignal.timeout(8_000) })
    return (await answer.json()) ?? {}
  } catch {
    return {}
  }
}

/** Watches one player. `tell` hears what is wrong, or null when it is tried again. */
export function recovering(player: HTMLMediaElement, tell: (trouble: Trouble | null) => void) {
  let at = 0
  let played = false
  // Whether the person wants it to play. Chrome marks a player that failed as paused, and tells nobody.
  let playing = false
  let triedAt = 0
  let asked = 0
  let signedOut = false
  // A player that loads again says 0 before it knows its length, so only a player that has something is read.
  const keep = () => { if (player.readyState > 0) at = player.currentTime }
  const pressed = () => { played = playing = true }
  const paused = () => { if (!player.error) playing = false }

  // Where it goes on once it knows its length: the last load's only, as one that failed never got there.
  let next: { from: number; play: boolean } | null = null
  const loaded = () => {
    if (!next) return
    const { from, play } = next
    next = null
    // A piece that never started keeps the second its address names, its picture.
    if (played || from > 0) player.currentTime = from
    if (play) player.play().catch(() => {})
  }

  const load = (play: boolean) => {
    next = { from: at, play }
    triedAt = Date.now()
    asked += 1
    signedOut = false
    playing = play
    // The page's own button hears here the pause that Chrome did not tell.
    if (!play) player.dispatchEvent(new Event("pause"))
    // With "none" the browser would wait for a press before it asks for anything.
    player.preload = "metadata"
    player.load()
  }
  const why = (src: string) => {
    const question = ++asked
    void askTheDoor(src).then(({ state, say, open }) => {
      if (question !== asked) return
      if (signedOut && state === "ready") {
        // The person signed in again in another tab. The piece is back at its second, and starts at their press.
        tell(null)
        return load(false)
      }
      if (!say) return signedOut ? undefined : tell(NOT_NOW)
      signedOut = state === "signed_out"
      tell(signedOut ? { say, open: NOT_NOW.open, signIn: true } : { say, open })
    })
  }
  const failed = () => {
    if (played && Date.now() - triedAt >= AGAIN_AFTER_MS) return load(playing)
    const src = player.currentSrc || player.src
    if (!src.includes("raw=1")) return tell(NOT_NOW)
    tell({ say: NOT_NOW.say })
    why(src)
  }
  const back = () => { if (signedOut && document.visibilityState === "visible") why(player.currentSrc || player.src) }

  player.addEventListener("timeupdate", keep)
  player.addEventListener("seeking", keep)
  player.addEventListener("play", pressed)
  player.addEventListener("pause", paused)
  player.addEventListener("loadedmetadata", loaded)
  player.addEventListener("error", failed)
  document.addEventListener("visibilitychange", back)
  // The page's own HTML starts the player before this script runs, and its failure is then already past.
  if (player.error) failed()

  return {
    /** The person's own press: from the same second, playing if it was ever played. */
    again() {
      tell(null)
      load(played)
    },
    end() {
      asked += 1
      player.removeEventListener("timeupdate", keep)
      player.removeEventListener("seeking", keep)
      player.removeEventListener("play", pressed)
      player.removeEventListener("pause", paused)
      player.removeEventListener("loadedmetadata", loaded)
      player.removeEventListener("error", failed)
      document.removeEventListener("visibilitychange", back)
    },
  }
}
