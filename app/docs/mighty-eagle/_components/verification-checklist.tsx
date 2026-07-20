"use client"

import { useState } from "react"

export interface CheckItem {
  id: string
  check: string
  expect: string
}

export interface VerificationChecklistProps {
  items: CheckItem[]
}

/**
 * Session-local reading aid. No persistence, no API — a checkbox here is a
 * place to keep your finger, not a record of anything.
 */
export function VerificationChecklist({ items }: VerificationChecklistProps) {
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const done = items.filter((i) => checked[i.id]).length

  return (
    <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl overflow-hidden">
      <div className="px-4 py-2 bg-neutral-800/50 border-b border-neutral-700 flex items-center justify-between">
        <span className="font-mono text-xs text-emerald-400">Verification checklist</span>
        <span className="font-mono text-xs text-neutral-500">
          {done} / {items.length}
        </span>
      </div>
      <ul className="divide-y divide-neutral-800">
        {items.map((item) => {
          const isChecked = Boolean(checked[item.id])
          return (
            <li key={item.id}>
              <label className="flex items-start gap-3 p-4 cursor-pointer hover:bg-neutral-900 transition-colors">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => setChecked((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                  className="mt-1 shrink-0 accent-emerald-500"
                />
                <div className="min-w-0 flex-1">
                  <div
                    className={`font-mono text-xs break-all ${isChecked ? "text-neutral-500 line-through" : "text-neutral-200"}`}
                  >
                    {item.check}
                  </div>
                  <div className="text-xs text-neutral-500 mt-1 leading-relaxed">
                    expect: <span className="font-mono text-emerald-400/80">{item.expect}</span>
                  </div>
                </div>
              </label>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export interface ArmSwitchProps {
  steps: Array<{ armed: string; stoodDown: string }>
}

/**
 * The rollback contract as a switch you can flip. Both positions are
 * legitimate states — that is the whole design of the off-switch.
 */
export function ArmSwitch({ steps }: ArmSwitchProps) {
  const [state, setState] = useState<"armed" | "stood-down">("armed")
  const isArmed = state === "armed"

  return (
    <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl overflow-hidden">
      <div className="p-4 border-b border-neutral-800 flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg border border-neutral-700 overflow-hidden">
          <button
            type="button"
            onClick={() => setState("armed")}
            aria-pressed={isArmed}
            className={`px-3 py-1.5 font-mono text-xs transition-colors ${
              isArmed ? "bg-emerald-500/15 text-emerald-400" : "text-neutral-500 hover:text-neutral-300"
            }`}
          >
            armed
          </button>
          <button
            type="button"
            onClick={() => setState("stood-down")}
            aria-pressed={!isArmed}
            className={`px-3 py-1.5 font-mono text-xs transition-colors ${
              !isArmed ? "bg-amber-500/15 text-amber-400" : "text-neutral-500 hover:text-neutral-300"
            }`}
          >
            stood down
          </button>
        </div>
        <span className="font-mono text-xs text-neutral-500">
          {isArmed ? "scripts/mightyeagle_rollback.sh --rearm" : "scripts/mightyeagle_rollback.sh"}
        </span>
      </div>
      <ul className="divide-y divide-neutral-800">
        {steps.map((s, i) => (
          <li key={i} className="flex items-start gap-3 p-4">
            <span className="font-mono text-xs text-neutral-600 shrink-0 mt-0.5">{i + 1}</span>
            <span
              className={`font-mono text-xs leading-relaxed break-all ${isArmed ? "text-emerald-400" : "text-amber-400"}`}
            >
              {isArmed ? s.armed : s.stoodDown}
            </span>
          </li>
        ))}
      </ul>
      <div className="p-4 border-t border-neutral-800 text-sm text-neutral-400 leading-relaxed">
        Nothing deletes state, code, or config: the off-switch preserves re-arm capacity by design.
      </div>
    </div>
  )
}
