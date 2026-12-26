#!/usr/bin/env node
/**
 * miadi-media-door: the media door as a service. Listens on 127.0.0.1 (MIADI_MEDIA_DOOR_PORT, 3371) behind the
 * factory's tunnel, which carries media.sanctuaireagentique.com to it.
 */

import { createServer, type Server } from "node:http"
import path from "node:path"
import { privateMediaPlaces } from "@miadi/inquiry-weave/private-media"
import { createDoor } from "./door.js"
import { miadiIdentify, miadiTokenShape, writerIdentify } from "./identity.js"
import { MediaState, doorUrl, loadService } from "./state.js"

export async function startDoor(env: Readonly<Record<string, string | undefined>> = process.env): Promise<Server> {
  const service = await loadService(env)
  const state = MediaState.fromEnv(env)
  const { MIADI_API_TOKEN_WRITER: writer, MIADI_API_TOKEN_READER: reader } = env
  // A host that does not know the shared reader token asks Miadi about every token, so that one still opens.
  const mayAsk = reader ? miadiTokenShape(reader, writer) : undefined
  const identify = writerIdentify(writer, miadiIdentify(env.MIADI_MEDIA_IDENTITY_URL || "http://127.0.0.1:3335", undefined, { mayAsk }))
  const places = privateMediaPlaces(env)
  const handler = createDoor({
    service,
    state,
    identify,
    publicUrl: doorUrl(env),
    readSeconds: Number(env.MIADI_MEDIA_READ_SECONDS || 300),
    maxUploadBytes: env.MIADI_MEDIA_DOOR_MAX_BYTES ? Number(env.MIADI_MEDIA_DOOR_MAX_BYTES) : undefined,
    prefixes: (env.MIADI_MEDIA_DOOR_PREFIXES ?? "/media").split(",").map((p) => p.trim()).filter(Boolean),
    signedInUrl: env.MIADI_MEDIA_SIGNED_IN_URL ?? "https://miadi.sanctuaireagentique.com/media",
    signInPage: env.MIADI_MEDIA_SIGN_IN_PAGE ?? "/me",
    appUrl: env.MIADI_MEDIA_APP_URL ?? "https://miadi.sanctuaireagentique.com",
    chronicleRoot: places.chronicleRoot,
    filmBooksDir: env.MIADI_FILM_BOOKS_DIR || "/srv/miadi/factory/film-books",
    privateFolders: places.folders,
    sessionHours: env.MIADI_MEDIA_SESSION_HOURS ? Number(env.MIADI_MEDIA_SESSION_HOURS) : undefined,
  })
  const port = Number(env.MIADI_MEDIA_DOOR_PORT || 3371)
  const host = env.MIADI_MEDIA_DOOR_HOST || "127.0.0.1"
  const server = createServer((req, res) => void handler(req, res))
  server.requestTimeout = 0
  await new Promise<void>((resolve) => server.listen(port, host, resolve))
  console.log(`miadi-media-door on http://${host}:${port} for ${doorUrl(env)}, state ${state.dir}`)
  return server
}

const invoked = process.argv[1] && path.basename(process.argv[1]).replace(/\.js$/, "")
if (invoked === "server" || invoked === "miadi-media-door") {
  startDoor().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
}
