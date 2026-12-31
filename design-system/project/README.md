# Pebble

Pebble is a keyboard-first file explorer for Windows. Its design language, **Pond**, is warm paper surfaces with earthy blocks of colour on them, floating straight over your desktop: the window has no background of its own. The type is a big Swiss grotesque with small mono labels. Your files look like things you can hold: a folder's contents stack into a deck of colour cards, and anything you pick up becomes a card fanned out in your hand.

Pond was built from six reference pins:

| Pin | What Pebble took from it |
| --- | --- |
| "Ask the pond": koi made of mono glyph tiles around a soft prompt | The find card (a floating input with mono key hints) and glyph-tile art for empty places |
| Postage stamps scattered on warm paper | Files as small collectible objects you gather and carry |
| Budgeting app with stacked colour expense cards | A folder's contents as a deck of overlapping colour cards; carried files as a fanned hand of the same cards |
| A desktop where files are real objects | Files as objects you pick up and put down, not rows to drag |
| Blurry colour auras with mono labels | Soft auras that drift behind the find card |
| A black bento of lilac, mustard, olive and vermilion cards | The palette, pill buttons, the dark theme, and the big file card with its huge size number and outlined type pill |

## Principles

1. **Hands, not pointers.** Every action has a key. The mouse works but is never needed. Keys are always on screen in the dock.
2. **Things, not rows.** A folder keeps one colour everywhere it appears: its tile, its deck card, its parent-panel highlight. Every file is one kind of object, a colour card: stacked in the deck, big in the preview, fanned in your hand.
3. **Float over the desktop.** Pebble draws no window and no background. Your wallpaper shows between the pieces, and each piece floats on its own pane of frosted glass. Nothing puts text straight on the wallpaper.
4. **Glass first, colour second.** Surfaces are quiet frosted paper. Colour comes in solid blocks, never gradients, except the blurred find auras.
5. **One thing to press.** `signal` (vermilion) marks the single action that matters now, usually *Put down here*. Everything else is ink, paper or a block colour.

## Colour

- **No ground.** The window is transparent, so your desktop is the backdrop. Every element sits on its own pane of **frosted glass**: a paper tint you can partly see through, with a 28px blur and a little extra saturation (`--frost`), plus `shadow-float` and a bright 1px `rim` edge. The logo pill, path crumbs, title card, find card and current folder are `paper-raised` at 60%. The parent column is `paper-sunk` at 58%, the preview column `paper` at 50%, and slips `paper-raised` at 80%. The dock and toasts are dark glass, `pill` at 74% with `rim-pill`. The blur is strong enough that text reads on a calm or busy wallpaper.
- **Solid stays solid.** Colour cards (deck, big file card, hand), tiles, the chosen row and keys are never glass: they're the things you handle, and they stand out against the frost.
- **Glass off.** A Glass switch in the keys sheet (the `.solid` class) turns every pane back into its solid paper colour, for people who turn off transparency effects in Windows.
- **Desk.** Previews and mockups stand in for the wallpaper with `desk` and soft block-colour glows. The app never paints it.
- **Text.** `ink` for primary text and `muted` for labels and sizes, on any paper surface.
- **The chosen row** is `select` (solid ink) with `select-ink` text. It is the strongest thing on the page after `signal`.
- **Block colours:** `butter`, `lilac`, `sage`, `sky`, `tan`, `olive`, `stone`. Text on any block is `block-ink`, in both themes. Places have fixed colours: Home olive, Desktop sage, Documents lilac, Downloads butter, Pictures sky, Music tan. Any other folder takes a stable colour from its name. Files take their kind's colour: images sky, documents stone, sheets sage, audio butter, video lilac, archives tan, code olive.
- **Pill.** The dock and toasts are `pill` with `pill-ink` text and `pill-muted` secondary text.
- **Dark theme.** The paper turns near-black and the blocks stay saturated, like the black bento pin. The rims keep dark surfaces from melting into a dark wallpaper.

Never use a block colour for text on paper. Colour is always a filled shape with `block-ink` on it.

## Type

- **Instrument Sans** (Google Fonts) for everything you read: `display-xl` for the folder name, `display` for the find input and slip titles, `body` for rows.
- **IBM Plex Mono** for anything counted or keyed: `label` (always uppercase), `readout` (tabular figures), `glyph` (extensions on tiles and mini cards).
- Display sizes are set tight (−0.03 to −0.035em) and large. Labels are small and spaced (0.08em). The contrast between the two sizes is the look.

## Shape

- Pills (`radius-pill`) for anything you press, plus crumbs, tags, the dock and toasts.
- `radius-row` rows, `radius-card` deck cards, `radius-panel` panels.
- **Folder tiles** are a block with a tab. **File tiles** are a square block carrying the extension in mono. No line icons.
- **Cards** use `radius-card` and `shadow-card`. The big preview card sits at −2°. Mini cards in the hand fan from one pivot below the tray, spreading up to 54° across four cards.

## Motion

Motion is springy and physical (`cubic-bezier(.34,1.56,.64,1)`).
- **Navigate:** the view slides 36px in the direction you went, and rows rise 6px with a 16ms stagger.
- **Pick up:** the row flies to the dock, shrinks and tilts. The new card is dealt into the hand from above and the fan spreads to make room.
- **Put down:** the hand is dealt back out, each card flying into the list as a row. The toast springs up with Undo.
- **Peek:** deck cards deal in from above with a 22ms stagger, and the big file card drops in from −6°.
- **Find:** the card pops in and the auras drift slowly. The list makes room as results change, using FLIP.

Everything respects `prefers-reduced-motion` and the in-app Motion switch: positions jump, nothing drifts.

## Voice

Short, plain, physical. *Pick up*, *put down*, *in hand*, *step back out*. Name the actual file or place: "Put down cat.gif in Wallpapers", not "1 item moved". Errors say what to do next. No exclamation marks, no emoji.

## Iconography

There are no icon sets. The marks are coloured tiles (folders with tabs, files with extensions), colour cards, and the logo: a cairn of three pebbles (ink, lilac, butter). Empty places show a small pebble built from mono glyph tiles (`· : + x % Z`) in paper-sunk, stone, tan and a fleck of butter.

## Using this system

The tokens are in `tokens.json`. The component classes in `components/bundle.css` are the same ones the Pebble prototype uses: `.row`, `.tile`, `.deck`/`.dk`, `.cd` (big and mini cards in a `.hand`), `.find`, `.dockbar`, `.toast`, `.btn`, `kbd`. Each component's page says what markup it expects. There is no script bundle. Components are plain HTML and CSS, and behaviour lives in the app.
