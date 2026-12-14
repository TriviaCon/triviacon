import { GamePhase, INITIAL_GAME_STATE, type GameState } from '@shared/types/state'
import type { AnswerOption, Category, Question, QuizMeta, Team } from '@shared/types/quiz'
import { placementRows, totalRevealSteps } from '@shared/ranking'

function createInitialState(): GameState {
  // Deep copy: a spread would share the constant's arrays, which the engine mutates.
  return structuredClone(INITIAL_GAME_STATE)
}

export class GameEngine {
  private state: GameState
  private nextTeamId = 1

  constructor() {
    this.state = createInitialState()
  }

  getState(): GameState {
    return this.state
  }

  // ── Quiz lifecycle ───────────────────────────────────────────

  loadQuiz(
    filePath: string,
    meta: QuizMeta,
    categories: Category[],
    questionCategoryMap: Record<number, number>,
    savedTeams?: Team[]
  ): void {
    this.state = {
      ...createInitialState(),
      phase: GamePhase.Builder,
      quizFilePath: filePath,
      quizMeta: meta,
      categories,
      questionCategoryMap,
      teams: []
    }
    if (savedTeams && savedTeams.length > 0) {
      // Read the counter past our own `t<n>` ids, and only those. Ids minted
      // anywhere else — the demo quiz ships UUIDs — are matched, never parsed
      // or rewritten, and travel through the app exactly as the file wrote them.
      for (const t of savedTeams) {
        const match = /^t(\d+)$/.exec(t.id)
        if (!match) continue
        const num = parseInt(match[1], 10)
        if (Number.isSafeInteger(num) && num >= this.nextTeamId) {
          this.nextTeamId = num + 1
        }
      }
      this.state.teams = this.withUniqueTeamIds(savedTeams)
      this.state.currentTeamId = this.state.teams[0].id
    }
  }

  /**
   * Teams as saved, except that a repeated id is replaced with a fresh one.
   *
   * A quiz written while the id counter was broken can carry several teams
   * sharing an id, and every rename, score and delete then lands on whichever
   * of them comes first. The first holder of an id keeps it, so only the
   * genuine duplicates move; ids that are already unique are passed through
   * untouched, UUIDs included.
   */
  private withUniqueTeamIds(teams: Team[]): Team[] {
    const taken = new Set(teams.map((t) => t.id))
    const seen = new Set<string>()
    return teams.map((team) => {
      if (!seen.has(team.id)) {
        seen.add(team.id)
        return team
      }
      let id = `t${this.nextTeamId++}`
      while (taken.has(id)) id = `t${this.nextTeamId++}`
      taken.add(id)
      seen.add(id)
      return { ...team, id }
    })
  }

  closeQuiz(): void {
    this.state = createInitialState()
  }

  updateCategories(categories: Category[]): void {
    this.state.categories = categories
  }

  updateQuestionCategoryMap(map: Record<number, number>): void {
    this.state.questionCategoryMap = map
  }

  updateMeta(meta: QuizMeta): void {
    this.state.quizMeta = meta
  }

  // ── Team management ──────────────────────────────────────────

  addTeam(name: string): void {
    // Never hand out an id a loaded quiz already uses, whatever shape it is.
    let id = `t${this.nextTeamId++}`
    while (this.state.teams.some((t) => t.id === id)) id = `t${this.nextTeamId++}`
    this.state.teams.push({ id, name, score: 0, tiebreakScore: 0 })
    if (!this.state.currentTeamId) {
      this.state.currentTeamId = id
    }
  }

  removeTeam(teamId: string): void {
    this.state.teams = this.state.teams.filter((t) => t.id !== teamId)
    if (this.state.currentTeamId === teamId) {
      this.state.currentTeamId = this.state.teams[0]?.id ?? null
    }
  }

  renameTeam(teamId: string, name: string): void {
    const team = this.state.teams.find((t) => t.id === teamId)
    if (team) team.name = name
  }

  updateScore(teamId: string, delta: number): void {
    const team = this.state.teams.find((t) => t.id === teamId)
    if (team) team.score += delta
  }

  // Tiebreaker sub-score: orders teams tied on `score`, never touches `score`.
  updateTiebreakScore(teamId: string, delta: number): void {
    const team = this.state.teams.find((t) => t.id === teamId)
    if (team) team.tiebreakScore = Math.max(0, team.tiebreakScore + delta)
  }

  setCurrentTeam(teamId: string): void {
    if (this.state.teams.some((t) => t.id === teamId)) {
      this.state.currentTeamId = teamId
    }
  }

  // The "we're live" marker. Mirrors finishQuiz as the opening bookend: finalizes
  // the roster (locks the order so round counting works without the host
  // remembering to), resets to round 1, and starts at the first team. Gates
  // nothing — phases stay jump-anywhere and scoring stays manual.
  startGame(): void {
    this.state.gameStarted = true
    this.state.teamOrderLocked = true
    this.state.round = 1
    if (this.state.teams.length > 0) {
      this.state.currentTeamId = this.state.teams[0].id
    }
  }

  /**
   * Back to before Start, keeping the roster and its ids. Screen preferences
   * and the quiz itself are untouched.
   */
  resetGame(): void {
    if (!this.state.quizFilePath) return
    this.state.teams = this.state.teams.map((t) => ({ ...t, score: 0, tiebreakScore: 0 }))
    this.state.currentTeamId = this.state.teams[0]?.id ?? null
    this.state.gameStarted = false
    this.state.teamOrderLocked = false
    this.state.round = 1
    this.state.usedQuestions = []
    this.state.revealedAnswers = []
    this.state.currentCategoryId = null
    this.state.categoryQuestions = []
    this.state.rankingMode = 'regular'
    this.state.rankingRevealStep = 0
    this.state.tiebreakerTeamIds = null
    this.timerReset()
    this.showSplash()
  }

  setTeamOrderLocked(locked: boolean): void {
    this.state.teamOrderLocked = locked
  }

  reorderTeams(orderedIds: string[]): void {
    const byId = new Map(this.state.teams.map((t) => [t.id, t]))
    const reordered = orderedIds.map((id) => byId.get(id)).filter((t): t is Team => t !== undefined)
    // Guard against a stale/partial id list dropping teams.
    if (reordered.length === this.state.teams.length) this.state.teams = reordered
  }

  // A full forward lap over a locked roster advances the round; a backward lap
  // rewinds it. Frozen while a tiebreaker sub-game is cycling the tied teams.
  private roundCountsNow(): boolean {
    return (
      this.state.teamOrderLocked &&
      this.state.teams.length >= 2 &&
      !(this.state.tiebreakerTeamIds && this.state.tiebreakerTeamIds.length > 0)
    )
  }

  nextTeam(): void {
    if (this.state.teams.length === 0) return
    const idx = this.state.teams.findIndex((t) => t.id === this.state.currentTeamId)
    const wraps = idx === this.state.teams.length - 1
    this.state.currentTeamId = this.state.teams[(idx + 1) % this.state.teams.length].id
    if (wraps && this.roundCountsNow()) this.state.round += 1
  }

  prevTeam(): void {
    if (this.state.teams.length === 0) return
    const idx = this.state.teams.findIndex((t) => t.id === this.state.currentTeamId)
    const wraps = idx === 0
    const prev = (idx - 1 + this.state.teams.length) % this.state.teams.length
    this.state.currentTeamId = this.state.teams[prev].id
    if (wraps && this.roundCountsNow()) this.state.round = Math.max(1, this.state.round - 1)
  }

  // ── Screen transitions ───────────────────────────────────────

  showSplash(): void {
    this.state.phase = GamePhase.Splash
    this.state.activeQuestion = null
    this.clearSelection()
  }

  showCategories(): void {
    this.state.phase = GamePhase.Categories
    this.state.currentCategoryId = null
    this.state.categoryQuestions = []
    this.state.activeQuestion = null
    this.clearSelection()
  }

  showQuestions(categoryId: number, questions: Question[]): void {
    this.state.phase = GamePhase.Questions
    this.state.currentCategoryId = categoryId
    this.state.categoryQuestions = questions
    this.state.activeQuestion = null
    this.clearSelection()
  }

  showQuestion(question: Question, answerOptions: AnswerOption[]): void {
    this.state.phase = GamePhase.Question
    this.state.activeQuestion = {
      question,
      answerOptions,
      answerRevealed: this.state.revealedAnswers.includes(question.id),
      markedAnswerId: null,
      revealedOptionIds: []
    }
    this.clearSelection()
  }

  /**
   * Show the ranking screen. Preserves the finale sub-state (mode / reveal step /
   * tiebreaker) so flipping Ranking → Questions → Ranking during a tiebreaker doesn't
   * reset the finale. A fresh quiz resets these via createInitialState().
   */
  showRanking(): void {
    this.state.phase = GamePhase.Ranking
    this.state.activeQuestion = null
    this.clearSelection()
  }

  /** Enter the Final-mode finale (after the host confirms Finish). */
  finishQuiz(): void {
    this.state.phase = GamePhase.Ranking
    this.state.rankingMode = 'final'
    this.state.rankingRevealStep = 0
    this.state.tiebreakerTeamIds = null
    this.state.activeQuestion = null
    this.clearSelection()
  }

  revealNext(): void {
    const total = totalRevealSteps(placementRows(this.state.teams).length)
    this.state.rankingRevealStep = Math.min(this.state.rankingRevealStep + 1, total)
  }

  revealBack(): void {
    this.state.rankingRevealStep = Math.max(this.state.rankingRevealStep - 1, 0)
  }

  setTiebreaker(teamIds: string[] | null): void {
    const active = teamIds && teamIds.length > 0 ? teamIds : null
    // Starting a tiebreaker clears any prior sub-scores for those teams so the
    // sub-game begins from zero; finishing (null) leaves them to drive the order.
    if (active) {
      for (const team of this.state.teams) {
        if (active.includes(team.id)) team.tiebreakScore = 0
      }
    }
    this.state.tiebreakerTeamIds = active
  }

  // ── Selection (preview before reveal) ────────────────────────

  selectCategory(id: number | null): void {
    this.state.selectedCategoryId = id
    this.state.selectedQuestionId = null
  }

  selectQuestion(id: number | null): void {
    this.state.selectedQuestionId = id
  }

  private clearSelection(): void {
    this.state.selectedCategoryId = null
    this.state.selectedQuestionId = null
  }

  // ── Question state ───────────────────────────────────────────

  toggleAnswer(questionId: number): void {
    const idx = this.state.revealedAnswers.indexOf(questionId)
    if (idx >= 0) {
      this.state.revealedAnswers.splice(idx, 1)
    } else {
      this.state.revealedAnswers.push(questionId)
    }
    // Update activeQuestion if it matches
    if (this.state.activeQuestion?.question.id === questionId) {
      this.state.activeQuestion.answerRevealed = idx < 0
    }
  }

  markUsed(questionId: number): void {
    if (!this.state.usedQuestions.includes(questionId)) {
      this.state.usedQuestions.push(questionId)
    } else {
      this.state.usedQuestions = this.state.usedQuestions.filter((id) => id !== questionId)
    }
  }

  markAnswer(answerOptionId: number | null): void {
    if (this.state.activeQuestion) {
      this.state.activeQuestion.markedAnswerId = answerOptionId
    }
  }

  toggleListOption(answerOptionId: number): void {
    if (!this.state.activeQuestion) return
    const ids = this.state.activeQuestion.revealedOptionIds
    const idx = ids.indexOf(answerOptionId)
    if (idx >= 0) {
      ids.splice(idx, 1)
    } else {
      ids.push(answerOptionId)
    }
  }

  // ── Timer ────────────────────────────────────────────────────

  timerStart(): void {
    const duration = this.state.quizMeta?.timerSeconds ?? 0
    if (duration <= 0) return
    if (this.state.timer.status === 'running') return
    if (this.state.timer.status === 'idle' || this.state.timer.status === 'expired') {
      this.state.timer = { status: 'running', remaining: duration }
    } else {
      // resume from paused
      this.state.timer = { ...this.state.timer, status: 'running' }
    }
  }

  timerPause(): void {
    if (this.state.timer.status === 'running') {
      this.state.timer = { ...this.state.timer, status: 'paused' }
    }
  }

  timerReset(): void {
    this.state.timer = { status: 'idle', remaining: this.state.quizMeta?.timerSeconds ?? 0 }
  }

  timerTick(): boolean {
    if (this.state.timer.status !== 'running') return false
    const next = this.state.timer.remaining - 1
    if (next <= 0) {
      this.state.timer = { status: 'expired', remaining: 0 }
    } else {
      this.state.timer = { status: 'running', remaining: next }
    }
    return true
  }

  // ── Game screen appearance ──────────────────────────────────

  toggleDarkMode(): void {
    this.state.gameScreenDarkMode = !this.state.gameScreenDarkMode
  }

  /** Mirrors the game screen window's real fullscreen state, which only the
   *  main process can observe — the runner's toggle reads it back from here. */
  setGameScreenFullscreen(value: boolean): void {
    this.state.gameScreenFullscreen = value
  }

  setTimerSound(mode: import('@shared/types/state').TimerSoundMode): void {
    this.state.timerSound = mode
  }

  setQuizFilePath(path: string): void {
    this.state.quizFilePath = path
  }
}
