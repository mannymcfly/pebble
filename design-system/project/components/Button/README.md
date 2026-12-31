# Button

Pill buttons; every button in Pebble is a pill and shrinks a little (to 0.95) when pressed.

- `.btn.sig`: the single thing to press now (vermilion `signal`). At most one per screen; in the app that's *Put down here*.
- `.btn.ink`: the primary action of a slip (*Open*, *Close* on the help sheet).
- `.btn`: an ordinary action on `paper-raised` with a `line` edge. `.btn.quiet`: a text-only secondary action.
- `.btn.butter.sm`: *Undo* inside a toast.
- `.btn.round`: the header's `?` button.
- `.toggle` with `aria-pressed` and a `.sw` switch inside: an on/off setting, like Motion.
- Labels are a verb, in sentence case: "Put down here", not "Drop".
