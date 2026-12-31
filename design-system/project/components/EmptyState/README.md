# Empty state

A small pebble made of mono glyph tiles, then one line on what to do next. It is used for empty folders, an empty peek, and finds with no results.

- Markup: `.emptyb` > `.ascii` grid of `<i>` tiles (tones `.l` paper-sunk, `.m` stone, `.d` tan, `.a` a rare fleck of butter), an optional `<b>` heading, then the hint.
- The glyphs `· : + x % Z` get denser toward the middle, like the koi in the "Ask the pond" pin. Seed the pattern from the folder so it stays the same each visit.
- The hint is about keys: "Press ← to go back", or "Shift+Space puts what you're carrying here".
