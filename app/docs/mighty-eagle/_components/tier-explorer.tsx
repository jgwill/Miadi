"use client"

import { useState } from "react"

export type ChannelId = "cli" | "telegram" | "webhook"

export interface ToolEntry {
  name: string
  toolset: "miadi" | "miadi-readonly"
  args: string
  behavior: string
}

export interface ChannelEntry {
  id: ChannelId
  label: string
  trust: string
  toolsets: Array<"miadi" | "miadi-readonly" | "file" | "terminal" | "hermes-telegram">
}

export interface TierExplorerProps {
  channels: ChannelEntry[]
  tools: ToolEntry[]
}

export function TierExplorer({ channels, tools }: TierExplorerProps) {
  // Start on webhook: it is the security-load-bearing case.
  const [channelId, setChannelId] = useState<ChannelId>("webhook")
  const channel = channels.find((c) => c.id === channelId) ?? channels[0]

  if (!channel) return null

  const reachable = (t: ToolEntry) => channel.toolsets.includes(t.toolset)
  const reachableCount = tools.filter(reachable).length

  return (
    <div className="space-y-4">
      {/* Channel tabs */}
      <div className="flex gap-2 overflow-x-auto">
        {channels.map((c) => {
          const isSelected = c.id === channel.id
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setChannelId(c.id)}
              aria-pressed={isSelected}
              className={`shrink-0 rounded-lg border px-4 py-2 font-mono text-sm transition-colors ${
                isSelected
                  ? "bg-emerald-500/10 border-emerald-500/60 text-emerald-400"
                  : "border-neutral-800 text-neutral-500 hover:border-neutral-600 hover:text-neutral-300"
              }`}
            >
              {c.label}
            </button>
          )
        })}
      </div>

      {/* Selected channel summary */}
      <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
        <div className="text-sm text-neutral-300 leading-relaxed mb-3">{channel.trust}</div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-600">
            platform_toolsets
          </span>
          {channel.toolsets.map((ts) => (
            <span
              key={ts}
              className="font-mono text-xs rounded-full border border-neutral-700 px-2 py-0.5 text-neutral-300"
            >
              {ts}
            </span>
          ))}
          <span className="font-mono text-xs text-emerald-400 ml-auto">
            {reachableCount} / {tools.length} miadi tools
          </span>
        </div>
      </div>

      {/* The eight tools */}
      <ul className="space-y-2">
        {tools.map((t) => {
          const lit = reachable(t)
          return (
            <li
              key={t.name}
              className={`rounded-xl border p-4 transition-opacity ${
                lit ? "border-neutral-700 bg-neutral-900/50" : "border-neutral-900 bg-neutral-950 opacity-40"
              }`}
            >
              <div className="flex flex-wrap items-baseline gap-2 mb-2">
                <span
                  className={`font-mono text-sm font-semibold ${
                    lit ? "text-emerald-400" : "text-neutral-400 line-through"
                  }`}
                >
                  {t.name}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-600">
                  {t.toolset}
                </span>
              </div>
              <div className="font-mono text-xs text-neutral-500 mb-2 break-all">args: {t.args}</div>
              <div className="text-sm text-neutral-300 leading-relaxed">{t.behavior}</div>
              {!lit && (
                <div className="font-mono text-xs text-amber-400/80 mt-2">
                  not reachable from this channel
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {/* The security-load-bearing footer */}
      <div className="rounded-xl border-2 border-amber-500/60 bg-amber-500/5 p-4 md:p-5">
        <div className="font-mono text-xs uppercase tracking-widest text-amber-400 mb-3">
          This paragraph is security-load-bearing
        </div>
        <div className="space-y-3 text-sm text-neutral-200 leading-relaxed">
          <p>
            <strong className="text-amber-400">Both config keys are required.</strong> Upstream semantics: a
            plugin toolset the platform has never <em>seen</em> default-enables on every platform.{" "}
            <span className="font-mono text-xs bg-neutral-800 rounded px-1.5 py-0.5 text-amber-300">
              platform_toolsets
            </span>{" "}
            alone therefore does NOT restrict a new plugin toolset —{" "}
            <span className="font-mono text-xs bg-neutral-800 rounded px-1.5 py-0.5 text-amber-300">
              known_plugin_toolsets
            </span>{" "}
            marks it known per platform, flipping absence-from-the-list to <em>disabled</em>.
          </p>
          <p className="text-neutral-300">
            This is also on the fork-policy pin-bump checklist: a pin change that alters these semantics
            silently widens what webhook-borne, outsider-authored text can reach.
          </p>
        </div>
      </div>
    </div>
  )
}
