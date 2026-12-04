/**
 * In-memory quiz document store.
 *
 * The whole quiz lives as a plain JSON structure (see QuizDocument
 * below); all operations are synchronous array manipulation.
 */

import type {
  Category,
  Question,
  QuestionType,
  AnswerOption,
  QuizMeta,
  Stats,
  Team
} from '@shared/types/quiz'

// ── Document schema ───────────────────────────────────────────────

export interface QuizDocument {
  version: 2
  meta: {
    name: string
    author: string
    location: string
    date: string
    splash: string
    timerSeconds: number
    splashVisual?: string | null
    splashAudio?: string | null
    splashMuted?: boolean
    splashLoop?: boolean
    splashGrow?: boolean
  }
  nextIds: {
    category: number
    question: number
    answerOption: number
  }
  categories: Array<{
    id: number
    name: string
    sortOrder: number
  }>
  questions: Array<{
    id: number
    categoryId: number
    type: QuestionType
    text: string
    notes?: string
    media: string | null
    audioOnly?: boolean
    answerMedia?: string | null
    answerMediaAudioOnly?: boolean
    sortOrder: number
  }>
  answerOptions: Array<{
    id: number
    questionId: number
    text: string
    correct: boolean
    sortOrder: number
  }>
  teams: Array<{
    id: string
    name: string
    score: number
    tiebreakScore?: number
    sortOrder: number
  }>
}

// ── Module state ──────────────────────────────────────────────────

let doc: QuizDocument | null = null
let dirty = false

export function isDirty(): boolean {
  return dirty
}

export function markDirty(): void {
  dirty = true
}

export function clearDirty(): void {
  dirty = false
}

export function createEmptyDocument(): QuizDocument {
  return {
    version: 2,
    meta: { name: '', author: '', location: '', date: '', splash: '', timerSeconds: 0, splashVisual: null, splashAudio: null, splashMuted: false, splashLoop: true, splashGrow: false },
    nextIds: { category: 1, question: 1, answerOption: 1 },
    categories: [],
    questions: [],
    answerOptions: [],
    teams: []
  }
}

export function getDocument(): QuizDocument | null {
  return doc
}

export function setDocument(d: QuizDocument): void {
  // Backfill sortOrder for files saved before it was introduced
  d.categories.forEach((c, i) => { if (c.sortOrder === undefined) c.sortOrder = i })
  d.questions.forEach((q, i) => { if (q.sortOrder === undefined) q.sortOrder = i })
  doc = d
  dirty = false
}

export function clearDocument(): void {
  doc = null
  dirty = false
}

function requireDoc(): QuizDocument {
  if (!doc) throw new Error('No quiz loaded')
  return doc
}

// ── Categories ────────────────────────────────────────────────────

export function categoriesAll(): Category[] {
  if (!doc) return []
  return doc.categories
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => ({
      id: c.id,
      name: c.name,
      sortOrder: c.sortOrder,
      questionCount: doc!.questions.filter((q) => q.categoryId === c.id).length
    }))
}

export function categoryById(id: number): Category | null {
  if (!doc) return null
  const c = doc.categories.find((c) => c.id === id)
  if (!c) return null
  return {
    id: c.id,
    name: c.name,
    sortOrder: c.sortOrder,
    questionCount: doc.questions.filter((q) => q.categoryId === c.id).length
  }
}

export function categoryCreate(name: string): number {
  const d = requireDoc()
  const id = d.nextIds.category++
  const sortOrder = d.categories.length
  d.categories.push({ id, name, sortOrder })
  markDirty()
  return id
}

export function categoriesReorder(orderedIds: number[]): void {
  const d = requireDoc()
  orderedIds.forEach((id, i) => {
    const c = d.categories.find((c) => c.id === id)
    if (c) c.sortOrder = i
  })
  markDirty()
}

export function categoryUpdate(id: number, name: string): void {
  const d = requireDoc()
  const c = d.categories.find((c) => c.id === id)
  if (c) {
    c.name = name
    markDirty()
  }
}

export function categoryRemove(id: number): void {
  const d = requireDoc()
  const questionIds = d.questions.filter((q) => q.categoryId === id).map((q) => q.id)
  d.answerOptions = d.answerOptions.filter((ao) => !questionIds.includes(ao.questionId))
  d.questions = d.questions.filter((q) => q.categoryId !== id)
  d.categories = d.categories.filter((c) => c.id !== id)
  markDirty()
}

// ── Questions ─────────────────────────────────────────────────────

export function questionsAllByCategoryId(categoryId: number): Question[] {
  if (!doc) return []
  return doc.questions
    .filter((q) => q.categoryId === categoryId)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((q) => ({ ...q }))
}

export function questionById(id: number): Question | null {
  if (!doc) return null
  const q = doc.questions.find((q) => q.id === id)
  return q ? { ...q } : null
}

export function questionCreate(question: Omit<Question, 'id' | 'sortOrder'>): number {
  const d = requireDoc()
  const id = d.nextIds.question++
  const sortOrder = d.questions.filter((q) => q.categoryId === question.categoryId).length
  d.questions.push({
    id,
    categoryId: question.categoryId,
    type: question.type,
    text: question.text,
    media: question.media,
    audioOnly: question.audioOnly,
    answerMedia: question.answerMedia,
    answerMediaAudioOnly: question.answerMediaAudioOnly,
    sortOrder
  })
  markDirty()
  return id
}

export function questionUpdate(id: number, updates: Partial<Omit<Question, 'id'>>): void {
  const d = requireDoc()
  const q = d.questions.find((q) => q.id === id)
  if (!q) return
  if (updates.categoryId !== undefined) q.categoryId = updates.categoryId
  if (updates.type !== undefined) q.type = updates.type
  if (updates.text !== undefined) q.text = updates.text
  if (updates.notes !== undefined) q.notes = updates.notes
  if (updates.media !== undefined) q.media = updates.media
  if (updates.audioOnly !== undefined) q.audioOnly = updates.audioOnly
  if (updates.answerMedia !== undefined) q.answerMedia = updates.answerMedia
  if (updates.answerMediaAudioOnly !== undefined) q.answerMediaAudioOnly = updates.answerMediaAudioOnly
  if (updates.sortOrder !== undefined) q.sortOrder = updates.sortOrder
  markDirty()
}

export function questionsReorder(orderedIds: number[]): void {
  const d = requireDoc()
  orderedIds.forEach((id, i) => {
    const q = d.questions.find((q) => q.id === id)
    if (q) q.sortOrder = i
  })
  markDirty()
}

export function shuffleCategory(categoryId: number): void {
  const d = requireDoc()
  const qs = d.questions.filter((q) => q.categoryId === categoryId)
  // Fisher-Yates shuffle of sortOrder values
  const orders = qs.map((_, i) => i)
  for (let i = orders.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[orders[i], orders[j]] = [orders[j], orders[i]]
  }
  qs.forEach((q, i) => { q.sortOrder = orders[i] })
  markDirty()
}

export function questionsBulkMove(questionIds: number[], targetCategoryId: number): void {
  const d = requireDoc()
  // Base sortOrder for appended questions
  const base = d.questions.filter((q) => q.categoryId === targetCategoryId).length
  questionIds.forEach((id, i) => {
    const q = d.questions.find((q) => q.id === id)
    if (q) {
      q.categoryId = targetCategoryId
      q.sortOrder = base + i
    }
  })
  markDirty()
}

/**
 * Copy a question and its answer options, placed directly after the original.
 * Media file names are supplied by the caller: deleting a question removes its
 * files from disk, so a copy must never share a file with the original.
 */
export function questionDuplicate(
  id: number,
  media: { media: string | null; answerMedia: string | null }
): number | null {
  const d = requireDoc()
  const source = d.questions.find((q) => q.id === id)
  if (!source) return null

  for (const q of d.questions) {
    if (q.categoryId === source.categoryId && q.sortOrder > source.sortOrder) q.sortOrder++
  }

  const newId = d.nextIds.question++
  d.questions.push({
    ...source,
    id: newId,
    media: media.media,
    answerMedia: media.answerMedia,
    sortOrder: source.sortOrder + 1
  })

  for (const ao of d.answerOptions.filter((ao) => ao.questionId === id)) {
    d.answerOptions.push({ ...ao, id: d.nextIds.answerOption++, questionId: newId })
  }

  markDirty()
  return newId
}

export function questionDelete(id: number): void {
  const d = requireDoc()
  d.answerOptions = d.answerOptions.filter((ao) => ao.questionId !== id)
  d.questions = d.questions.filter((q) => q.id !== id)
  markDirty()
}

export function questionCategoryMap(): Record<number, number> {
  if (!doc) return {}
  const map: Record<number, number> = {}
  for (const q of doc.questions) map[q.id] = q.categoryId
  return map
}

// ── Answer Options ────────────────────────────────────────────────

export function answerOptionsByQuestionId(questionId: number): AnswerOption[] {
  if (!doc) return []
  return doc.answerOptions
    .filter((ao) => ao.questionId === questionId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((ao) => ({ ...ao }))
}

export function answerOptionCreate(
  questionId: number,
  text: string = '',
  correct: boolean = false,
  sortOrder?: number
): number {
  const d = requireDoc()
  const id = d.nextIds.answerOption++
  const siblings = d.answerOptions.filter((ao) => ao.questionId === questionId)
  const order = sortOrder ?? siblings.reduce((max, ao) => Math.max(max, ao.sortOrder + 1), 0)
  d.answerOptions.push({ id, questionId, text, correct, sortOrder: order })
  markDirty()
  return id
}

export function answerOptionUpdate(
  id: number,
  fields: Partial<Omit<AnswerOption, 'id' | 'questionId'>>
): void {
  const d = requireDoc()
  const ao = d.answerOptions.find((ao) => ao.id === id)
  if (!ao) return
  if (fields.text !== undefined) ao.text = fields.text
  if (fields.correct !== undefined) ao.correct = fields.correct
  if (fields.sortOrder !== undefined) ao.sortOrder = fields.sortOrder
  markDirty()
}

export function answerOptionRemove(id: number): void {
  const d = requireDoc()
  d.answerOptions = d.answerOptions.filter((ao) => ao.id !== id)
  markDirty()
}

export function answerOptionsReorder(orderedIds: number[]): void {
  const d = requireDoc()
  orderedIds.forEach((id, i) => {
    const ao = d.answerOptions.find((ao) => ao.id === id)
    if (ao) ao.sortOrder = i
  })
  markDirty()
}

// ── Meta ──────────────────────────────────────────────────────────

export function metaGet(): QuizMeta {
  if (!doc) {
    return {
      name: '', author: '', location: '', date: '', splash: '', timerSeconds: 0,
      splashVisual: null, splashAudio: null, splashMuted: false, splashLoop: true, splashGrow: false
    }
  }
  return {
    ...doc.meta,
    timerSeconds: doc.meta.timerSeconds ?? 0,
    splashVisual: doc.meta.splashVisual ?? null,
    splashAudio: doc.meta.splashAudio ?? null,
    splashMuted: doc.meta.splashMuted ?? false,
    splashLoop: doc.meta.splashLoop ?? true,
    splashGrow: doc.meta.splashGrow ?? false
  }
}

export function metaUpdateName(name: string): void {
  requireDoc().meta.name = name
  markDirty()
}
export function metaUpdateAuthor(author: string): void {
  requireDoc().meta.author = author
  markDirty()
}
export function metaUpdateDate(date: string): void {
  requireDoc().meta.date = date
  markDirty()
}
export function metaUpdateLocation(location: string): void {
  requireDoc().meta.location = location
  markDirty()
}
export function metaUpdateSplash(splash: string): void {
  requireDoc().meta.splash = splash
  markDirty()
}
export function metaUpdateTimer(timerSeconds: number): void {
  requireDoc().meta.timerSeconds = timerSeconds
  markDirty()
}
export function metaSetSplashVisual(filename: string | null): void {
  requireDoc().meta.splashVisual = filename
  markDirty()
}
export function metaSetSplashAudio(filename: string | null): void {
  requireDoc().meta.splashAudio = filename
  markDirty()
}
export function metaSetSplashMuted(muted: boolean): void {
  requireDoc().meta.splashMuted = muted
  markDirty()
}
export function metaSetSplashLoop(loop: boolean): void {
  requireDoc().meta.splashLoop = loop
  markDirty()
}
export function metaSetSplashGrow(grow: boolean): void {
  requireDoc().meta.splashGrow = grow
  markDirty()
}

// ── Teams ─────────────────────────────────────────────────────────

export function teamsAll(): Team[] {
  if (!doc) return []
  return doc.teams
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ id, name, score, tiebreakScore }) => ({ id, name, score, tiebreakScore: tiebreakScore ?? 0 }))
}

export function teamsSaveAll(teams: Team[]): void {
  const d = requireDoc()
  d.teams = teams.map((t, i) => ({
    id: t.id,
    name: t.name,
    score: t.score,
    tiebreakScore: t.tiebreakScore,
    sortOrder: i
  }))
  markDirty()
}

// ── Stats ─────────────────────────────────────────────────────────

export function getStats(): Stats {
  if (!doc) return { totalQuestions: 0, questionsWithMedia: 0 }
  return {
    totalQuestions: doc.questions.length,
    questionsWithMedia: doc.questions.filter((q) => q.media && q.media.length > 0).length
  }
}
