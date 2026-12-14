# Recent quizzes — design note

Status: **implemented**
Issue: [#96](https://github.com/TriviaCon/triviacon/issues/96)
(originally "Katalog domowy", renamed to "Lista ostatnich quizów na ekranie startowym")
Branch: `feat/recent-quizzes`

## Motivation

"I have to open my quiz file every time." The reporter first asked for quizzes
to be read automatically from the user's home directory. That conflicts with
principle 5 (portable, zero-trace): a fixed folder under `~` has to be created on
the host machine, and it points away from the intended setup — quiz on a stick
next to the exe. The reporter withdrew it and agreed a recent quizzes list
"would definitely help".

The Open dialog already reopens the last quiz directory (`lastQuizDir`,
confirmed working by the reporter). That removes the navigation, not the dialog.

## Design

### Storage

`triviacon-history.json`, in the same directory as `triviacon-settings.json`
(beside the executable, `userData` if that isn't writable).

```json
{
  "version": 1,
  "recentQuizzes": [
    {
      "path": "quizzes/pub-night.tcq",
      "name": "Pub Night #12",
      "author": "Marcin",
      "categoryCount": 6,
      "questionCount": 48
    }
  ]
}
```

- **Its own file, not a settings field.** This is history, not preference:
  damage to one can't reset the other, and deleting the file clears the list.
- **Newest 8**, most recent first, one entry per file (case-insensitive on
  Windows and macOS).
- **Relative paths for quizzes under the portable root**, absolute otherwise, so
  a stick that is `E:\` on one machine and `F:\` on the next still finds them.
- An absent, damaged or unknown-version file is an empty list. It never blocks
  the launch.

### Title, author and totals are stored, not read at launch

Reading them live would mean opening every listed archive, and `adm-zip` loads
the whole file into memory, media included. They are written after every
successful New, Open, Save and Save As (`quizFile.ts`, which also covers saving
on close), so they match the file on disk, not unsaved edits.

Accepted limit: a file changed on another computer shows its old title until it
is next opened here.

### Missing files

Shown greyed out as **File missing** and not openable, rather than hidden: a
quiz that silently vanishes looks like a bug. Presence is checked when the start
screen appears and whenever the window regains focus, so plugging the stick in
is enough.

### Privacy

The history travels with the stick, and absolute paths can contain usernames.
Most entries are relative; the row shows only the file name, with the full path
on hover; each entry can be removed, and **Clear list** empties the file. No
record of *when* a quiz was opened is kept.

### Opening

The renderer sends an entry's id, never a path, and main opens it only if it is
on the list. From there it is the same code as *Load Quiz*.

### UI

On the shared "No quiz open" screen (`NoQuizOpen.tsx`), so the Builder and the
Runner both have it. With no history, the screen is unchanged. A quiz without a
title or author says so ("Untitled quiz", "No Author").

## Out of scope

- **A recent menu on the Load Quiz button**, for switching mid-session. Easy to
  add later.
- **Reopening the last quiz automatically.** Surprising on a machine wired to a
  projector, and in the way when you want a different quiz.
- **Scanning folders**, and **file associations** (they register with the OS).
- **Dropping a `.tcq` onto the window.** A separate feature.
