import type { GameState } from './state'

export const IPC = {
  // File operations
  FILE_NEW: 'file:new',
  FILE_OPEN: 'file:open',
  FILE_OPEN_RECENT: 'file:openRecent',
  FILE_SAVE: 'file:save',
  FILE_SAVE_AS: 'file:saveAs',

  // Recent quizzes
  RECENT_LIST: 'recent:list',
  RECENT_REMOVE: 'recent:remove',
  RECENT_CLEAR: 'recent:clear',

  // Quiz content (builder — proxied to quiz store)
  QUIZ_CATEGORIES_ALL: 'quiz:categories:all',
  QUIZ_CATEGORY_BY_ID: 'quiz:category:byId',
  QUIZ_CATEGORY_CREATE: 'quiz:category:create',
  QUIZ_CATEGORY_UPDATE: 'quiz:category:update',
  QUIZ_CATEGORY_REMOVE: 'quiz:category:remove',

  QUIZ_QUESTIONS_BY_CATEGORY: 'quiz:questions:byCategory',
  QUIZ_QUESTION_BY_ID: 'quiz:question:byId',
  QUIZ_QUESTION_CREATE: 'quiz:question:create',
  QUIZ_QUESTION_UPDATE: 'quiz:question:update',
  QUIZ_QUESTION_DELETE: 'quiz:question:delete',
  QUIZ_QUESTION_DUPLICATE: 'quiz:question:duplicate',

  QUIZ_ANSWER_OPTIONS_BY_QUESTION: 'quiz:answerOptions:byQuestion',
  QUIZ_ANSWER_OPTION_CREATE: 'quiz:answerOption:create',
  QUIZ_ANSWER_OPTION_UPDATE: 'quiz:answerOption:update',
  QUIZ_ANSWER_OPTION_REMOVE: 'quiz:answerOption:remove',
  QUIZ_ANSWER_OPTIONS_REORDER: 'quiz:answerOptions:reorder',

  QUIZ_META_GET: 'quiz:meta:get',
  QUIZ_META_UPDATE_NAME: 'quiz:meta:updateName',
  QUIZ_META_UPDATE_AUTHOR: 'quiz:meta:updateAuthor',
  QUIZ_META_UPDATE_DATE: 'quiz:meta:updateDate',
  QUIZ_META_UPDATE_LOCATION: 'quiz:meta:updateLocation',
  QUIZ_META_UPDATE_SPLASH: 'quiz:meta:updateSplash',
  QUIZ_META_UPDATE_TIMER: 'quiz:meta:updateTimer',

  // Splash media (two-slot model)
  SPLASH_PICK_VISUAL: 'quiz:splash:pickVisual',
  SPLASH_PICK_AUDIO: 'quiz:splash:pickAudio',
  SPLASH_CLEAR_VISUAL: 'quiz:splash:clearVisual',
  SPLASH_CLEAR_AUDIO: 'quiz:splash:clearAudio',
  SPLASH_SET_MUTED: 'quiz:splash:setMuted',
  SPLASH_SET_LOOP: 'quiz:splash:setLoop',
  SPLASH_SET_GROW: 'quiz:splash:setGrow',

  QUIZ_CATEGORIES_REORDER: 'quiz:categories:reorder',
  QUIZ_QUESTIONS_REORDER: 'quiz:questions:reorder',
  QUIZ_CATEGORY_SHUFFLE: 'quiz:category:shuffle',
  QUIZ_QUESTIONS_BULK_MOVE: 'quiz:questions:bulkMove',

  QUIZ_STATS: 'quiz:stats',

  // Media management
  QUIZ_MEDIA_PICK: 'quiz:media:pick',
  QUIZ_MEDIA_ATTACH: 'quiz:media:attach',
  QUIZ_MEDIA_REMOVE: 'quiz:media:remove',

  // Answer media management
  QUIZ_ANSWER_MEDIA_PICK: 'quiz:answerMedia:pick',
  QUIZ_ANSWER_MEDIA_ATTACH: 'quiz:answerMedia:attach',
  QUIZ_ANSWER_MEDIA_REMOVE: 'quiz:answerMedia:remove',

  // Team management
  GAME_ADD_TEAM: 'game:addTeam',
  GAME_REMOVE_TEAM: 'game:removeTeam',
  GAME_RENAME_TEAM: 'game:renameTeam',
  GAME_UPDATE_SCORE: 'game:updateScore',
  GAME_UPDATE_TIEBREAK_SCORE: 'game:updateTiebreakScore',
  GAME_START: 'game:start',
  GAME_RESET: 'game:reset',
  GAME_SET_CURRENT_TEAM: 'game:setCurrentTeam',
  GAME_NEXT_TEAM: 'game:nextTeam',
  GAME_PREV_TEAM: 'game:prevTeam',
  GAME_SET_TEAM_ORDER_LOCKED: 'game:setTeamOrderLocked',
  GAME_REORDER_TEAMS: 'game:reorderTeams',

  // Screen transitions
  GAME_SHOW_SPLASH: 'game:showSplash',
  GAME_SHOW_CATEGORIES: 'game:showCategories',
  GAME_SHOW_QUESTIONS: 'game:showQuestions',
  GAME_SHOW_QUESTION: 'game:showQuestion',
  GAME_SHOW_RANKING: 'game:showRanking',
  GAME_FINISH_QUIZ: 'game:finishQuiz',
  GAME_REVEAL_NEXT: 'game:revealNext',
  GAME_REVEAL_BACK: 'game:revealBack',
  GAME_SET_TIEBREAKER: 'game:setTiebreaker',

  // Selection (preview before reveal)
  GAME_SELECT_CATEGORY: 'game:selectCategory',
  GAME_SELECT_QUESTION: 'game:selectQuestion',

  // Question state
  GAME_TOGGLE_ANSWER: 'game:toggleAnswer',
  GAME_MARK_USED: 'game:markUsed',
  GAME_MARK_ANSWER: 'game:markAnswer',
  GAME_TOGGLE_LIST_OPTION: 'game:toggleListOption',

  // Media control (control panel -> main -> game screen)
  MEDIA_PLAY: 'media:play',
  MEDIA_PAUSE: 'media:pause',
  MEDIA_STOP: 'media:stop',
  MEDIA_TOGGLE_FULLSCREEN: 'media:toggleFullscreen',
  MEDIA_SEEK: 'media:seek',
  MEDIA_SET_VOLUME: 'media:setVolume',
  MEDIA_STATE_UPDATE: 'media:stateUpdate',

  // Timer control (control panel -> main)
  TIMER_START: 'timer:start',
  TIMER_PAUSE: 'timer:pause',
  TIMER_RESET: 'timer:reset',

  // Game screen appearance
  GAME_TOGGLE_DARK_MODE: 'game:toggleDarkMode',

  // File open progress (main -> control panel)
  FILE_OPEN_PROGRESS: 'file:open:progress',

  // File save progress (main -> control panel)
  FILE_SAVE_PROGRESS: 'file:save:progress',

  // State push (main -> both renderers)
  STATE_UPDATE: 'state:update',
  // State pull (renderer -> main), for a renderer that (re)loads mid-game
  STATE_GET: 'state:get',

  // Settings
  SETTINGS_GET_LANGUAGE: 'settings:getLanguage',
  SETTINGS_SET_LANGUAGE: 'settings:setLanguage',
  SETTINGS_GET_DEFAULT_VOLUME: 'settings:getDefaultVolume',
  SETTINGS_SET_DEFAULT_VOLUME: 'settings:setDefaultVolume',
  SETTINGS_GET_VISUALIZER: 'settings:getVisualizer',
  SETTINGS_SET_VISUALIZER: 'settings:setVisualizer',
  SETTINGS_GET_TIMER_SOUND: 'settings:getTimerSound',
  SETTINGS_SET_TIMER_SOUND: 'settings:setTimerSound',
  SETTINGS_GET_FANFARE: 'settings:getFanfare',
  SETTINGS_SET_FANFARE: 'settings:setFanfare',
  SETTINGS_GET_THEME: 'settings:getTheme',
  SETTINGS_SET_THEME: 'settings:setTheme',
  SETTINGS_INITIAL_THEME: 'settings:initialTheme',

  // Display management
  DISPLAY_OPEN_SCREEN: 'display:openScreen',
  DISPLAY_TOGGLE_FULLSCREEN: 'display:toggleFullscreen',

  // Close confirmation (main → renderer → main)
  APP_CLOSE_REQUEST: 'app:closeRequest',
  APP_CLOSE_RESPOND: 'app:closeRespond'
} as const

// Payload types

export interface AddTeamPayload {
  name: string
}

export interface RemoveTeamPayload {
  teamId: string
}

export interface RenameTeamPayload {
  teamId: string
  name: string
}

export interface UpdateScorePayload {
  teamId: string
  delta: number
}

export interface ShowQuestionsPayload {
  categoryId: number
}

export interface ShowQuestionPayload {
  questionId: number
}

export type StateUpdatePayload = GameState

export type FileOpenProgressPayload =
  | { phase: 'metadata'; meta: { name: string; author: string; location: string; date: string } }
  | { phase: 'structure'; categoryCount: number; questionCount: number }
  | { phase: 'extracting'; current: number; total: number }
  | { phase: 'done' }
  | { phase: 'error'; message: string }

export type FileSaveProgressPayload =
  | { phase: 'saving'; files: number; totalFiles: number; bytes: number; totalBytes: number }
  | { phase: 'done' }
  /** Nothing to write — the quiz was already saved (C1 no-op). */
  | { phase: 'clean' }
  | { phase: 'error'; message: string }

export interface MediaPlaybackState {
  currentTime: number
  duration: number
  volume: number
}
