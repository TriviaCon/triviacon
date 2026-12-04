import { GamePhase, type GameState } from '@shared/types/state'

/**
 * Phases in which a previewed question can be revealed onto the game screen.
 * The question list (`Questions`) and a single shown question (`Question`) are both
 * valid reveal contexts — a host previewing a sibling while one question is already
 * on screen must still be able to reveal it.
 */
export function canRevealQuestions(phase: GamePhase): boolean {
  return phase === GamePhase.Questions || phase === GamePhase.Question
}

export type QuestionClickAction =
  | { type: 'show'; id: number }
  | { type: 'select'; id: number | null }

/**
 * Two-step reveal decision for a click on a question card:
 * - clicking the already-selected question reveals it on the game screen;
 * - clicking a different (or no-longer-selected) question switches/clears the preview.
 */
export function resolveQuestionClick(
  clickedId: number,
  selectedQuestionId: number | null,
  phase: GamePhase
): QuestionClickAction {
  if (selectedQuestionId === clickedId && canRevealQuestions(phase)) {
    return { type: 'show', id: clickedId }
  }
  return { type: 'select', id: selectedQuestionId === clickedId ? null : clickedId }
}

export type StageDescription =
  | { kind: 'idle' }
  | { kind: 'splash' }
  | { kind: 'categories' }
  | { kind: 'questions'; categoryName: string | null }
  | {
      kind: 'question'
      questionId: number
      categoryName: string | null
      questionNumber: number | null
      answerRevealed: boolean
    }
  | { kind: 'ranking'; final: boolean }

type StageInput = Pick<
  GameState,
  | 'phase'
  | 'categories'
  | 'currentCategoryId'
  | 'categoryQuestions'
  | 'activeQuestion'
  | 'questionCategoryMap'
  | 'rankingMode'
>

/** What the audience is looking at right now, in terms the host can read at a glance. */
export function describeStage(state: StageInput): StageDescription {
  const categoryName = (id: number | null | undefined): string | null =>
    state.categories.find((c) => c.id === id)?.name ?? null

  switch (state.phase) {
    case GamePhase.Splash:
      return { kind: 'splash' }
    case GamePhase.Categories:
      return { kind: 'categories' }
    case GamePhase.Questions:
      return { kind: 'questions', categoryName: categoryName(state.currentCategoryId) }
    case GamePhase.Question: {
      const active = state.activeQuestion
      if (!active) return { kind: 'questions', categoryName: categoryName(state.currentCategoryId) }
      const id = active.question.id
      const index = state.categoryQuestions.findIndex((q) => q.id === id)
      return {
        kind: 'question',
        questionId: id,
        categoryName: categoryName(state.questionCategoryMap[id] ?? state.currentCategoryId),
        questionNumber: index === -1 ? null : index + 1,
        answerRevealed: active.answerRevealed
      }
    }
    case GamePhase.Ranking:
      return { kind: 'ranking', final: state.rankingMode === 'final' }
    default:
      return { kind: 'idle' }
  }
}

export type SelectionBand = 'highlighted' | 'upNext' | null

/**
 * What the room sees of a previewed question that isn't on screen yet. The
 * question board highlights the host's selection on purpose (the "final
 * answer?" beat), so on the board a selection is visible to everyone; while
 * another question is up, it is only queued.
 */
export function selectionBand(
  questionId: number,
  selectedQuestionId: number | null,
  onScreenQuestionId: number | null,
  phase: GamePhase
): SelectionBand {
  if (questionId !== selectedQuestionId || questionId === onScreenQuestionId) return null
  if (phase === GamePhase.Questions) return 'highlighted'
  if (phase === GamePhase.Question) return 'upNext'
  return null
}
