# Deck

A folder's contents as a stack of overlapping colour cards: the peek beside the list when a folder is chosen.

- Markup: inside the preview column's `.panel.quiet` (`paper`, floating), a `.label` ("Inside · 06") and a `.deck` of `.dk` cards. Each card has `.k` (kind, or "Folder · count"), `.n` (name) and `.m` (size, empty for folders), with `--c` set to the item's tile colour.
- Each card overlaps the one before by 22px, so only its label and name show. A card lifts 6px on hover; clicking one opens the folder with that item chosen.
- Show at most ten cards, then "and N more" as a `.sub` line.
- When the chosen item changes, the cards deal in from above with a 22ms stagger.
