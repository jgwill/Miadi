"use client"

import { useCallback, useEffect, useState } from "react"

/**
 * Claude Code token usage and estimated cost, recomputed on every load.
 *
 * The numbers come from `/api/token-usage`, which runs
 * `_sessiondata/scripts/token_counter.py --json`: each API request is priced by
 * the model that served it, read from the session transcripts. Nothing is cached
 * here. Refresh runs the script again.
 */

type Tokens = {
  input_tokens: number
  output_tokens: number
  cache_read_input_tokens: number
  cache_write_5m_tokens: number
  cache_write_1h_tokens: number
}

type Bucket = Tokens & { sessions: number; requests: number; cost: number; unpriced_requests: number }

type Report = {
  generated_at: string
  window: { label: string; start: string; days: number }
  sources: { canonical: number; snapshot: number; no_source: number; unreadable: number; undated_turns: number }
  summary: Tokens & {
    sessions: number
    requests: number
    subagent_requests: number
    active_days: number
    cost: number
    unpriced_sessions: number
    unpriced_models: string[]
    cost_per_active_day: number | null
    run_rate_week: number | null
    run_rate_30d: number | null
  }
  by_day: (Bucket & { period: string })[]
  by_model: (Bucket & { model: string })[]
  sessions: (Tokens & {
    session_id: string
    last_activity: string
    model: string
    requests: number
    subagent_requests: number
    cost: number | null
    source: string
  })[]
  sessions_total: number
  pricing_per_mtok: Record<
    string,
    { input: number; output: number; cache_read: number; cache_write_5m: number; cache_write_1h: number }
  >
}

const PERIODS = [1, 7, 30, 90]

const CSS = `
.tu-root { min-height: 100vh; min-height: 100dvh; background: #0e0e0e; color: #ececec; font-family: system-ui, sans-serif; padding: 0 0 48px; }
.tu-head { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; padding: 20px 24px 16px; border-bottom: 1px solid #222; background: #111; }
.tu-title { margin: 0; font-size: 20px; font-weight: 650; }
.tu-sub { margin: 2px 0 0; color: #8a8a8a; font-size: 13px; }
.tu-spacer { flex: 1; }
.tu-periods { display: flex; gap: 6px; }
.tu-chip { background: #1a1a1a; border: 1px solid #333; color: #bdbdbd; border-radius: 999px; padding: 5px 12px; font-size: 13px; cursor: pointer; }
.tu-chip[aria-pressed="true"] { border-color: #b8892a; color: #f3d99c; }
.tu-refresh { background: #1a1a1a; border: 1px solid #333; color: #d4a843; border-radius: 6px; padding: 6px 14px; font-size: 13px; cursor: pointer; }
.tu-refresh:disabled { color: #8a7742; cursor: default; }
.tu-stamp { color: #6f6f6f; font-size: 12px; font-family: ui-monospace, monospace; }
.tu-body { max-width: 1200px; margin: 0 auto; padding: 0 24px; }
.tu-body[data-loading="true"] { opacity: 0.55; transition: opacity 0.2s; }
.tu-banner { margin: 16px 0 0; padding: 10px 14px; border-radius: 8px; font-size: 13px; border: 1px solid #5a3b12; background: #22180a; color: #f0cf8a; }
.tu-fault { border-color: #5a1a1a; background: #230d0d; color: #f2a5a5; }
.tu-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin: 20px 0 0; }
.tu-tile { background: #151515; border: 1px solid #242424; border-radius: 10px; padding: 14px 16px; }
.tu-tile__label { color: #8a8a8a; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; }
.tu-tile__value { font-size: 26px; font-weight: 650; margin-top: 6px; font-variant-numeric: tabular-nums; }
.tu-tile__note { color: #8a8a8a; font-size: 12px; margin-top: 4px; }
.tu-card { background: #151515; border: 1px solid #242424; border-radius: 10px; padding: 16px; margin: 16px 0 0; }
.tu-card h2 { margin: 0 0 12px; font-size: 15px; font-weight: 600; }
.tu-card h2 small { color: #8a8a8a; font-weight: 400; margin-left: 8px; }
.tu-chart { position: relative; height: 200px; margin: 8px 0 0 44px; border-bottom: 1px solid #3a3a3a; }
.tu-grid { position: absolute; left: 0; right: 0; top: 0; border-top: 1px dashed #2a2a2a; }
.tu-axis { position: absolute; left: -44px; width: 40px; text-align: right; color: #6f6f6f; font-size: 11px; font-variant-numeric: tabular-nums; }
.tu-bars { position: absolute; inset: 0; display: flex; align-items: flex-end; gap: 2px; }
.tu-col { position: relative; flex: 1; height: 100%; display: flex; align-items: flex-end; outline: none; cursor: default; }
.tu-bar { width: 100%; max-width: 40px; margin: 0 auto; background: #b8892a; border-radius: 4px 4px 0 0; }
.tu-col:hover .tu-bar, .tu-col:focus-visible .tu-bar { background: #d4a843; }
.tu-tip { position: absolute; bottom: calc(100% + 6px); left: 50%; transform: translateX(-50%); z-index: 2; white-space: nowrap; background: #202020; border: 1px solid #3a3a3a; border-radius: 6px; padding: 8px 10px; font-size: 12px; line-height: 1.5; pointer-events: none; }
.tu-tip[data-edge="start"] { left: 0; transform: none; }
.tu-tip[data-edge="end"] { left: auto; right: 0; transform: none; }
.tu-tip b { font-variant-numeric: tabular-nums; }
.tu-xlabels { display: flex; gap: 2px; margin-left: 44px; }
.tu-xlabels span { flex: 1; text-align: center; white-space: nowrap; color: #6f6f6f; font-size: 11px; font-variant-numeric: tabular-nums; }
.tu-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
.tu-table { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
.tu-table th { text-align: right; color: #8a8a8a; font-weight: 500; padding: 6px 10px; border-bottom: 1px solid #2a2a2a; white-space: nowrap; }
.tu-table td { text-align: right; padding: 6px 10px; border-bottom: 1px solid #1e1e1e; white-space: nowrap; }
.tu-table th:first-child, .tu-table td:first-child { text-align: left; }
.tu-table td.tu-left, .tu-table th.tu-left { text-align: left; }
.tu-mono { font-family: ui-monospace, monospace; font-size: 12px; }
.tu-share { display: inline-block; width: 80px; height: 6px; background: #242424; border-radius: 3px; vertical-align: middle; margin-right: 8px; overflow: hidden; }
.tu-share i { display: block; height: 100%; background: #b8892a; border-radius: 3px; }
.tu-muted { color: #8a8a8a; }
.tu-details summary { cursor: pointer; color: #8a8a8a; font-size: 13px; margin-top: 12px; }
.tu-foot { color: #8a8a8a; font-size: 12px; line-height: 1.6; margin: 16px 0 0; }
@media (max-width: 760px) {
  .tu-head { padding: 16px; }
  .tu-body { padding: 0 16px; }
  .tu-spacer { display: none; }
  .tu-tile__value { font-size: 22px; }
}
`

function fmtCost(n: number | null | undefined, digits = 2): string {
  if (n == null) return "?"
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

function fmtInt(n: number): string {
  return n.toLocaleString("en-US")
}

function fmtTok(n: number): string {
  for (const [limit, suffix] of [[1e9, "B"], [1e6, "M"], [1e3, "k"]] as const) {
    if (Math.abs(n) >= limit) return (n / limit).toFixed(1) + suffix
  }
  return String(n)
}

function cacheWrite(t: Tokens): number {
  return t.cache_write_5m_tokens + t.cache_write_1h_tokens
}

/** The smallest 1/2/5 × 10^k at or above n, so the top gridline reads cleanly. */
function niceCeil(n: number): number {
  if (n <= 0) return 1
  const pow = 10 ** Math.floor(Math.log10(n))
  for (const step of [1, 2, 5, 10]) if (step * pow >= n) return step * pow
  return 10 * pow
}

function DailyChart({ days }: { days: Report["by_day"] }) {
  const [active, setActive] = useState<number | null>(null)
  const top = niceCeil(Math.max(...days.map((d) => d.cost), 0))
  const labelEvery = Math.max(1, Math.ceil(days.length / 10))

  return (
    <>
      <div className="tu-chart">
        <div className="tu-grid" />
        <span className="tu-axis" style={{ top: -7 }}>{fmtCost(top, 0)}</span>
        <span className="tu-axis" style={{ bottom: -7 }}>$0</span>
        <div className="tu-bars">
          {days.map((d, i) => {
            const edge = i < days.length * 0.2 ? "start" : i >= days.length * 0.8 ? "end" : undefined
            return (
              <div
                key={d.period}
                className="tu-col"
                tabIndex={0}
                aria-label={`${d.period}: ${fmtCost(d.cost)}, ${fmtInt(d.requests)} requests`}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                <div className="tu-bar" style={{ height: d.cost > 0 ? `max(2px, ${(d.cost / top) * 100}%)` : 0 }} />
                {active === i && (
                  <div className="tu-tip" data-edge={edge}>
                    {d.period}
                    <br />
                    cost <b>{fmtCost(d.cost)}</b>
                    {d.unpriced_requests > 0 && " + unpriced"}
                    <br />
                    <b>{fmtInt(d.requests)}</b> requests · <b>{d.sessions}</b> sessions
                    <br />
                    output <b>{fmtTok(d.output_tokens)}</b> · cache read <b>{fmtTok(d.cache_read_input_tokens)}</b>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <div className="tu-xlabels">
        {days.map((d, i) => (
          <span key={d.period}>{i % labelEvery === 0 ? d.period.slice(5) : ""}</span>
        ))}
      </div>
    </>
  )
}

export default function TokenUsagePage() {
  const [days, setDays] = useState<number | null>(null)
  const [report, setReport] = useState<Report | null>(null)
  const [fault, setFault] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // The period lives in the URL so a link reopens the same window.
  useEffect(() => {
    const fromUrl = Number(new URLSearchParams(window.location.search).get("days"))
    setDays(Number.isInteger(fromUrl) && fromUrl >= 1 && fromUrl <= 365 ? fromUrl : 7)
  }, [])

  const load = useCallback(async (period: number) => {
    setLoading(true)
    setFault(null)
    try {
      const res = await fetch(`/api/token-usage?days=${period}`, { cache: "no-store" })
      let body: unknown = null
      try { body = await res.json() } catch { body = null }
      // A 401 or 502 still answers JSON, so read the status before trusting the body.
      if (!res.ok) {
        const message = (body as { message?: unknown } | null)?.message
        setFault(`${res.status}: ${typeof message === "string" ? message : res.statusText}`)
        return
      }
      setReport(body as Report)
    } catch (e) {
      setFault(`could not reach the portal: ${e instanceof Error ? e.message : "network error"}`)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (days == null) return
    const url = new URL(window.location.href)
    url.searchParams.set("days", String(days))
    window.history.replaceState(null, "", url)
    load(days)
  }, [days, load])

  const s = report?.summary
  const totalModelCost = report ? report.by_model.reduce((sum, m) => sum + m.cost, 0) : 0

  return (
    <div className="tu-root">
      <style>{CSS}</style>

      <header className="tu-head">
        <div>
          <h1 className="tu-title">Token usage</h1>
          <p className="tu-sub">Claude Code sessions, each request priced by the model that served it</p>
        </div>
        <div className="tu-spacer" />
        <div className="tu-periods" role="group" aria-label="Period">
          {PERIODS.map((p) => (
            <button key={p} className="tu-chip" aria-pressed={days === p} onClick={() => setDays(p)}>
              {p === 1 ? "24 h" : `${p} days`}
            </button>
          ))}
        </div>
        <button className="tu-refresh" disabled={loading || days == null} onClick={() => days != null && load(days)}>
          {loading ? "Counting…" : "Refresh"}
        </button>
        {report && <span className="tu-stamp">generated {report.generated_at.slice(11, 19)}</span>}
      </header>

      <main className="tu-body" data-loading={loading && report != null}>
        {fault && <div className="tu-banner tu-fault">{fault}</div>}
        {!report && !fault && <p className="tu-muted" style={{ marginTop: 24 }}>Running token_counter.py…</p>}

        {report && s && (
          <>
            {s.unpriced_models.length > 0 && (
              <div className="tu-banner">
                {s.unpriced_sessions > 0 ? `${s.unpriced_sessions} sessions` : "Some requests"} are unpriced, and the
                totals below leave them out. Models missing from the price table: {s.unpriced_models.join(", ")}
              </div>
            )}

            <section className="tu-tiles">
              <div className="tu-tile">
                <div className="tu-tile__label">Estimated cost</div>
                <div className="tu-tile__value">{fmtCost(s.cost)}</div>
                <div className="tu-tile__note">{report.window.label}</div>
              </div>
              <div className="tu-tile">
                <div className="tu-tile__label">Run rate</div>
                <div className="tu-tile__value">{s.run_rate_30d == null ? "—" : fmtCost(s.run_rate_30d, 0)}</div>
                <div className="tu-tile__note">
                  {s.run_rate_week == null ? "needs a window of 1 day or more" : `per 30 days · ${fmtCost(s.run_rate_week, 0)} per week`}
                </div>
              </div>
              <div className="tu-tile">
                <div className="tu-tile__label">API requests</div>
                <div className="tu-tile__value">{fmtInt(s.requests)}</div>
                <div className="tu-tile__note">
                  {fmtInt(s.subagent_requests)} from subagents · {s.sessions} sessions
                </div>
              </div>
              <div className="tu-tile">
                <div className="tu-tile__label">Output tokens</div>
                <div className="tu-tile__value">{fmtTok(s.output_tokens)}</div>
                <div className="tu-tile__note">fresh input {fmtTok(s.input_tokens)}</div>
              </div>
              <div className="tu-tile">
                <div className="tu-tile__label">Cache read tokens</div>
                <div className="tu-tile__value">{fmtTok(s.cache_read_input_tokens)}</div>
                <div className="tu-tile__note">written {fmtTok(cacheWrite(s))}</div>
              </div>
            </section>

            {report.by_day.length > 0 && (
              <section className="tu-card">
                <h2>
                  Cost per day
                  <small>
                    {s.cost_per_active_day == null ? "" : `${fmtCost(s.cost_per_active_day)} per active day`}
                  </small>
                </h2>
                <DailyChart days={report.by_day} />
                <details className="tu-details">
                  <summary>Show as a table</summary>
                  <div className="tu-scroll">
                    <table className="tu-table">
                      <thead>
                        <tr>
                          <th>Day</th><th>Sessions</th><th>Requests</th><th>Output</th><th>Cache read</th>
                          <th>Cache write</th><th>Cost</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...report.by_day].reverse().map((d) => (
                          <tr key={d.period}>
                            <td>{d.period}</td>
                            <td>{d.sessions}</td>
                            <td>{fmtInt(d.requests)}</td>
                            <td>{fmtTok(d.output_tokens)}</td>
                            <td>{fmtTok(d.cache_read_input_tokens)}</td>
                            <td>{fmtTok(cacheWrite(d))}</td>
                            <td>{fmtCost(d.cost)}{d.unpriced_requests > 0 ? " +?" : ""}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </section>
            )}

            <section className="tu-card">
              <h2>By model</h2>
              <div className="tu-scroll">
                <table className="tu-table">
                  <thead>
                    <tr>
                      <th>Model</th><th>Sessions</th><th>Requests</th><th>Output</th><th>Cache read</th>
                      <th>Cache write</th><th className="tu-left">Share of cost</th><th>Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.by_model.map((m) => {
                      const share = totalModelCost > 0 ? m.cost / totalModelCost : 0
                      return (
                        <tr key={m.model}>
                          <td className="tu-mono">{m.model}</td>
                          <td>{m.sessions}</td>
                          <td>{fmtInt(m.requests)}</td>
                          <td>{fmtTok(m.output_tokens)}</td>
                          <td>{fmtTok(m.cache_read_input_tokens)}</td>
                          <td>{fmtTok(cacheWrite(m))}</td>
                          <td className="tu-left">
                            <span className="tu-share"><i style={{ width: `${share * 100}%` }} /></span>
                            {(share * 100).toFixed(1)}%
                          </td>
                          <td>{m.unpriced_requests > 0 && m.cost === 0 ? "unpriced" : fmtCost(m.cost)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="tu-card">
              <h2>
                Sessions
                <small>
                  {report.sessions.length < report.sessions_total
                    ? `${report.sessions.length} costliest of ${report.sessions_total}`
                    : `all ${report.sessions_total}, costliest first`}
                </small>
              </h2>
              <div className="tu-scroll">
                <table className="tu-table">
                  <thead>
                    <tr>
                      <th>Session</th><th className="tu-left">Last activity</th><th className="tu-left">Model</th>
                      <th>Requests</th><th>Subagent</th><th>Output</th><th>Cache read</th><th>Cost</th>
                      <th className="tu-left">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.sessions.map((r) => (
                      <tr key={r.session_id}>
                        <td className="tu-mono" title={r.session_id}>{r.session_id.slice(0, 8)}</td>
                        <td className="tu-left">{r.last_activity.slice(5, 16).replace("T", " ")}</td>
                        <td className="tu-left tu-mono">{r.model}</td>
                        <td>{fmtInt(r.requests)}</td>
                        <td>{fmtInt(r.subagent_requests)}</td>
                        <td>{fmtTok(r.output_tokens)}</td>
                        <td>{fmtTok(r.cache_read_input_tokens)}</td>
                        <td>{fmtCost(r.cost)}</td>
                        <td className="tu-left tu-muted">{r.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="tu-card">
              <h2>Rates used <small>US dollars per million tokens</small></h2>
              <div className="tu-scroll">
                <table className="tu-table">
                  <thead>
                    <tr>
                      <th>Model</th><th>Input</th><th>Output</th><th>Cache read</th><th>Cache write 5 min</th>
                      <th>Cache write 1 h</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(report.pricing_per_mtok).map(([model, p]) => (
                      <tr key={model}>
                        <td className="tu-mono">{model}</td>
                        <td>{fmtCost(p.input)}</td>
                        <td>{fmtCost(p.output)}</td>
                        <td>{fmtCost(p.cache_read)}</td>
                        <td>{fmtCost(p.cache_write_5m)}</td>
                        <td>{fmtCost(p.cache_write_1h)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <p className="tu-foot">
              Window starts {report.window.start.replace("T", " ").slice(0, 16)}. Transcripts read:{" "}
              {report.sources.canonical} live, {report.sources.snapshot} snapshot
              {report.sources.no_source > 0 && `, ${report.sources.no_source} unreadable (another OS user's sessions)`}.
              Each API request is counted once. The estimate uses list prices and does not reflect plan billing.
            </p>
          </>
        )}
      </main>
    </div>
  )
}
