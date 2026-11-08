# @miadi/termux-motion

An Android phone in Termux as the movement sender: it reads the phone's sensors and sends
them as the nine-channel frame (`/wek/inputs`) to Wekinator.

In the Miadi stack, this is the studio's movement input. It replaces `MotionSender`, a
deprecated iOS app, and feeds `@miadi/movement-conductor`.

- **Sensors cast by role, never by hardcoded name**: linear acceleration
  (fallback: raw accelerometer, declared), calibrated gyroscope, orientation.
  The casting is carried on the source and lands in any score recorded from it.
- **The bridge's measured dialect, spoken correctly**: pretty-printed JSON
  cycles (not JSONL), a `{}` warm-up emission, per-cycle partial sensor keys,
  E-notation numbers — brace-balanced assembly, last-note holding per role.
- **Normalized into the nine-channel frame contract** of
  `@miadi/movement-conductor`: m/s² → g, deg → rad, device attitude
  `[azimuth, pitch, roll]` reordered into channels `[roll, pitch, azimuth]`.

## The command

```bash
# Perform toward a Wekinator and keep the score as a TLID-named take:
termux-motion-send --host my-host --port 6448 --fps 10 --record

# Offline practice — score only:
termux-motion-send --record --duration 60

# What would this device cast?
termux-motion-send --list
```

Environment defaults: `MIADI_MOVEMENT_OSC_HOST`, `MIADI_MOVEMENT_OSC_PORT`,
`MIADI_MOVEMENT_FPS`. Requires the Termux:API app and `termux-api` package
(`termux-sensor` on PATH).
