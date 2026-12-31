# Row

One file or folder in a list: a tile, the name, an optional tag, and a mono readout.

- Markup: `.row` > `.tile`, `.nmw` > `.nm` (+ optional `.sub`), a tag or an empty `<span>`, then `.meta` (size for files, child count for folders).
- `.row.on` is the chosen row, a solid `select` pebble. Exactly one per list; arrow keys move it.
- `.row.carried` dims to 45% and shows `<span class="tag">In hand</span>`.
- Find results add `.sub` (where the file lives) and wrap matched letters in `<mark>` (butter).
- Rows sit in a `.panel` (the current folder, raised with `shadow-float`). In `.panel.sunk` (the parent column) they are compact, and the open folder is `.here`, filled with its own colour.
