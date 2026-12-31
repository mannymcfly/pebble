# Dock

One floating pill at the bottom of the window: key hints on the left, what you're carrying on the right.

- Markup: `.dockbar` > `.keys` (spans of `<kbd>` plus a word) and `.tray` (a `label`, a `readout` count, the hand of cards (see Hand card), and the *Put down here* `.btn.sm.sig`).
- The hints change with the mode. While finding, they shrink to the carry keys, because the find card shows its own.
- *Put down here* appears only while carrying, which keeps `signal` to one thing on screen.
- On phones the hints hide and only the tray shows.
