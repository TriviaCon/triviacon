import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { IPC } from '@shared/types/ipc'
import type { MediaPlaybackState, FileOpenProgressPayload, FileSaveProgressPayload } from '@shared/types/ipc'
import type { GameState } from '@shared/types/state'
import type { Category, Question, AnswerOption, QuizMeta, RecentQuiz, Stats } from '@shared/types/quiz'

/** Subscribe to an IPC event carrying a single payload. Returns an unsubscribe function. */
function subscribeWith<T>(channel: string, callback: (payload: T) => void): () => void {
  const handler = (_event: Electron.IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

const api = {
  // ── State subscription ─────────────────────────────────────────
  onStateUpdate: (cb: (state: GameState) => void) => subscribeWith<GameState>(IPC.STATE_UPDATE, cb),
  getState: (): Promise<GameState> => ipcRenderer.invoke(IPC.STATE_GET),
  onCloseRequest: (cb: () => void) => subscribeWith<void>(IPC.APP_CLOSE_REQUEST, cb),
  closeRespond: (choice: 'save' | 'saveAs' | 'discard' | 'cancel'): Promise<void> =>
    ipcRenderer.invoke(IPC.APP_CLOSE_RESPOND, choice),

  // ── File operations ────────────────────────────────────────────
  fileNew: (): Promise<string | null> => ipcRenderer.invoke(IPC.FILE_NEW),
  fileOpen: (): Promise<string | null> => ipcRenderer.invoke(IPC.FILE_OPEN),
  fileOpenRecent: (id: string): Promise<string | null> =>
    ipcRenderer.invoke(IPC.FILE_OPEN_RECENT, id),
  recentQuizzes: (): Promise<RecentQuiz[]> => ipcRenderer.invoke(IPC.RECENT_LIST),
  recentRemove: (id: string): Promise<void> => ipcRenderer.invoke(IPC.RECENT_REMOVE, id),
  recentClear: (): Promise<void> => ipcRenderer.invoke(IPC.RECENT_CLEAR),
  onOpenProgress: (cb: (event: FileOpenProgressPayload) => void) =>
    subscribeWith<FileOpenProgressPayload>(IPC.FILE_OPEN_PROGRESS, cb),
  fileSave: (): Promise<boolean> => ipcRenderer.invoke(IPC.FILE_SAVE),
  fileSaveAs: (): Promise<string | null> => ipcRenderer.invoke(IPC.FILE_SAVE_AS),
  onSaveProgress: (cb: (event: FileSaveProgressPayload) => void) =>
    subscribeWith<FileSaveProgressPayload>(IPC.FILE_SAVE_PROGRESS, cb),

  // ── Categories ─────────────────────────────────────────────────
  categoriesAll: (): Promise<Category[]> => ipcRenderer.invoke(IPC.QUIZ_CATEGORIES_ALL),
  categoryById: (id: number): Promise<Category | null> =>
    ipcRenderer.invoke(IPC.QUIZ_CATEGORY_BY_ID, id),
  categoryCreate: (name: string): Promise<number> =>
    ipcRenderer.invoke(IPC.QUIZ_CATEGORY_CREATE, name),
  categoryUpdate: (id: number, name: string): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_CATEGORY_UPDATE, id, name),
  categoryRemove: (id: number): Promise<void> => ipcRenderer.invoke(IPC.QUIZ_CATEGORY_REMOVE, id),
  categoriesReorder: (orderedIds: number[]): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_CATEGORIES_REORDER, orderedIds),
  categoryShuffle: (categoryId: number): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_CATEGORY_SHUFFLE, categoryId),

  // ── Questions ──────────────────────────────────────────────────
  questionsByCategory: (categoryId: number): Promise<Question[]> =>
    ipcRenderer.invoke(IPC.QUIZ_QUESTIONS_BY_CATEGORY, categoryId),
  questionById: (id: number): Promise<Question | null> =>
    ipcRenderer.invoke(IPC.QUIZ_QUESTION_BY_ID, id),
  questionCreate: (question: Omit<Question, 'id' | 'sortOrder'>): Promise<number> =>
    ipcRenderer.invoke(IPC.QUIZ_QUESTION_CREATE, question),
  questionUpdate: (id: number, updates: Partial<Omit<Question, 'id'>>): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_QUESTION_UPDATE, id, updates),
  questionDelete: (id: number): Promise<void> => ipcRenderer.invoke(IPC.QUIZ_QUESTION_DELETE, id),
  questionDuplicate: (id: number): Promise<number | null> =>
    ipcRenderer.invoke(IPC.QUIZ_QUESTION_DUPLICATE, id),
  questionsReorder: (orderedIds: number[]): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_QUESTIONS_REORDER, orderedIds),
  questionsBulkMove: (questionIds: number[], targetCategoryId: number): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_QUESTIONS_BULK_MOVE, questionIds, targetCategoryId),

  // ── Answer Options ─────────────────────────────────────────────
  answerOptionsByQuestion: (questionId: number): Promise<AnswerOption[]> =>
    ipcRenderer.invoke(IPC.QUIZ_ANSWER_OPTIONS_BY_QUESTION, questionId),
  answerOptionCreate: (
    questionId: number,
    text?: string,
    correct?: boolean,
    sortOrder?: number
  ): Promise<number> =>
    ipcRenderer.invoke(IPC.QUIZ_ANSWER_OPTION_CREATE, questionId, text, correct, sortOrder),
  answerOptionUpdate: (
    id: number,
    fields: Partial<Omit<AnswerOption, 'id' | 'questionId'>>
  ): Promise<void> => ipcRenderer.invoke(IPC.QUIZ_ANSWER_OPTION_UPDATE, id, fields),
  answerOptionRemove: (id: number): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_ANSWER_OPTION_REMOVE, id),
  answerOptionsReorder: (orderedIds: number[]): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_ANSWER_OPTIONS_REORDER, orderedIds),

  // ── Meta ───────────────────────────────────────────────────────
  quizMetaGet: (): Promise<QuizMeta> => ipcRenderer.invoke(IPC.QUIZ_META_GET),
  quizMetaUpdateName: (name: string): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_META_UPDATE_NAME, name),
  quizMetaUpdateAuthor: (author: string): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_META_UPDATE_AUTHOR, author),
  quizMetaUpdateDate: (date: string): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_META_UPDATE_DATE, date),
  quizMetaUpdateLocation: (location: string): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_META_UPDATE_LOCATION, location),
  quizMetaUpdateSplash: (splash: string): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_META_UPDATE_SPLASH, splash),
  quizMetaUpdateTimer: (timerSeconds: number): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_META_UPDATE_TIMER, timerSeconds),

  // ── Splash media ───────────────────────────────────────────────
  splashPickVisual: (): Promise<string | null> => ipcRenderer.invoke(IPC.SPLASH_PICK_VISUAL),
  splashPickAudio: (): Promise<string | null> => ipcRenderer.invoke(IPC.SPLASH_PICK_AUDIO),
  splashClearVisual: (): Promise<void> => ipcRenderer.invoke(IPC.SPLASH_CLEAR_VISUAL),
  splashClearAudio: (): Promise<void> => ipcRenderer.invoke(IPC.SPLASH_CLEAR_AUDIO),
  splashSetMuted: (muted: boolean): Promise<void> => ipcRenderer.invoke(IPC.SPLASH_SET_MUTED, muted),
  splashSetLoop: (loop: boolean): Promise<void> => ipcRenderer.invoke(IPC.SPLASH_SET_LOOP, loop),
  splashSetGrow: (grow: boolean): Promise<void> => ipcRenderer.invoke(IPC.SPLASH_SET_GROW, grow),

  // ── Stats ──────────────────────────────────────────────────────
  quizStats: (): Promise<Stats> => ipcRenderer.invoke(IPC.QUIZ_STATS),

  // ── Team management ─────────────────────────────────────────────
  addTeam: (name: string): Promise<void> => ipcRenderer.invoke(IPC.GAME_ADD_TEAM, name),
  removeTeam: (teamId: string): Promise<void> => ipcRenderer.invoke(IPC.GAME_REMOVE_TEAM, teamId),
  renameTeam: (teamId: string, name: string): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_RENAME_TEAM, teamId, name),
  updateScore: (teamId: string, delta: number): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_UPDATE_SCORE, teamId, delta),
  updateTiebreakScore: (teamId: string, delta: number): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_UPDATE_TIEBREAK_SCORE, teamId, delta),
  startGame: (): Promise<void> => ipcRenderer.invoke(IPC.GAME_START),
  resetGame: (): Promise<void> => ipcRenderer.invoke(IPC.GAME_RESET),
  setCurrentTeam: (teamId: string): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_SET_CURRENT_TEAM, teamId),
  nextTeam: (): Promise<void> => ipcRenderer.invoke(IPC.GAME_NEXT_TEAM),
  prevTeam: (): Promise<void> => ipcRenderer.invoke(IPC.GAME_PREV_TEAM),
  setTeamOrderLocked: (locked: boolean): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_SET_TEAM_ORDER_LOCKED, locked),
  reorderTeams: (orderedIds: string[]): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_REORDER_TEAMS, orderedIds),

  // ── Screen transitions ─────────────────────────────────────────
  showSplash: (): Promise<void> => ipcRenderer.invoke(IPC.GAME_SHOW_SPLASH),
  showCategories: (): Promise<void> => ipcRenderer.invoke(IPC.GAME_SHOW_CATEGORIES),
  showQuestions: (categoryId: number): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_SHOW_QUESTIONS, categoryId),
  showQuestion: (questionId: number): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_SHOW_QUESTION, questionId),
  showRanking: (): Promise<void> => ipcRenderer.invoke(IPC.GAME_SHOW_RANKING),
  finishQuiz: (): Promise<void> => ipcRenderer.invoke(IPC.GAME_FINISH_QUIZ),
  revealNext: (): Promise<void> => ipcRenderer.invoke(IPC.GAME_REVEAL_NEXT),
  revealBack: (): Promise<void> => ipcRenderer.invoke(IPC.GAME_REVEAL_BACK),
  setTiebreaker: (teamIds: string[] | null): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_SET_TIEBREAKER, teamIds),

  // ── Selection (preview before reveal) ──────────────────────────
  selectCategory: (id: number | null): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_SELECT_CATEGORY, id),
  selectQuestion: (id: number | null): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_SELECT_QUESTION, id),

  // ── Question state ─────────────────────────────────────────────
  toggleAnswer: (questionId: number): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_TOGGLE_ANSWER, questionId),
  markUsed: (questionId: number): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_MARK_USED, questionId),
  markAnswer: (answerOptionId: number | null): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_MARK_ANSWER, answerOptionId),
  toggleListOption: (answerOptionId: number): Promise<void> =>
    ipcRenderer.invoke(IPC.GAME_TOGGLE_LIST_OPTION, answerOptionId),

  // ── Media management ───────────────────────────────────────────
  getFilePath: (file: File): string => webUtils.getPathForFile(file),
  mediaPickFile: (questionId: number): Promise<string | null> =>
    ipcRenderer.invoke(IPC.QUIZ_MEDIA_PICK, questionId),
  mediaAttachFile: (questionId: number, filePath: string): Promise<string> =>
    ipcRenderer.invoke(IPC.QUIZ_MEDIA_ATTACH, questionId, filePath),
  mediaRemoveFile: (questionId: number): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_MEDIA_REMOVE, questionId),
  answerMediaPickFile: (questionId: number): Promise<string | null> =>
    ipcRenderer.invoke(IPC.QUIZ_ANSWER_MEDIA_PICK, questionId),
  answerMediaAttachFile: (questionId: number, filePath: string): Promise<string> =>
    ipcRenderer.invoke(IPC.QUIZ_ANSWER_MEDIA_ATTACH, questionId, filePath),
  answerMediaRemoveFile: (questionId: number): Promise<void> =>
    ipcRenderer.invoke(IPC.QUIZ_ANSWER_MEDIA_REMOVE, questionId),

  // ── Media playback ─────────────────────────────────────────────
  mediaPlay: (): Promise<void> => ipcRenderer.invoke(IPC.MEDIA_PLAY),
  mediaPause: (): Promise<void> => ipcRenderer.invoke(IPC.MEDIA_PAUSE),
  mediaStop: (): Promise<void> => ipcRenderer.invoke(IPC.MEDIA_STOP),
  mediaToggleFullscreen: (): Promise<void> => ipcRenderer.invoke(IPC.MEDIA_TOGGLE_FULLSCREEN),
  mediaSeek: (time: number): Promise<void> => ipcRenderer.invoke(IPC.MEDIA_SEEK, time),
  mediaSetVolume: (volume: number): Promise<void> =>
    ipcRenderer.invoke(IPC.MEDIA_SET_VOLUME, volume),
  onMediaStateUpdate: (cb: (state: MediaPlaybackState) => void) =>
    subscribeWith<MediaPlaybackState>(IPC.MEDIA_STATE_UPDATE, cb),

  // ── Settings ───────────────────────────────────────────────────
  getLanguage: (): Promise<string> => ipcRenderer.invoke(IPC.SETTINGS_GET_LANGUAGE),
  setLanguage: (lang: string): Promise<void> => ipcRenderer.invoke(IPC.SETTINGS_SET_LANGUAGE, lang),
  onLanguageChange: (cb: (lang: string) => void) =>
    subscribeWith<string>(IPC.SETTINGS_SET_LANGUAGE, cb),
  getDefaultVolume: (): Promise<number> => ipcRenderer.invoke(IPC.SETTINGS_GET_DEFAULT_VOLUME),
  setDefaultVolume: (volume: number): Promise<void> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET_DEFAULT_VOLUME, volume),
  getVisualizer: (): Promise<{ colorMode: string; barCount: number }> =>
    ipcRenderer.invoke(IPC.SETTINGS_GET_VISUALIZER),
  setVisualizer: (settings: { colorMode?: string; barCount?: number }): Promise<void> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET_VISUALIZER, settings),
  getTimerSound: (): Promise<string> => ipcRenderer.invoke(IPC.SETTINGS_GET_TIMER_SOUND),
  setTimerSound: (mode: string): Promise<void> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET_TIMER_SOUND, mode),
  getFanfare: (): Promise<string> => ipcRenderer.invoke(IPC.SETTINGS_GET_FANFARE),
  setFanfare: (sound: string): Promise<void> => ipcRenderer.invoke(IPC.SETTINGS_SET_FANFARE, sound),
  getTheme: (): Promise<string> => ipcRenderer.invoke(IPC.SETTINGS_GET_THEME),
  setTheme: (theme: string): Promise<void> => ipcRenderer.invoke(IPC.SETTINGS_SET_THEME, theme),
  initialTheme: ipcRenderer.sendSync(IPC.SETTINGS_INITIAL_THEME) as string,

  // ── Display management ─────────────────────────────────────────
  openGameScreen: (): Promise<void> => ipcRenderer.invoke(IPC.DISPLAY_OPEN_SCREEN),
  toggleGameFullscreen: (): Promise<boolean> => ipcRenderer.invoke(IPC.DISPLAY_TOGGLE_FULLSCREEN),
  toggleGameDarkMode: (): Promise<void> => ipcRenderer.invoke(IPC.GAME_TOGGLE_DARK_MODE),

  timerStart: (): Promise<void> => ipcRenderer.invoke(IPC.TIMER_START),
  timerPause: (): Promise<void> => ipcRenderer.invoke(IPC.TIMER_PAUSE),
  timerReset: (): Promise<void> => ipcRenderer.invoke(IPC.TIMER_RESET),

  // ── App info ───────────────────────────────────────────────────
  platform: process.platform as string
}

export type ControlPanelApi = typeof api

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('api', api)
} else {
  // @ts-expect-error fallback for non-isolated context
  window.api = api
}
