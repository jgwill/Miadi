# @miadi/osc

Open Sound Control 1.0 over UDP, in both directions.

In the Miadi stack, this is the wire of the studio's movement practice: a body-worn device
sends `/wek/inputs` to Wekinator (destination port 6448), and `@miadi/movement-conductor` and
`@miadi/termux-motion` speak through it.

- **Strict encoding**: `f` / `i` / `d` / `s`, big-endian, four-byte padding.
  Numbers encode as `f` by default — the Wekinator dialect.
- **Total decoding**: any datagram yields either a message or the fields that
  could be read plus a named `parse_error`. Nothing vanishes.
- **The port lesson, kept**: a listener binds the *destination* port; a
  sender's UDP *source* port is ephemeral and merely observed. The two are
  named distinctly everywhere they appear.

```js
import { OscListener, OscSender } from "@miadi/osc"

const listener = new OscListener({ port: 6448, onPacket: (p) => console.log(p) })
await listener.start()

const sender = new OscSender({ host: "127.0.0.1", port: 6448 })
await sender.send("/wek/inputs", [0, 0, 0, 0, 0, 0, 0, 0, 0])
```

Zero runtime dependencies.
