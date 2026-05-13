# IronSilk Slice 1: tmux Terminal Awareness
<!-- Ref: jgwill/Miadi#300 -->

This slice proves that Hermes Navigator can know enough about a tmux session
before attaching to it.

Proof path:

```bash
hnavig operator terminals
hnavig operator peek 7 --lines 80
hnavig operator attach 7
```

`operator terminals` lists live tmux sessions and panes with attach commands.
`operator peek` captures recent scrollback without changing focus. `operator
attach` prints the exact attach, switch, and pane-select commands.

Running the attach is intentionally guarded:

```bash
hnavig mode controller
hnavig operator attach 7 --run
```

`--run` requires `ACTIVE_CONTROLLER` mode and an interactive local TTY. The safe
default is command printing only.

