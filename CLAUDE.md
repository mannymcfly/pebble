# Pebble

A delightful, keyboard-first file explorer for Windows: simple UI, juicy animations.
Tauri v2 (Rust backend) with a Vite vanilla-JS front end.

## Folders
- `app/` – the real app. `src/main.js` (UI), `src/style.css`, `src/mock.js` (fake files used when not running inside Tauri), `src-tauri/src/lib.rs` (all real file operations + tests).
- `app/reports/`, `app/research_notes/` – research on Windows file-management pain points.
- `prototype/` – the first clickable prototype (fake data only); `prototype/triage/` is the triage mock-up canvas source.
- `design-system/` – the "Pond" design system.

## Working on it
- Rust isn't on PATH by default: add `$USERPROFILE/.cargo/bin` in each shell.
- No Python on this PC: use node for scripts.
- UI in a browser with fake files: the `pebble-ui` preview (`npm --prefix app run dev`, port 1420).
- Real window: `npx tauri dev` in `app/`.
- Tests: `cargo test --lib` in `app/src-tauri`. They only touch throwaway temp folders, never real files.
- Installer: `npx tauri build` in `app/` → `src-tauri/target/release/bundle/nsis/Pebble_0.1.0_x64-setup.exe`; install silently with `/S` (Pebble must be closed first). Installs to `%LOCALAPPDATA%\Pebble`.

## Rules
- Test real file operations only on a scratch folder, never the user's own files.
- Don't change Windows security settings; the user does that.
- In JS `String.replace`, `$$` in the replacement becomes `$` – it has broken `$$(` calls before. Use the Edit tool.

## Keys today
Arrows move, type to find, → / Enter open, Space pick up, Shift+Space put down, Esc drop all, Ctrl+C copy carried files, Ctrl+O open, Ctrl+Home This PC, Ctrl+T tidy this folder (triage: one file at a time, suggestions learned from past moves in localStorage "pebble-learn"), F2 rename, Ctrl+Shift+N new folder, Del Recycle Bin, Ctrl+Z undo, F5 refresh, Ctrl+Alt+E (global) bring Pebble forward. Carried cards can be dragged into other apps (copies).
