/**
 * The ceremonies a session takes part in, named at its launch, new or resumed: `mct new … --ceremony <id>`, once for
 * each (jgwill/Miadi#1124).
 *
 * `mct` asks Miadi one question of each before it starts anything: may a session of this account take part in it? The
 * participation itself is written by the session, at its start, with the account's own key: the capture plugin
 * `miadi-session-observability` reads `MIADI_CEREMONY` in the agent's environment (several since 0.1.72).
 */

import { ACCOUNT_TOKEN_ENV, ApiError, connectApi, PERSON_TOKEN_ENV, TOKEN_ENV } from "./api.js"

/** What a session does in the ceremony: the wheel's own four words (`PARTICIPATION_ROLES`). */
export const CEREMONY_ROLES = ["worker", "witness", "coordinator", "companion"] as const
export type CeremonyRole = (typeof CEREMONY_ROLES)[number]

export interface NamedCeremony {
  id: string
  role: CeremonyRole
}

const CEREMONY_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

/** The id in `miadi-ceremony://<id>`, or the id itself. */
export function ceremonyIdOf(given: string): string {
  const id = given.trim().replace(/^miadi-ceremony:(\/\/)?/, "").replace(/\/+$/, "")
  if (!CEREMONY_ID.test(id)) throw new Error(`--ceremony takes a ceremony's whole id, or its address miadi-ceremony://<id>, got ${JSON.stringify(given)}`)
  return id
}

export function namedCeremony(given: string, role: string | null): NamedCeremony {
  const id = ceremonyIdOf(given)
  const named = role?.trim() || "worker"
  if (!(CEREMONY_ROLES as readonly string[]).includes(named)) throw new Error(`--role is one of ${CEREMONY_ROLES.join(", ")}, got ${JSON.stringify(role)}`)
  return { id, role: named as CeremonyRole }
}

/** Each ceremony named, once, all in the one role the launch gives. */
export function namedCeremonies(given: readonly string[], role: string | null): NamedCeremony[] {
  const named = given.map((one) => namedCeremony(one, role))
  return named.filter((one, at) => named.findIndex((other) => other.id === one.id) === at)
}

/** What the agent's environment carries, for its hooks to read: the ids, separated by commas, and their one role. */
export function ceremonyEnv(ceremonies: readonly NamedCeremony[]): Record<string, string> {
  return ceremonies.length ? { MIADI_CEREMONY: ceremonies.map((one) => one.id).join(","), MIADI_CEREMONY_ROLE: ceremonies[0]!.role } : {}
}

/**
 * Why a session of this account cannot take part in the ceremony, in words a person reads, or null when it can.
 * Asked with the key the session signs with: the account's own, else the person's.
 */
export async function whyNotJoin(ceremony: NamedCeremony, env: NodeJS.ProcessEnv = process.env): Promise<string | null> {
  const address = `miadi-ceremony://${ceremony.id}`
  const key = env[ACCOUNT_TOKEN_ENV]?.trim() || env[PERSON_TOKEN_ENV]?.trim()
  if (!key) return `This account holds no key to Miadi (${ACCOUNT_TOKEN_ENV}), so no session of it can take part in ${address}. Nothing was started.`
  const { api, warning } = await connectApi(env.MIADI_API_URL?.trim() || undefined, { ...env, [PERSON_TOKEN_ENV]: key, [TOKEN_ENV]: "" })
  if (!api) return `Miadi does not answer, so ${address} could not be asked whether a session of this account may take part. Nothing was started.`
  if (warning) return `${warning} So ${address} could not be asked. Nothing was started.`
  try {
    const { can } = await api.get<{ can?: { join: boolean; why?: string } }>(`/api/ceremony/${encodeURIComponent(ceremony.id)}/participations`)
    if (!can) return `The Miadi at ${api.base} is older than sessions in ceremonies: it does not say who may take part. Nothing was started.`
    return can.join ? null : `${can.why ?? "No session of this account takes part in this ceremony."} (${address}) Nothing was started.`
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 0
    if (status === 401) return `Miadi does not know this account's key, so ${address} could not be asked. Nothing was started.`
    if (status === 403) return `This account may not read ${address}: its circle is not open to it. Nothing was started.`
    if (status === 404) return `There is no ceremony ${address}. Give its whole id. Nothing was started.`
    return `Miadi (${api.base}) did not answer about ${address}: ${(error as Error).message}. Nothing was started.`
  }
}
