# Find card

The floating input that takes over the title when you start typing anywhere: "ask the pond".

- Markup: `.titlerow` holding `.blobs` (three blurred auras: butter, signal and lilac) and `label.find` > `input` + `.hints` (key hints in mono).
- It opens on any printable key, with that key as the first letter, and pops in (scale 0.97 to 1). Esc, or Backspace in an empty box, closes it.
- The auras drift slowly. With reduced motion they hold still.
- Placeholder: "Find in <folder>…". Results fill the current panel as Rows, under a `.label.grouplabel` ("03 found in Home").
