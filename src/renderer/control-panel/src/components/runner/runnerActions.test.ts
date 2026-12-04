import { describe, it, expect } from 'vitest'
import {
  canRevealQuestions,
  describeStage,
  resolveQuestionClick,
  selectionBand
} from './runnerActions'
import { GamePhase, INITIAL_GAME_STATE, type GameState } from '@shared/types/state'
import type { Question } from '@shared/types/quiz'

const question = (id: number): Question => ({ id }) as Question

const stage = (overrides: Partial<GameState>): GameState => ({
  ...INITIAL_GAME_STATE,
  categories: [
    { id: 1, name: 'Campfire Tales', sortOrder: 0, questionCount: 2 },
    { id: 2, name: 'Six Strings', sortOrder: 1, questionCount: 3 }
  ],
  ...overrides
})

describe('describeStage', () => {
  it('reports nothing on screen before any phase is shown', () => {
    expect(describeStage(stage({ phase: GamePhase.Idle }))).toEqual({ kind: 'idle' })
    expect(describeStage(stage({ phase: GamePhase.Builder }))).toEqual({ kind: 'idle' })
  })

  it('names the category whose question list is showing', () => {
    expect(describeStage(stage({ phase: GamePhase.Questions, currentCategoryId: 2 }))).toEqual({
      kind: 'questions',
      categoryName: 'Six Strings'
    })
  })

  it('numbers the question by its position in the category, not its id', () => {
    const result = describeStage(
      stage({
        phase: GamePhase.Question,
        currentCategoryId: 2,
        categoryQuestions: [question(40), question(12), question(7)],
        questionCategoryMap: { 12: 2 },
        activeQuestion: {
          question: question(12),
          answerOptions: [],
          answerRevealed: false,
          markedAnswerId: null,
          revealedOptionIds: []
        }
      })
    )
    expect(result).toEqual({
      kind: 'question',
      questionId: 12,
      categoryName: 'Six Strings',
      questionNumber: 2,
      answerRevealed: false
    })
  })

  it('follows the reveal state of the question on screen', () => {
    const result = describeStage(
      stage({
        phase: GamePhase.Question,
        categoryQuestions: [question(12)],
        activeQuestion: {
          question: question(12),
          answerOptions: [],
          answerRevealed: true,
          markedAnswerId: null,
          revealedOptionIds: []
        }
      })
    )
    expect(result).toMatchObject({ kind: 'question', answerRevealed: true })
  })

  // A question shown from outside the loaded category list (or a renamed/deleted
  // category) must still describe itself rather than throw or show "Question 0".
  it('leaves number and category empty when they cannot be resolved', () => {
    const result = describeStage(
      stage({
        phase: GamePhase.Question,
        categoryQuestions: [],
        activeQuestion: {
          question: question(99),
          answerOptions: [],
          answerRevealed: false,
          markedAnswerId: null,
          revealedOptionIds: []
        }
      })
    )
    expect(result).toMatchObject({ kind: 'question', categoryName: null, questionNumber: null })
  })

  it('distinguishes the final results from a mid-game ranking', () => {
    expect(describeStage(stage({ phase: GamePhase.Ranking }))).toEqual({
      kind: 'ranking',
      final: false
    })
    expect(describeStage(stage({ phase: GamePhase.Ranking, rankingMode: 'final' }))).toEqual({
      kind: 'ranking',
      final: true
    })
  })
})

describe('resolveQuestionClick', () => {
  it('previews an unselected question on first click', () => {
    expect(resolveQuestionClick(5, null, GamePhase.Questions)).toEqual({ type: 'select', id: 5 })
  })

  it('reveals the already-selected question on the second click (list phase)', () => {
    expect(resolveQuestionClick(5, 5, GamePhase.Questions)).toEqual({ type: 'show', id: 5 })
  })

  it('switches the preview to a different question', () => {
    expect(resolveQuestionClick(7, 5, GamePhase.Questions)).toEqual({ type: 'select', id: 7 })
  })

  // Regression: revealing a question flips the phase to `Question` (singular). The host
  // must still be able to preview a sibling and reveal it — previously the reveal gate
  // failed here, so the second click deselected and the preview snapped back to the
  // on-screen question with nothing pushed to the game screen.
  it('reveals a selected sibling while another question is already on screen (Question phase)', () => {
    expect(resolveQuestionClick(7, 7, GamePhase.Question)).toEqual({ type: 'show', id: 7 })
  })

  it('switches the preview to a sibling while a question is on screen', () => {
    expect(resolveQuestionClick(8, 7, GamePhase.Question)).toEqual({ type: 'select', id: 8 })
  })

  it('toggles the selection off when re-clicking outside a reveal context', () => {
    expect(resolveQuestionClick(5, 5, GamePhase.Categories)).toEqual({ type: 'select', id: null })
  })
})

describe('canRevealQuestions', () => {
  it('is true for the question list and a shown question', () => {
    expect(canRevealQuestions(GamePhase.Questions)).toBe(true)
    expect(canRevealQuestions(GamePhase.Question)).toBe(true)
  })

  it('is false outside a question context', () => {
    expect(canRevealQuestions(GamePhase.Categories)).toBe(false)
    expect(canRevealQuestions(GamePhase.Splash)).toBe(false)
    expect(canRevealQuestions(GamePhase.Ranking)).toBe(false)
    expect(canRevealQuestions(GamePhase.Idle)).toBe(false)
  })
})

describe('selectionBand', () => {
  // The board highlights the selection on purpose, so the host is told the
  // room can see it rather than that it is "not on screen".
  it('reports a selection on the question board as highlighted', () => {
    expect(selectionBand(7, 7, null, GamePhase.Questions)).toBe('highlighted')
  })

  it('reports a selection behind the question on screen as up next', () => {
    expect(selectionBand(8, 8, 7, GamePhase.Question)).toBe('upNext')
  })

  it('has no band for the question that is itself on screen', () => {
    expect(selectionBand(7, 7, 7, GamePhase.Question)).toBeNull()
  })

  it('has no band for a leftover preview that is not selected', () => {
    expect(selectionBand(7, null, null, GamePhase.Questions)).toBeNull()
    expect(selectionBand(7, 9, null, GamePhase.Questions)).toBeNull()
  })

  it('has no band outside the question phases', () => {
    expect(selectionBand(7, 7, null, GamePhase.Categories)).toBeNull()
    expect(selectionBand(7, 7, null, GamePhase.Ranking)).toBeNull()
  })
})
