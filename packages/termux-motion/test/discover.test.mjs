import test from "node:test"
import assert from "node:assert/strict"
import { castRoles, sensorNames } from "../dist/index.js"

// The reference device's list, as measured on ilex 2026-08-15.
const ILEX_SENSORS = [
  "LSM6DSM Accelerometer",
  "AK09915 Magnetometer",
  "AK09915 Magnetometer Uncalibrated",
  "LSM6DSM Gyroscope",
  "LSM6DSM Gyroscope Uncalibrated",
  "BMP280 Pressure",
  "LSM6DSM Accelerometer Uncalibrated",
  "Gravity",
  "Linear Acceleration",
  "Rotation Vector",
  "Game Rotation Vector",
  "Geomagnetic Rotation Vector",
  "Orientation",
  "Device Orientation",
  "LSM6DSM Step Detector",
]

test("the reference device casts linear acceleration, calibrated gyro, orientation", () => {
  const casting = castRoles(ILEX_SENSORS)
  assert.deepEqual(casting.acceleration, {
    sensor: "Linear Acceleration",
    linear: true,
  })
  assert.deepEqual(casting.rotation, {
    sensor: "LSM6DSM Gyroscope",
    calibrated: true,
  })
  assert.deepEqual(casting.attitude, { sensor: "Orientation" })
  assert.deepEqual(sensorNames(casting), [
    "Linear Acceleration",
    "LSM6DSM Gyroscope",
    "Orientation",
  ])
})

test("without a linear sensor the raw accelerometer steps in, declared", () => {
  const casting = castRoles(["LSM6DSM Accelerometer", "LSM6DSM Gyroscope"])
  assert.deepEqual(casting.acceleration, {
    sensor: "LSM6DSM Accelerometer",
    linear: false,
  })
  assert.equal(casting.attitude, undefined)
})

test("Device Orientation never masquerades as attitude", () => {
  const casting = castRoles(["Device Orientation", "Rotation Vector"])
  assert.equal(casting.attitude, undefined)
})

test("overrides cast explicitly and refuse absent sensors", () => {
  const casting = castRoles(ILEX_SENSORS, {
    acceleration: "lsm6dsm accelerometer",
  })
  assert.deepEqual(casting.acceleration, {
    sensor: "LSM6DSM Accelerometer",
    linear: false,
  })
  assert.throws(() => castRoles(ILEX_SENSORS, { rotation: "No Such Gyro" }))
})

test("an empty device casts nothing", () => {
  assert.deepEqual(sensorNames(castRoles([])), [])
})
