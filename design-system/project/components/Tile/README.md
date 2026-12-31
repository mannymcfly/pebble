# Tile

A file's or folder's mark: a solid block colour that replaces icons entirely.

- Folder: `<span class="tile fold" style="--c:var(--sage)"></span>`. It has a tab. Places use fixed colours (Home olive, Desktop sage, Documents lilac, Downloads butter, Pictures sky, Music tan). Any other folder hashes its name onto sage, lilac, butter, sky, tan or olive, so it keeps its colour everywhere.
- File: `<span class="tile" style="--c:var(--sky)">jpg</span>`, holding the extension (up to four letters) in `glyph` mono. Colour by kind: image sky, document stone, sheet sage, audio butter, video lilac, archive tan, code olive, app or unknown stone.
- Drive: a stone tile holding its letter (`C:`).
- Text on a tile is always `block-ink`. The consumer supplies `--c` as `var(--<block colour>)`.
