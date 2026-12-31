<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/banner-dark.svg">
    <img src=".github/readme/banner-light.svg" alt="Pebble: the keyboard-first file explorer for Windows. Pick files up. Put them down anywhere." width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/mannymcfly/pebble/releases/latest">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/readme/download-dark.svg">
      <img src=".github/readme/download-light.svg" alt="Download for Windows" width="260">
    </picture>
  </a>
</p>

<p align="center"><code>WINDOWS 10 · 11</code>&nbsp;&nbsp;<code>VERSION 0.1.0</code>&nbsp;&nbsp;<code>NO NETWORK</code>&nbsp;&nbsp;<code>TAURI 2</code></p>

<p align="center">
  <a href=".github/readme/showcase.mp4"><img src=".github/readme/showcase.webp" alt="A 20-second tour of Pebble: picking files up and putting them down in another folder, typing to find, tidying Downloads one file at a time, and copying files into an email." width="600"></a>
  <br><sub>A 20-second tour. Select it to watch the full-quality video.</sub>
</p>

A keyboard-first file explorer for Windows that makes moving files feel physical. You pick things up, carry them around and put them down, with springy animations and undo for everything.

Pebble is a personal project in early development (version 0.1.0). It works on real files, but treat it as experimental.

## Install

1. Open the [latest release](https://github.com/mannymcfly/pebble/releases/latest) and download **`Pebble_0.1.0_x64-setup.exe`**.
2. Run it. Pebble installs just for you, so it doesn't ask for admin rights.
3. Windows may say **"Windows protected your PC"**, because Pebble isn't signed yet. Choose **More info**, then **Run anyway**.
4. Open Pebble from the Start menu, or press <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>E</kbd> from anywhere.

To remove it, go to **Settings › Apps › Installed apps**, find Pebble and choose **Uninstall**.

> **Smart App Control.** If Windows blocks the installer with no Run anyway option, Smart App Control is on. It blocks unsigned apps, and Pebble can't be installed while it's on.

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
| <kbd>↑</kbd> <kbd>↓</kbd> | Choose |
| <kbd>→</kbd> or <kbd>Enter</kbd> | Open a folder, or open a file in its usual app |
| <kbd>←</kbd> or <kbd>Backspace</kbd> | Step back out |
| Type anything | Find in this folder |
| <kbd>Space</kbd> | Pick up, or put back |
| <kbd>Shift</kbd>+<kbd>Space</kbd> | Put down everything you're carrying here |
| <kbd>Esc</kbd> | Drop everything you're carrying (nothing moves) |
| <kbd>Ctrl</kbd>+<kbd>C</kbd> | Copy carried files (or the chosen one) to paste in any app |
| <kbd>Ctrl</kbd>+<kbd>O</kbd> | Open the chosen file |
| <kbd>Ctrl</kbd>+<kbd>T</kbd> | Tidy this folder one file at a time |
| <kbd>Ctrl</kbd>+<kbd>Home</kbd> | Back to This PC |
| <kbd>F2</kbd> | Rename |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>N</kbd> | New folder |
| <kbd>Delete</kbd> | Move to the Recycle Bin |
| <kbd>Ctrl</kbd>+<kbd>Z</kbd> | Undo |
| <kbd>F5</kbd> | Refresh |
| <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>E</kbd> | Bring Pebble to the front from anywhere |
| <kbd>?</kbd> | Show all keys |

In triage: 1–5 or ↑↓ and Enter send the file to a place, Space picks it up, Delete recycles it, → leaves it for later, Ctrl+Z undoes and Esc finishes.

## Build it yourself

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

[Tauri 2](https://v2.tauri.app), [Vite](https://vite.dev), and the Rust crates `trash`, `dirs`, `sysinfo`, `drag` and `clipboard-win`. The look comes from Pond, Pebble's own design system in [`design-system/`](design-system/project/README.md). Type is [Instrument Sans](https://fonts.google.com/specimen/Instrument+Sans) and [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono).
