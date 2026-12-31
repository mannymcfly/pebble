# Pebble

A keyboard-first file explorer for Windows that makes moving files feel physical. You pick things up, carry them around and put them down, with springy animations and undo for everything.

Pebble is a personal project in early development (version 0.1.0). It works on real files, but treat it as experimental.

## What it does

- **A trail, not a tree.** Three columns: the folder you came from, the one you're in, and a peek at whatever you've chosen. Moving in or out slides everything along like a conveyor.
- **Pick up and put down.** Press Space to pick up a file and it flies into your hand at the bottom of the window. Walk anywhere and press Shift+Space to put everything down there. Esc drops everything back where it was.
- **Type to find.** Start typing anywhere to find files and folders inside the current folder, with fuzzy matching.
- **Tidy a folder (triage).** Ctrl+T turns a messy folder like Downloads into a stack of cards, one file at a time. Send each to one of five places with a number key, pick it up, recycle it or leave it for later. Suggestions learn from where you've put similar files before.
- **Safe by default.** Delete sends to the Recycle Bin. Moves, renames, deletes and triage choices can all be undone with Ctrl+Z.
- **Plays well with other apps.** Ctrl+C copies what you're carrying as real files to paste anywhere, and you can drag the cards in your hand into an email or chat. Ctrl+Alt+E brings Pebble to the front from any app.
- **Floats on your desktop.** A frameless, frosted-glass window in the "Pond" design language: warm paper, blocks of colour, big type.

## Keys

| Key | Does |
| --- | --- |
| ↑ ↓ | Choose |
| → or Enter | Open a folder, or open a file in its usual app |
| ← or Backspace | Step back out |
| Type anything | Find in this folder |
| Space | Pick up, or put back |
| Shift+Space | Put down everything you're carrying here |
| Esc | Drop everything you're carrying (nothing moves) |
| Ctrl+C | Copy carried files (or the chosen one) to paste in any app |
| Ctrl+O | Open the chosen file |
| Ctrl+T | Tidy this folder one file at a time |
| Ctrl+Home | Back to This PC |
| F2 | Rename |
| Ctrl+Shift+N | New folder |
| Delete | Move to the Recycle Bin |
| Ctrl+Z | Undo |
| F5 | Refresh |
| Ctrl+Alt+E | Bring Pebble to the front from anywhere |
| ? | Show all keys |

In triage: 1–5 or ↑↓ and Enter send the file to a place, Space picks it up, Delete recycles it, → leaves it for later, Ctrl+Z undoes and Esc finishes.

## Build it

You need Windows 10 or 11, [Node.js](https://nodejs.org) 20+, [Rust](https://rustup.rs) (stable, MSVC) and the Visual Studio C++ build tools that [Tauri](https://v2.tauri.app/start/prerequisites/) requires.

```powershell
cd app
npm install
npx tauri dev      # run the real app
npm run dev        # just the UI in a browser, with fake sample files (http://localhost:1420)
npx tauri build    # make the installer in src-tauri/target/release/bundle/nsis
```

Backend tests run only against throwaway folders in your temp directory:

```powershell
cd app/src-tauri
cargo test --lib
```

## What's in here

| Folder | Contents |
| --- | --- |
| `app/` | The app. `src/` is the web UI (plain JavaScript and CSS, built with Vite); `src-tauri/` is the Rust backend that does all real file work. |
| `app/src/mock.js` | Fake files used when the UI runs in a browser instead of the app. |
| `design-system/` | Pond, Pebble's design system: tokens, components and guidelines. |
| `prototype/` | The first clickable prototype, and the triage mock-up. Fake data only. |
| `app/reports/`, `app/research_notes/` | Research on what people find painful about managing files on Windows, which shaped the roadmap. |

## Privacy

Pebble makes no network requests and collects nothing. What it learns for triage suggestions (which file extensions you put in which folders) stays in the app's local storage on your PC.

## Built with

[Tauri 2](https://v2.tauri.app), [Vite](https://vite.dev), and the Rust crates `trash`, `dirs`, `sysinfo`, `drag` and `clipboard-win`. Type is [Instrument Sans](https://fonts.google.com/specimen/Instrument+Sans) and [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono).
