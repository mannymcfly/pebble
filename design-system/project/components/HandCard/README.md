# Hand card

A file as a colour card: big as its preview, small and fanned in your hand while you carry it. It's the same object as the deck cards, so the whole app shares one thing.

- Big: `.cd.big` with `--c` set to the file's tile colour. Inside go `.chip` (the extension, in an outlined pill), a block holding `.num` (the size, as a big number) and `.cnm` (the name), then `.bar` > `<i style="width:N%">` (the size next to the biggest file in the same folder, 4% at least) and `.bl` (when it changed, and its folder). It sits at −2° and drops in from −6° when the chosen file changes. Under it, a `.facts` list gives the full location only; the card already says the rest. Both sit in the preview column's `.panel.quiet`, never straight on the wallpaper.
- Mini: `.handw` > optional `.moreN` ("+3") > `.hand` > up to four `.cd.mini`, each holding its extension (`dir` for folders). The consumer sets each card's `rotate` so the fan spreads evenly from one pivot below the tray: with k cards, spread = min(54°, 18° × (k − 1)), and card i gets −spread/2 + i × spread/(k − 1). One card is upright.
- Motion: picking up flies the row to the dock and deals the new card in from 28px above at 1.25× scale. Putting down deals each card back out into the list as a row.
- Text on a card is always `block-ink`. Corners are `radius-card` (mini cards use 7px) and the shadow is `shadow-card`.
