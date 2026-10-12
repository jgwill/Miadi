/**
 * The fire in the forge (jgwill/Miadi#747): lit, STC events and steers reach
 * the seats; banked, the forge stops STC webhook events from steering stcbot,
 * and a steer is held for its seat instead of being lost.
 *
 * `GET /api/forge-state` answers whether it is lit, for anyone, and whether
 * this reader may tend it (`tend_fire`). `POST /api/forge-state {state}` lights
 * or banks it, for someone who may tend it.
 */

import type { MiadiApi } from "./api.js"

export interface ForgeState {
  lit: boolean
  /** This reader holds `tend_fire`. */
  mayTend: boolean
}

export async function readForge(api: MiadiApi): Promise<ForgeState> {
  const answer = await api.getAsWriter<{ isOpen?: boolean; canToggle?: boolean }>("/api/forge-state")
  return { lit: answer.isOpen === true, mayTend: answer.canToggle === true }
}

/** Light (`true`) or bank (`false`) the fire. Answers whether it is lit now. */
export async function tendForge(api: MiadiApi, lit: boolean): Promise<boolean> {
  const answer = await api.post<{ isOpen?: boolean }>("/api/forge-state", { state: lit })
  return answer.isOpen === true
}

/** What changes when the fire is lit or banked, read before the person confirms it. */
export function forgeChange(litNow: boolean): string[] {
  return litNow
    ? ["The fire is lit now.", "Banking it stops STC webhook events from steering stcbot. A steer sent meanwhile is held for its seat, not lost (jgwill/Miadi#747)."]
    : ["The fire is banked now.", "Lighting it lets STC events steer stcbot again, and steers held for the seats go through."]
}
