/**
 * Sensors by role, never by hardcoded name — device sensor names are hardware
 * facts (`LSM6DSM Gyroscope`, `Linear Acceleration`, `Orientation` on the
 * reference device). The casting is carried on the source and lands in any
 * score recorded from it, so a score can say what its numbers meant.
 */

export interface SensorCasting {
  /** Channels 1–3. `linear: true` means gravity was already removed. */
  acceleration?: { sensor: string; linear: boolean }
  /** Channels 4–6. */
  rotation?: { sensor: string; calibrated: boolean }
  /** Channels 7–9 (azimuth/pitch/roll in degrees on the device side). */
  attitude?: { sensor: string }
}

export interface CastingOverrides {
  acceleration?: string
  rotation?: string
  attitude?: string
}

function find(
  sensors: readonly string[],
  accept: (lower: string) => boolean,
): string | undefined {
  return sensors.find((name) => accept(name.toLowerCase()))
}

function resolveOverride(
  sensors: readonly string[],
  wanted: string,
): string {
  const match = sensors.find(
    (name) => name.toLowerCase() === wanted.toLowerCase(),
  )
  if (match === undefined) {
    throw new Error(`override names a sensor this device does not list: ${wanted}`)
  }
  return match
}

/** Cast the three roles from a device's sensor list. */
export function castRoles(
  sensors: readonly string[],
  overrides: CastingOverrides = {},
): SensorCasting {
  const casting: SensorCasting = {}

  if (overrides.acceleration !== undefined) {
    const sensor = resolveOverride(sensors, overrides.acceleration)
    casting.acceleration = {
      sensor,
      linear: sensor.toLowerCase().includes("linear"),
    }
  } else {
    const linear = find(sensors, (n) => n.includes("linear acceleration"))
    if (linear !== undefined) {
      casting.acceleration = { sensor: linear, linear: true }
    } else {
      const raw = find(
        sensors,
        (n) => n.includes("accelerometer") && !n.includes("uncalibrated"),
      )
      if (raw !== undefined) casting.acceleration = { sensor: raw, linear: false }
    }
  }

  if (overrides.rotation !== undefined) {
    const sensor = resolveOverride(sensors, overrides.rotation)
    casting.rotation = {
      sensor,
      calibrated: !sensor.toLowerCase().includes("uncalibrated"),
    }
  } else {
    const calibrated = find(
      sensors,
      (n) => n.includes("gyroscope") && !n.includes("uncalibrated"),
    )
    if (calibrated !== undefined) {
      casting.rotation = { sensor: calibrated, calibrated: true }
    } else {
      const any = find(sensors, (n) => n.includes("gyroscope"))
      if (any !== undefined) casting.rotation = { sensor: any, calibrated: false }
    }
  }

  if (overrides.attitude !== undefined) {
    casting.attitude = { sensor: resolveOverride(sensors, overrides.attitude) }
  } else {
    const exact = find(sensors, (n) => n === "orientation")
    const loose =
      exact ??
      find(
        sensors,
        (n) =>
          n.includes("orientation") &&
          !n.includes("device orientation") &&
          !n.includes("rotation vector"),
      )
    if (loose !== undefined) casting.attitude = { sensor: loose }
  }

  return casting
}

/** The distinct device sensor names a casting asks the bridge to stream. */
export function sensorNames(casting: SensorCasting): string[] {
  const names = [
    casting.acceleration?.sensor,
    casting.rotation?.sensor,
    casting.attitude?.sensor,
  ].filter((name): name is string => name !== undefined)
  return [...new Set(names)]
}
