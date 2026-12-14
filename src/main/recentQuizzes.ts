/**
 * The recent quizzes list as pure data operations, kept free of Electron and
 * file I/O so it can be tested. quizHistory.ts does the reading and writing.
 */

import nodePath, { type PlatformPath } from 'path'

export const MAX_RECENT = 8
export const HISTORY_VERSION = 1

/** One quiz as stored. `path` doubles as the entry's id. */
export interface RecentEntry {
  /** Relative to the portable root (with `/`) when the quiz lives under it, absolute otherwise. */
  path: string
  name: string
  author: string
  categoryCount: number
  questionCount: number
}

/**
 * Quizzes under the portable root are stored relative to it, so a stick that
 * changes drive letter or mount point between machines still finds them.
 */
export function toStoredPath(filePath: string, root: string, p: PlatformPath = nodePath): string {
  const rel = p.relative(root, filePath)
  const outside = rel === '' || rel === '..' || rel.startsWith('..' + p.sep) || p.isAbsolute(rel)
  return outside ? filePath : rel.split(p.sep).join('/')
}

/** Either platform's absolute paths are left alone: the list travels between machines. */
export function resolveStoredPath(
  stored: string,
  root: string,
  p: PlatformPath = nodePath
): string {
  if (nodePath.posix.isAbsolute(stored) || nodePath.win32.isAbsolute(stored)) return stored
  return p.join(root, stored)
}

/** File name of a stored path, whichever platform wrote it. */
export function storedFileName(stored: string): string {
  return stored.split(/[\\/]/).pop() || stored
}

/** Puts `entry` first, replacing any earlier entry for the same file. */
export function addRecent(
  list: RecentEntry[],
  entry: RecentEntry,
  caseInsensitive = process.platform === 'win32' || process.platform === 'darwin'
): RecentEntry[] {
  const key = (s: string) => (caseInsensitive ? s.toLowerCase() : s)
  return [entry, ...list.filter((e) => key(e.path) !== key(entry.path))].slice(0, MAX_RECENT)
}

const text = (v: unknown): string => (typeof v === 'string' ? v : '')
const count = (v: unknown): number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : 0

/** Anything unreadable becomes an empty list; a damaged history must never stop the app. */
export function parseHistory(raw: string): RecentEntry[] {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return []
  }
  const file = data as { version?: unknown; recentQuizzes?: unknown } | null
  if (file?.version !== HISTORY_VERSION || !Array.isArray(file.recentQuizzes)) return []
  return file.recentQuizzes
    .filter((e) => typeof e?.path === 'string' && e.path !== '')
    .slice(0, MAX_RECENT)
    .map((e) => ({
      path: e.path,
      name: text(e.name),
      author: text(e.author),
      categoryCount: count(e.categoryCount),
      questionCount: count(e.questionCount)
    }))
}

export function serializeHistory(list: RecentEntry[]): string {
  return JSON.stringify({ version: HISTORY_VERSION, recentQuizzes: list }, null, 2)
}
