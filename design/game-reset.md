# Game reset — design note

Status: **implemented** — scope agreed with the reporter
Issue: [#97](https://github.com/TriviaCon/triviacon/issues/97)
Branch: `feat/game-reset`

## Motivation

A quiz is often run more than once (several venues, a rerun the next week).
There is no way to get back to a clean slate today:

- Team scores are persisted into the `.tcq` (`quizStore.teamsSaveAll`, called
  by `persistTeams()` in `ipc/index.ts` after every team mutation). Closing and
  reopening the file brings last night's teams **and scores** back.
- Used questions, revealed answers, the Start marker, the round counter and the
  finale (`rankingMode: 'final'`, reveal step, tiebreaker) live only in
  `GameEngine` and are cleared only by `closeQuiz()` / `loadQuiz()`.

The workaround is zeroing every team by hand and reloading the file — clumsy, and
easy to get half-right in front of an audience.

## Agreed scope (confirmed with the reporter on #97)

One action, **"Reset game"**, always behind a confirmation.

| Field | After reset | Why |
| --- | --- | --- |
| `teams[].name`, `id`, order | **kept** | Regulars come back; rosters are small (<10). Deleting teams is already easy. |
| `teams[].score`, `tiebreakScore` | `0` | The point of the feature. |
| `usedQuestions`, `revealedAnswers` | `[]` | Board looks fresh. |
| `activeQuestion`, selection, `currentCategoryId`, `categoryQuestions` | cleared | No half-open question survives. |
| `gameStarted` | `false` | Back to before **Start**; the Start button returns. |
| `teamOrderLocked` | `false` | Start re-locks it; host may want to reorder first. |
| `round` | `1` | |
| `currentTeamId` | first team (or `null`) | Mirrors `startGame()`. |
| `rankingMode`, `rankingRevealStep`, `tiebreakerTeamIds` | `'regular'`, `0`, `null` | Back to before **Finish**. |
| `timer` | idle at `quizMeta.timerSeconds` | Same as `timerReset()`. |
| `phase` | `Splash` (see open questions) | The audience sees the lobby, not a stale ranking. |
| quiz content, meta, `quizFilePath` | untouched | Reset is about the game, never the quiz. |
| `gameScreenDarkMode`, `gameScreenFullscreen`, `timerSound` | untouched | Screen/app preferences, not game state. |

Then `persistTeams()` + `broadcastState()`. `teamsSaveAll` marks the document
dirty, which is correct: the file now differs from disk.

### The saved-results caveat

Results being stored in the `.tcq` is deliberate (the full rundown from #81/#83
travels with the file). Reset + Save therefore **overwrites last game's
results**. The confirmation must say so plainly and offer the way out:

> Reset the game? Scores, used questions and the finale are cleared; teams are
> kept. If you save the quiz afterwards, the previous results in this file will
> be replaced — use *Save As* first to keep them.

A "Save As…" button inside the dialog is a nice-to-have; the text alone is the
minimum. Strings go into **both** `en.json` and `pl.json`.

## Where the button lives

Reset must be reachable **whether or not the game is live**: reopening a file
restores old scores but `gameStarted` is `false` (it isn't persisted), so a
Reset that only appears next to the LIVE badge would miss the most common case.

Proposal: mirror the Save / Save As split control in the runner's action bar
(`ActionBar.tsx`) — the Start button (or the LIVE badge once started) gets a
chevron with **Reset game…**. It's quiet, discoverable, and next to the bookend
it undoes. Disabled when no quiz is loaded.

Reset is a one-shot action, not a state, so it is a `Button`/menu item, not a
`Toggle`. Colour from theme tokens (`destructive` for the confirm action).

## Implementation sketch

1. `GameEngine.resetGame()` — pure logic, as per the table. Keeps team ids
   (don't touch `nextTeamId`).
2. `IPC.GAME_RESET` handler: `engine.resetGame(); persistTeams(); broadcastState()`.
3. Preload `resetGame()` in `controlPanel.ts` + type in `shared/types/ipc.ts`.
4. UI: split control + `ConfirmDialog`; locale strings in both languages.
5. Tests in `GameEngine.test.ts`: every row of the table, plus
   - reset during an active tiebreaker,
   - reset after `finishQuiz()` mid-reveal,
   - reset with zero teams,
   - reset → `startGame()` behaves exactly like a first start.

## Prerequisite bug (found while scoping this)

`createInitialState()` returns `{ ...INITIAL_GAME_STATE }` — a **shallow** copy.
`markUsed()` and `toggleAnswer()` mutate `usedQuestions` / `revealedAnswers`
with `push`/`splice`, so they write into the arrays shared with the
`INITIAL_GAME_STATE` constant. Verified with a throwaway test: mark question 5
used, reveal answer 7, `closeQuiz()`, load another quiz → state still has
`usedQuestions: [5]`, `revealedAnswers: [7]`, and even a **brand-new**
`GameEngine` starts with `[5]`.

User-visible effect today: questions show as used in the next quiz opened in the
same session (where ids collide — they're small integers, so they will).

Fix: deep-copy in `createInitialState()` (`structuredClone(INITIAL_GAME_STATE)`)
and add a regression test. Do this **before** reset, which must build fresh
arrays rather than reuse the initial ones. Landed as its own `fix:` commit.

## Decisions

- **Phase after reset:** `Splash`, the natural "doors open" screen.
- **Save As inside the dialog:** no; the warning text points to it instead.
