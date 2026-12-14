/**
 * Recently used quizzes, kept in a file of their own beside the settings:
 * damage to one can't reset the other, and deleting this one clears the list.
 */

import { readFileSync, writeFileSync } from 'fs'
import { access } from 'fs/promises'
import { join } from 'path'
import type { RecentQuiz } from '@shared/types/quiz'
import { getPortableRoot } from './portablePath'
import { getSettingsDir } from './settings'
import {
  addRecent,
  parseHistory,
  resolveStoredPath,
  serializeHistory,
  storedFileName,
  toStoredPath,
  type RecentEntry
} from './recentQuizzes'

const HISTORY_FILENAME = 'triviacon-history.json'

let cached: RecentEntry[] | null = null

const historyPath = (): string => join(getSettingsDir(), HISTORY_FILENAME)

function load(): RecentEntry[] {
  if (cached) return cached
  try {
    cached = parseHistory(readFileSync(historyPath(), 'utf-8'))
  } catch {
    cached = []
  }
  return cached
}

function store(list: RecentEntry[]): void {
  cached = list
  try {
    writeFileSync(historyPath(), serializeHistory(list))
  } catch (err) {
    console.error('Failed to save quiz history:', err)
  }
}

export function rememberQuiz(filePath: string, details: Omit<RecentEntry, 'path'>): void {
  store(addRecent(load(), { path: toStoredPath(filePath, getPortableRoot()), ...details }))
}

export function forgetQuiz(id: string): void {
  store(load().filter((e) => e.path !== id))
}

export function clearQuizHistory(): void {
  store([])
}

/** Full path of a listed quiz, or null for anything not on the list. */
export function recentQuizPath(id: string): string | null {
  return load().some((e) => e.path === id) ? resolveStoredPath(id, getPortableRoot()) : null
}

/** The list with each file's presence checked; the quizzes themselves are not opened. */
export function listRecentQuizzes(): Promise<RecentQuiz[]> {
  return Promise.all(
    load().map(async ({ path, ...details }) => {
      const fullPath = resolveStoredPath(path, getPortableRoot())
      const missing = await access(fullPath).then(
        () => false,
        () => true
      )
      return { id: path, ...details, fileName: storedFileName(path), fullPath, missing }
    })
  )
}
