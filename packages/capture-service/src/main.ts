#!/usr/bin/env node
/**
 * Boot — resolve configuration from the environment, wire the driver the
 * deployment named, and listen. Same service, same routes, different drivers:
 *
 * - `MIADI_CAPTURE_DRIVER=file-import` (default) — the gaia/reference driver;
 *   takes are ingested from existing files, no microphone needed.
 * - `MIADI_CAPTURE_DRIVER=termux` — the device driver over
 *   `termux-microphone-record`, with the ffmpeg segment joiner.
 *
 * Pending registrations queued by earlier runs are retried once at boot,
 * best-effort — a wheel that is down at boot is a delay, not a loss.
 */

import { resolveConfig } from "./config.js"
import { CaptureService } from "./service.js"
import { FileImportDriver, ConcatSegmentJoiner } from "./drivers/file-import.js"
import { TermuxMicrophoneDriver } from "./drivers/termux.js"
import { FfmpegSegmentJoiner } from "./drivers/ffmpeg.js"
import { GroqTranscriber } from "./transcription.js"

const config = resolveConfig()

const service =
  config.driver === "termux"
    ? new CaptureService({
        config,
        driver: new TermuxMicrophoneDriver(),
        joiner: new FfmpegSegmentJoiner(),
        transcriber: new GroqTranscriber({ defaultLanguage: config.language }),
      })
    : new CaptureService({
        config,
        driver: new FileImportDriver(),
        joiner: new ConcatSegmentJoiner(),
        transcriber: new GroqTranscriber({ defaultLanguage: config.language }),
      })

const flushed = await service.flushPending().catch(() => ({ delivered: 0, remaining: -1 }))

const server = service.createServer()
server.listen(config.port, config.host, () => {
  console.log(`[capture-service] listening on http://${config.host}:${config.port}/api/captures`)
  console.log(`[capture-service] driver: ${config.driver}  device: ${config.device}`)
  console.log(`[capture-service] takes: ${config.takesDir}`)
  console.log(`[capture-service] registry: ${config.mwApiUrl}/api/captures`)
  if (flushed.delivered > 0 || flushed.remaining > 0) {
    console.log(
      `[capture-service] pending registrations: ${flushed.delivered} delivered, ${flushed.remaining} still queued`,
    )
  }
})
