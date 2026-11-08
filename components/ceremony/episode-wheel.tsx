"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ReturnLink } from "@/components/community/return-link"
import { ArrowRight, Check, CircleDashed, LockKeyhole, Plus, UsersRound } from "lucide-react"
import { CeremonyList } from "./ceremony-list"
import { episodeWheelHref, type EpisodeWheelView } from "@/lib/episode-wheel"
import styles from "./episode-wheel.module.css"

export type EpisodeWheelState =
  | { status: "loading" }
  | { status: "ready"; view: EpisodeWheelView }
  | { status: "error"; message: string }

/** Read what the wheel holds for one episode, as the signed-in reader (or an anonymous one) may see it. */
export function useEpisodeWheel(episode: string | null | undefined) {
  const [state, setState] = useState<EpisodeWheelState>({ status: "loading" })
  const load = useCallback(async () => {
    if (!episode) return setState({ status: "error", message: "No episode named" })
    try {
      const r = await fetch(episodeWheelHref.api(episode), { credentials: "include", cache: "no-store" })
      const body = (await r.json().catch(() => ({}))) as Partial<EpisodeWheelView> & { error?: string; message?: string }
      if (!r.ok) return setState({ status: "error", message: body.message ?? body.error ?? `HTTP ${r.status}` })
      setState({ status: "ready", view: body as EpisodeWheelView })
    } catch (e) {
      setState({ status: "error", message: e instanceof Error ? e.message : String(e) })
    }
  }, [episode])
  useEffect(() => {
    void load()
  }, [load])
  return { state, reload: load }
}

export interface EpisodeWheelProps {
  /** The episode folder name (or its number). */
  episode: string
  /** `auto` follows the app theme; `night` is for a surface that is always dark (the chronicle room). */
  tone?: "auto" | "night"
}

/**
 * One episode on the medicine wheel: whether it is registered, the ceremonies
 * held for it, the circles gathered for it, and the two doors that open a new
 * ceremony or a new circle already bound to it. Each link goes to this
 * episode's own records, never to a generic page. jgwill/medicine-wheel#141,
 * jgwill/Miadi#647.
 */
export function EpisodeWheel({ episode, tone = "auto" }: EpisodeWheelProps) {
  const { state, reload } = useEpisodeWheel(episode)
  const [registering, setRegistering] = useState<string | null>(null)

  async function register(path: string) {
    setRegistering("Registering…")
    try {
      const r = await fetch(`/api/chronicle/episodes/${encodeURIComponent(path)}/register`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      })
      const body = (await r.json().catch(() => ({}))) as { message?: string; error?: string }
      if (!r.ok) return setRegistering(body.message ?? body.error ?? `HTTP ${r.status}`)
      setRegistering(null)
      await reload()
    } catch (e) {
      setRegistering(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className={styles.root} data-tone={tone === "night" ? "night" : undefined}>
      {state.status === "loading" ? (
        <p className={styles.quiet}>Asking the wheel…</p>
      ) : state.status === "error" ? (
        <p className={styles.error}>wheel: {state.message}</p>
      ) : (
        <Body view={state.view} tone={tone} registering={registering} onRegister={register} onChanged={reload} />
      )}
    </div>
  )
}

function Body({ view, tone, registering, onRegister, onChanged }: { view: EpisodeWheelView; tone: "auto" | "night"; registering: string | null; onRegister: (path: string) => void; onChanged: () => Promise<void> }) {
  const { episode, registered, reader, ceremonies, circles, hosts, can } = view
  const path = episode.path
  const held = ceremonies.filter((c) => c.type !== "closing").length
  const mayHold = hosts.length > 0 || can.freestanding
  const gone = circles.filter((c) => c.gone)

  return (
    <>
      <div className={styles.node}>
        <code className={styles.nodeId}>{episode.node_id}</code>
        <div className={styles.nodeState}>
          {registered ? (
            <span className={styles.on}>
              <Check size={13} aria-hidden="true" />
              On the wheel
            </span>
          ) : (
            <span className={styles.off}>
              <CircleDashed size={13} aria-hidden="true" />
              Not registered
            </span>
          )}
          {!registered && can.register && (
            <button type="button" className={styles.smallButton} disabled={registering === "Registering…"} onClick={() => onRegister(path)}>
              {registering === "Registering…" ? "Registering…" : "Register on the wheel"}
            </button>
          )}
        </div>
        {registering && registering !== "Registering…" && <p className={styles.error}>{registering}</p>}
      </div>

      {!reader ? (
        <div className={styles.lock}>
          <span className={styles.lockIcon} aria-hidden="true">
            <LockKeyhole size={15} strokeWidth={1.75} />
          </span>
          <div>
            The ceremonies and circles of this episode are open to the people on the wheel.
            <div>
              <ReturnLink className={styles.primary}>
                Sign in to see them
              </ReturnLink>
            </div>
          </div>
        </div>
      ) : (
        <>
          <section className={styles.section} aria-label="Ceremonies of this episode">
            <h3 className={styles.sectionTitle}>Ceremonies</h3>
            <CeremonyList ceremonies={ceremonies} tone={tone} emptyText="No ceremony has been held for this episode yet." />
            {held > 0 && (
              <Link href={episodeWheelHref.ceremonies(path)} className={styles.more}>
                All ceremonies of this episode
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            )}
          </section>

          <section className={styles.section} aria-label="Circles of this episode">
            <h3 className={styles.sectionTitle}>Circles</h3>
            {circles.length === 0 ? (
              <p className={styles.quiet}>No circle has gathered for this episode yet.</p>
            ) : (
              <ul className={styles.circles}>
                {circles.filter((c) => !c.gone).map((c) => (
                  <li key={c.id}>
                    <Link href={episodeWheelHref.circle(c.id, path)} className={styles.circle}>
                      <UsersRound size={15} strokeWidth={1.75} className={styles.circleIcon} aria-hidden="true" />
                      <span className={styles.circleBody}>
                        <span className={styles.circleName}>{c.name}</span>
                        <span className={styles.circleMeta}>
                          {c.main && "root circle · "}
                          {c.ceremonies > 0 ? countLabel(c.ceremonies, c.open) : "opened for this episode"}
                          {c.member && " · you sit here"}
                          {!c.active && " · inactive"}
                        </span>
                      </span>
                      <ArrowRight size={14} className={styles.chevron} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
                {gone.length > 0 && (
                  // Deleted circles keep their ceremonies; one line says so instead of one dead row each.
                  <li>
                    <span className={styles.circle} data-gone title={gone.map((c) => c.id).join("\n")}>
                      <UsersRound size={15} strokeWidth={1.75} className={styles.circleIcon} aria-hidden="true" />
                      <span className={styles.circleBody}>
                        <span className={styles.circleName}>
                          {gone.length === 1 ? "A circle no longer on the wheel" : `${gone.length} circles no longer on the wheel`}
                        </span>
                        <span className={styles.circleMeta}>
                          {countLabel(
                            gone.reduce((n, c) => n + c.ceremonies, 0),
                            gone.reduce((n, c) => n + c.open, 0),
                          )}
                        </span>
                      </span>
                    </span>
                  </li>
                )}
              </ul>
            )}
            <MainCircle view={view} onChanged={onChanged} />
          </section>

          <div className={styles.actions}>
            {mayHold && (
              <Link href={episodeWheelHref.newCeremony(path)} className={styles.primary}>
                <Plus size={14} aria-hidden="true" />
                New ceremony
              </Link>
            )}
            {can.create_circle && (
              <Link href={episodeWheelHref.newCircle(path)} className={styles.secondary}>
                <Plus size={14} aria-hidden="true" />
                New circle
              </Link>
            )}
          </div>
          {!mayHold && (
            <p className={styles.quiet}>
              Holding a ceremony takes a seat in a circle: its facilitator, or a member who carries <em>facilitate ceremony</em>.
              {!can.create_circle && " An admin or a facilitator can open a circle for this episode."}
            </p>
          )}
        </>
      )}
    </>
  )
}

/**
 * The episode's root circle (its main circle), where its person and agent-spirits talk: its
 * facilitator chooses its name among the variations of the default, and a
 * person who may open circles opens it for an episode born without one.
 * jgwill/Miadi#867
 */
function MainCircle({ view, onChanged }: { view: EpisodeWheelView; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const main = view.main
  const current = main?.circle_id ? view.circles.find((c) => c.id === main.circle_id) : undefined

  async function send(url: string, method: "PATCH" | "POST", body: object) {
    setBusy(true)
    setError(null)
    try {
      const r = await fetch(url, { method, credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      const answer = (await r.json().catch(() => ({}))) as { error?: string; message?: string; mainCircle?: { state?: string; reason?: string } }
      if (!r.ok) return setError(answer.message ?? answer.error ?? `HTTP ${r.status}`)
      if (answer.mainCircle?.state === "owed") return setError(answer.mainCircle.reason ?? "The circle could not open")
      await onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  if (!main) return null
  if (!current) {
    if (!main.open) return null
    return (
      <div className={styles.mainCircle}>
        <button type="button" className={styles.smallButton} disabled={busy} onClick={() => send(episodeWheelHref.mainCircle(view.episode.path), "POST", {})}>
          {busy ? "Opening…" : `Open ${main.names[0]?.name ?? "the episode's root circle"}`}
        </button>
        {error && <p className={styles.error}>{error}</p>}
      </div>
    )
  }
  if (!main.rename) return null
  return (
    <div className={styles.mainCircle} role="group" aria-label="Name of the episode's root circle">
      <p className={styles.quiet}>Its name:</p>
      <div className={styles.nameChoices}>
        {main.names.map((n) => (
          <button
            key={n.key}
            type="button"
            className={styles.smallButton}
            aria-pressed={n.name === current.name}
            disabled={busy || n.name === current.name}
            onClick={() => send(`/api/circles/${encodeURIComponent(current.id)}`, "PATCH", { name: n.name })}
          >
            {n.name}
          </button>
        ))}
      </div>
      {error && <p className={styles.error}>{error}</p>}
    </div>
  )
}

function countLabel(ceremonies: number, open: number): string {
  return `${ceremonies} ${ceremonies === 1 ? "ceremony" : "ceremonies"}${open > 0 ? ` · ${open} open` : ""}`
}
