# Toast

A pill that springs up above the dock to confirm what just happened, with Undo when it can be undone.

- Markup: `.toast` with the message, then `.btn.sm.butter` Undo. Without an Undo button, add `.plain` to balance the padding.
- `.toast.bad` (signal) explains why something couldn't happen, and what to do instead.
- Name the real file and place: "Put down cat.gif in Wallpapers", "Moved todo.txt to the Recycle Bin".
- It stays 6 seconds when it has Undo, 2.6 seconds otherwise. Ctrl Z undoes too.
